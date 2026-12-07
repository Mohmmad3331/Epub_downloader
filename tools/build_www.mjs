// Usage: node tools/build_www.mjs <path-to-WebToEpub-checkout>
// Copies WebToEpub's plugin/ folder into the Android assets, resolves the
// __MSG_*__ placeholders (normally done by the browser for extension pages),
// and injects shim.js (browser-API emulation + native fetch/download bridge).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const src = path.resolve(process.argv[2] || "../WebToEpub");
const plugin = path.join(src, "plugin");
const out = path.join(root, "app/src/main/assets/www");

if (!fs.existsSync(path.join(plugin, "popup.html"))) {
  console.error("popup.html not found in " + plugin);
  process.exit(1);
}
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(plugin, out, { recursive: true, filter: p => !p.endsWith(".md") });

// third-party libraries that WebToEpub normally pulls in with `npm install` (kept in vendor/)
for (const [from, to] of [
  ["vendor/zip-no-worker.min.js", "@zip.js/zip.js/dist/zip-no-worker.min.js"],
  ["vendor/purify.min.js", "dompurify/dist/purify.min.js"],
]) {
  fs.mkdirSync(path.dirname(path.join(out, to)), { recursive: true });
  fs.copyFileSync(path.join(root, from), path.join(out, to));
}

// English messages (the app UI is English; WebToEpub supports more locales via the Library)
const messages = JSON.parse(fs.readFileSync(path.join(plugin, "_locales/en/messages.json"), "utf8"));
fs.rmSync(path.join(out, "_locales"), { recursive: true, force: true });

function resolveMessage(key) {
  const m = messages[key];
  if (!m) return null;
  return m.message.replace(/\$([A-Za-z0-9_@]+)\$/g, (all, name) => {
    const ph = m.placeholders && Object.entries(m.placeholders).find(([k]) => k.toLowerCase() === name.toLowerCase());
    return ph ? ph[1].content : all;
  });
}

let html = fs.readFileSync(path.join(out, "popup.html"), "utf8");
html = html.replace(/__MSG_[A-Za-z0-9_@]+__/g, k => {
  const r = resolveMessage(k);
  return r === null ? k : r.replace(/&/g, "&amp;").replace(/</g, "&lt;");
});
// viewport for phones + shim must run before any WebToEpub script
html = html.replace("<head>",
  '<head>\n    <meta name="viewport" content="width=device-width, initial-scale=1">\n    <script src="shim.js"></script>');
fs.writeFileSync(path.join(out, "popup.html"), html);

const shim = fs.readFileSync(path.join(root, "shim/shim.js"), "utf8")
  .replace("/*__MESSAGES__*/{}", () => JSON.stringify(messages))
  .replace('/*__VERSION__*/"0"', () => JSON.stringify(JSON.parse(fs.readFileSync(path.join(plugin, "manifest.json"), "utf8")).version));
fs.writeFileSync(path.join(out, "shim.js"), shim);
fs.copyFileSync(path.join(root, "shim/mobile.css"), path.join(out, "css/mobile.css"));
html = fs.readFileSync(path.join(out, "popup.html"), "utf8")
  .replace("</head>", '    <link href="css/mobile.css" rel="stylesheet" type="text/css" />\n</head>');
fs.writeFileSync(path.join(out, "popup.html"), html);
console.log("assets written to " + out);
