/*
 * Emulates the small part of the WebExtension API that WebToEpub's popup uses,
 * and routes network / file-saving through the Android app (window.AndroidBridge).
 * Injected by tools/build_www.mjs. Note: `browser` is deliberately NOT defined,
 * so WebToEpub takes its Chromium code paths.
 */
(function () {
  "use strict";
  const B = window.AndroidBridge || null;
  const MESSAGES = /*__MESSAGES__*/{};
  const VERSION = /*__VERSION__*/"0";
  const BASE = location.origin + location.pathname.replace(/[^/]*$/, "");

  // ---------- helpers ----------
  function makeEvent() {
    const ls = new Set();
    return {
      addListener: f => ls.add(f), removeListener: f => ls.delete(f),
      hasListener: f => ls.has(f), _fire: (...a) => ls.forEach(f => { try { f(...a); } catch (e) { console.error(e); } })
    };
  }
  function bytesToB64(bytes) {
    let s = "", CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  function b64ToBytes(b64) {
    const bin = atob(b64), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  // support both callback and promise styles of the chrome.* APIs
  function api(cbIndex, impl) {
    return function (...args) {
      const cb = typeof args[args.length - 1] === "function" ? args.pop() : null;
      const p = Promise.resolve().then(() => impl(...args));
      if (cb) { p.then(r => cb(r), e => { chrome.runtime.lastError = { message: String(e && e.message || e) }; cb(undefined); chrome.runtime.lastError = undefined; }); return undefined; }
      return p;
    };
  }

  // ---------- storage (IndexedDB key/value) ----------
  const dbP = new Promise((res, rej) => {
    const r = indexedDB.open("w2e-android", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  async function tx(mode, fn) {
    const db = await dbP;
    return new Promise((res, rej) => {
      const t = db.transaction("kv", mode), s = t.objectStore("kv");
      let out; try { out = fn(s); } catch (e) { rej(e); return; }
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
      t.onerror = () => rej(t.error);
    });
  }
  async function allEntries() {
    const db = await dbP;
    return new Promise((res, rej) => {
      const t = db.transaction("kv", "readonly"), s = t.objectStore("kv");
      const keys = s.getAllKeys(), vals = s.getAll();
      t.oncomplete = () => { const o = {}; keys.result.forEach((k, i) => o[k] = vals.result[i]); res(o); };
      t.onerror = () => rej(t.error);
    });
  }
  const storageLocal = {
    get: api(1, async keys => {
      const all = await allEntries();
      if (keys == null) return all;
      const out = {};
      if (typeof keys === "string") keys = [keys];
      if (Array.isArray(keys)) keys.forEach(k => { if (k in all) out[k] = all[k]; });
      else Object.keys(keys).forEach(k => { out[k] = (k in all) ? all[k] : keys[k]; });
      return out;
    }),
    set: api(1, async items => { await tx("readwrite", s => { Object.entries(items).forEach(([k, v]) => s.put(v, k)); }); }),
    remove: api(1, async keys => { if (typeof keys === "string") keys = [keys]; await tx("readwrite", s => keys.forEach(k => s.delete(k))); }),
    clear: api(0, async () => { await tx("readwrite", s => s.clear()); }),
    getBytesInUse: api(1, async () => {
      const all = await allEntries();
      let n = 0; for (const v of Object.values(all)) { try { n += JSON.stringify(v).length; } catch (e) { /* blobs */ } }
      return n;
    })
  };

  // ---------- native fetch ----------
  const origFetch = window.fetch.bind(window);
  const pending = new Map();
  let nextId = 1;
  window.__nativeFetchDone = function (id, json) {
    const p = pending.get(id); if (!p) return;
    pending.delete(id);
    const r = JSON.parse(json);
    if (r.error) p.reject(new TypeError(r.error)); else p.resolve(r);
  };
  const dnrRules = [];
  const verifyTried = new Set();
  let verifyResolve = null;
  window.__verifyDone = ok => { if (verifyResolve) { const r = verifyResolve; verifyResolve = null; r(!!ok); } };
  function verifySite(url) {
    return new Promise(resolve => { verifyResolve = resolve; B.openVerify(url); });
  }
  function urlFilterToRegex(f) {
    let s = f.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\^/g, "[/?&=:]?");
    if (s.startsWith("\\|\\|")) s = "^https?://([^/]*\\.)?" + s.slice(4); else if (s.startsWith("\\|")) s = "^" + s.slice(2);
    return new RegExp(s, "i");
  }
  function applyRules(url, headers) {
    for (const rule of dnrRules) {
      const c = rule.condition || {}, a = rule.action || {};
      if (a.type !== "modifyHeaders") continue;
      if (c.urlFilter && !urlFilterToRegex(c.urlFilter).test(url)) continue;
      if (c.regexFilter && !new RegExp(c.regexFilter, "i").test(url)) continue;
      (a.requestHeaders || []).forEach(h => {
        if (h.operation === "remove") headers.delete(h.header);
        else if (h.operation === "append") headers.append(h.header, h.value);
        else headers.set(h.header, h.value);
      });
    }
  }
  async function bodyToB64(body, headers) {
    if (body == null) return "";
    if (typeof body === "string") return bytesToB64(new TextEncoder().encode(body));
    if (body instanceof URLSearchParams) {
      if (!headers.has("content-type")) headers.set("content-type", "application/x-www-form-urlencoded;charset=UTF-8");
      return bytesToB64(new TextEncoder().encode(body.toString()));
    }
    if (body instanceof Blob) return bytesToB64(new Uint8Array(await body.arrayBuffer()));
    if (body instanceof ArrayBuffer) return bytesToB64(new Uint8Array(body));
    if (ArrayBuffer.isView(body)) return bytesToB64(new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
    if (body instanceof FormData) {
      const r = new Response(body); // let the browser serialise multipart
      headers.set("content-type", r.headers.get("content-type"));
      return bytesToB64(new Uint8Array(await r.arrayBuffer()));
    }
    return bytesToB64(new TextEncoder().encode(String(body)));
  }
  window.fetch = async function (input, init) {
    init = init || {};
    const isReq = typeof Request !== "undefined" && input instanceof Request;
    const url = new URL(isReq ? input.url : String(input), location.href).href;
    if (!B || !/^https?:/i.test(url) || url.startsWith(BASE)) return origFetch(input, init);
    const method = (init.method || (isReq ? input.method : "GET")).toUpperCase();
    const headers = new Headers(init.headers || (isReq ? input.headers : undefined));
    applyRules(url, headers);
    let body = init.body;
    if (body === undefined && isReq && method !== "GET" && method !== "HEAD") body = await input.clone().arrayBuffer();
    const bodyB64 = await bodyToB64(body, headers);
    const hobj = {}; headers.forEach((v, k) => hobj[k] = v);
    const signal = init.signal || (isReq ? input.signal : null);
    if (signal && signal.aborted) throw new DOMException("Aborted", "AbortError");
    const callNative = () => new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      if (signal) signal.addEventListener("abort", () => { pending.delete(id); B.cancelFetch(id); reject(new DOMException("Aborted", "AbortError")); });
      B.fetch(id, url, method, JSON.stringify(hobj), bodyB64, (init.redirect || "follow"));
    });
    let result = await callNative();
    // Cloudflare / captcha wall: let the user pass it once in an in-app browser, then retry
    const host = new URL(url).hostname;
    const lower = {}; Object.entries(result.headers || {}).forEach(([k, v]) => lower[k.toLowerCase()] = String(v));
    if ((result.status === 403 || result.status === 503) && (/cloudflare/i.test(lower.server || "") || lower["cf-mitigated"]) && !verifyTried.has(host)) {
      verifyTried.add(host);
      if (await verifySite(url)) result = await callNative();
    }
    const h = new Headers();
    Object.entries(result.headers || {}).forEach(([k, v]) => { if (k.toLowerCase() !== "set-cookie") { try { h.append(k, v); } catch (e) { /* ignore */ } } });
    const nullBody = [101, 204, 205, 304].includes(result.status);
    const resp = new Response(nullBody ? null : b64ToBytes(result.body), { status: result.status, statusText: result.statusText || "", headers: h });
    Object.defineProperty(resp, "url", { value: result.url || url });
    Object.defineProperty(resp, "redirected", { value: (result.url || url) !== url });
    return resp;
  };

  // ---------- chrome.* ----------
  const downloadsChanged = makeEvent();
  let downloadId = 1;
  async function saveToDownloads(options) {
    if (!B) throw new Error("Saving files needs the Android app");
    const resp = await origFetch(options.url);
    const bytes = new Uint8Array(await resp.arrayBuffer());
    const name = options.filename || "download.epub";
    const err = B.saveBegin(name);
    if (err) throw new Error(err);
    const CH = 768 * 1024;
    for (let i = 0; i < bytes.length; i += CH) B.saveChunk(bytesToB64(bytes.subarray(i, i + CH)));
    const res = B.saveEnd();
    if (res && res.startsWith("ERROR:")) throw new Error(res.slice(6));
  }
  const domainToUrl = d => "https://" + String(d).replace(/^\./, "") + "/";
  const chromeShim = {
    runtime: {
      lastError: undefined,
      getURL: p => BASE + String(p || "").replace(/^\//, ""),
      getManifest: () => ({ manifest_version: 3, version: VERSION, name: "WebToEpub" }),
      onMessage: makeEvent(),
      sendMessage: api(0, async () => undefined)
    },
    i18n: {
      getMessage(key, subs) {
        const m = MESSAGES[key] || MESSAGES["__MSG_" + String(key).replace(/^__MSG_|__$/g, "") + "__"];
        if (!m) return "";
        if (subs !== undefined && !Array.isArray(subs)) subs = [subs];
        return m.message.replace(/\$([A-Za-z0-9_@]+)\$/g, (all, name) => {
          const ph = m.placeholders && Object.entries(m.placeholders).find(([k]) => k.toLowerCase() === name.toLowerCase());
          if (!ph) return all;
          return ph[1].content.replace(/\$(\d)/g, (a, n) => (subs && subs[n - 1] !== undefined) ? subs[n - 1] : "");
        });
      },
      getUILanguage: () => "en"
    },
    storage: { local: storageLocal },
    tabs: {
      onUpdated: makeEvent(), onRemoved: makeEvent(),
      create: api(0, async o => { if (B && o && o.url) { if (/^https?:/i.test(o.url) && !o.url.startsWith(BASE)) { verifyTried.add(new URL(o.url).hostname); await verifySite(o.url); } } return { id: 2, url: o && o.url }; }),
      getCurrent: api(0, async () => ({ id: 1, url: location.href })),
      get: api(1, async id => ({ id, url: location.href })),
      query: api(1, async () => [{ id: 1, url: location.href, active: true }]),
      update: api(2, async () => ({ id: 1 })),
      remove: api(1, async () => undefined),
      sendMessage: api(2, async () => undefined),
      executeScript: api(2, async () => { throw new Error("Loading pages in a tab is not supported in the Android app"); })
    },
    scripting: { executeScript: api(1, async () => { throw new Error("Loading pages in a tab is not supported in the Android app"); }) },
    downloads: {
      onChanged: downloadsChanged,
      download: api(1, async options => {
        const id = downloadId++;
        await saveToDownloads(options);
        setTimeout(() => downloadsChanged._fire({ id, state: { current: "complete" } }), 0);
        return id;
      })
    },
    cookies: {
      getAll: api(1, async d => {
        if (!B) return [];
        const url = d.url || domainToUrl(d.domain || location.hostname);
        const raw = B.getCookies(url) || "";
        const host = new URL(url).hostname;
        return raw.split(/;\s*/).filter(Boolean).map(kv => {
          const i = kv.indexOf("=");
          return { name: kv.slice(0, i), value: kv.slice(i + 1), domain: host, path: "/", secure: true, httpOnly: false, session: true };
        });
      }),
      set: api(1, async d => {
        if (B) B.setCookie(d.url || domainToUrl(d.domain), d.name + "=" + d.value + (d.path ? "; Path=" + d.path : "; Path=/") + (d.domain ? "; Domain=" + d.domain : "") + "; Secure");
        return d;
      }),
      remove: api(1, async d => {
        if (B) B.setCookie(d.url, d.name + "=; Max-Age=0; Path=/");
        return d;
      })
    },
    declarativeNetRequest: {
      getSessionRules: api(0, async () => dnrRules.slice()),
      updateSessionRules: api(1, async o => {
        const rm = new Set((o && o.removeRuleIds) || []);
        for (let i = dnrRules.length - 1; i >= 0; i--) if (rm.has(dnrRules[i].id)) dnrRules.splice(i, 1);
        ((o && o.addRules) || []).forEach(r => dnrRules.push(r));
      }),
      Rule: {}
    }
  };
  window.chrome = Object.assign(window.chrome || {}, chromeShim);

  // ---------- app integration ----------
  // Called by the app when a URL is shared into it.
  window.__w2eLoadUrl = function (url) {
    const input = document.getElementById("startingUrlInput");
    const btn = document.getElementById("loadAndAnalyseButton");
    if (!input || !btn) return false;
    input.value = url;
    btn.click();
    return true;
  };
})();
