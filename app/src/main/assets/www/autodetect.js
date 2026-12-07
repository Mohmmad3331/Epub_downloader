/*
 * Runs after all WebToEpub scripts. Makes the "unknown site" flow automatic:
 *  - unwraps Google redirect links (google.com/url?q=...)
 *  - starts loading right after a link is pasted
 *  - when the default parser auto-detects the content selector (on the page itself,
 *    or on the first chapter if the page is a table of contents), applies it without asking.
 * If detection fails the manual form stays open.
 */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const status = (txt, color) => { const s = $("smartDetectStatus"); if (s) { s.textContent = txt; s.style.color = color; } };

  function unwrap(u) {
    try {
      const x = new URL(u);
      if (/(^|\.)google\.[a-z.]+$/.test(x.hostname) && x.pathname === "/url") return x.searchParams.get("q") || x.searchParams.get("url") || u;
    } catch (e) { /* not a URL */ }
    return u;
  }
  const input = $("startingUrlInput"), load = $("loadAndAnalyseButton");
  if (input && load) {
    load.addEventListener("click", () => { input.value = unwrap(input.value.trim()); }, true);
    input.addEventListener("paste", () => setTimeout(() => { input.value = unwrap(input.value.trim()); if (input.value) load.click(); }, 150));
    input.addEventListener("keydown", e => { if (e.key === "Enter") load.click(); });
  }

  if (typeof DefaultParserUI === "undefined") return;
  const origScan = DefaultParserUI.executeSmartScan.bind(DefaultParserUI);
  const wasSuccess = () => /Successful/.test(($("smartDetectStatus") || {}).textContent || "");
  const wasToc = () => /ToC/.test(($("smartDetectStatus") || {}).textContent || "");
  const apply = () => { status("✅ تشخیص خودکار موفق بود", "green"); setTimeout(() => $("finisheddefaultParserButton").click(), 300); };

  DefaultParserUI.executeSmartScan = async function (url, dom) {
    status("⏳ در حال تشخیص خودکار...", "#666");
    await origScan(url, dom);
    if (wasSuccess()) { apply(); return; }
    if (wasToc() && dom) {
      // the page is a table of contents: learn the layout from its first chapter
      const links = util.hyperlinksToChapterList(dom.body).filter(l => l.sourceUrl !== url);
      for (const l of links.slice(0, 3)) {
        status("⏳ بررسی فصل نمونه...", "#666");
        $("defaultParserTestChapterUrl").value = l.sourceUrl;
        await origScan(l.sourceUrl, null);
        if (wasSuccess()) { apply(); return; }
      }
    }
    status("❌ تشخیص خودکار ممکن نشد؛ انتخاب‌گر CSS را دستی وارد کنید.", "red");
  };
})();

// Clear chapter counter above the chapter list (the original one is a tiny cell that is easy to miss)
(function () {
  const table = document.getElementById("chapterUrlsTable");
  if (!table) return;
  const banner = document.createElement("div");
  banner.id = "chapterBanner";
  banner.hidden = true;
  table.parentNode.insertBefore(banner, table);
  setInterval(() => {
    const rows = table.querySelectorAll("tr").length - 1;
    const checked = table.querySelectorAll("input[type=checkbox]:checked").length;
    banner.hidden = rows <= 0 || table.hidden;
    banner.textContent = "📚 تعداد فصل‌ها: " + rows + "  |  انتخاب‌شده برای EPUB: " + checked;
  }, 400);
})();
