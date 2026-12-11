/* ============================================================
   Beenar Local — client app (RTL Kurdish Sorani SPA)
   All data comes from data.js (window.BEENAR_DATA), baked by
   build.js. No framework, no API calls, no ads.
   ============================================================ */
(function () {
  "use strict";

  const D = window.BEENAR_DATA;
  const view = document.getElementById("view");
  const searchForm = document.getElementById("searchForm");
  const searchInput = document.getElementById("searchInput");

  if (!D || !D.titles || !Object.keys(D.titles).length) {
    view.innerHTML =
      '<div class="notice"><h2>هێشتا داتاکان نین</h2>' +
      "<p>سەرەتا <code>build.js</code> بجێژە بە فەرمانی <code>node build.js</code> " +
      "بۆ ئەوەی <code>data.js</code> دروستبێت، پاشان ئەم پەڕەیە دووبارە بکەرەوە.</p></div>";
    return;
  }

  const ALL = Object.values(D.titles);
  const byId = {};
  for (const t of ALL) byId[t.id] = t;

  document.getElementById("footBuilt").textContent =
    "دروستکراوە لە " + new Date(D.built).toLocaleDateString("en-GB");

  /* ---------------- helpers ---------------- */
  const KDIG = "٠١٢٣٤٥٦٧٨٩";
  const ku = (s) => String(s).replace(/\d/g, (d) => KDIG[d]);
  const views = (n) => ku((Number(n) || 0).toLocaleString("en-US"));

  const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESCAPES[c]);

  // some embed urls are protocol-relative ("//sendvid.com/…") which would
  // resolve against the file:// base — pin them to https explicitly
  const fixUrl = (u) => (u && String(u).startsWith("//") ? "https:" + u : u);

  const assetUrl = (p) =>
    !p ? "" : /^https?:/i.test(p) ? p : D.base + String(p).replace(/^\/+/, "");

  const year = (rd) => (rd ? ku(String(rd).slice(0, 4)) : null);

  const GENRES = (() => {
    const m = new Map();
    for (const t of ALL) for (const g of t.g || []) m.set(g, (m.get(g) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g);
  })();

  /* ---------------- cards & rows ---------------- */
  function cardHTML(c) {
    const poster = c.p ? `<img loading="lazy" src="${esc(assetUrl(c.p))}" alt="${esc(c.n)}">` : "";
    return (
      `<a class="card" href="#/title/${esc(c.id)}">` +
      `<div class="poster">${poster}</div>` +
      `<div class="card-name" title="${esc(c.n)}">${esc(c.n)}</div>` +
      `<div class="card-meta">` +
      (c.s ? '<span class="badge">زنجیرە</span>' : "") +
      (c.f ? '<span class="badge gold">4K</span>' : "") +
      `<span class="views">${views(c.v)}</span>` +
      `</div></a>`
    );
  }

  function rowSection(title, items, moreHref) {
    if (!items || !items.length) return "";
    return (
      '<section class="row-sec">' +
      '<div class="row-head"><h2>' + esc(title) + "</h2>" +
      (moreHref ? `<a class="row-more" href="${esc(moreHref)}">بینینی هەموو</a>` : "") +
      "</div>" +
      `<div class="row">${items.map(cardHTML).join("")}</div>` +
      "</section>"
    );
  }

  /* ---------------- home ---------------- */
  const HOME_ROWS = [
    ["newest_serise", "نوێترین زنجیرەکان", "#/browse?type=series"],
    ["newest_movie", "نوێترین فیلمەکان", "#/browse?type=movie"],
    ["anime", "ئەنیمە", "#/browse"],
    ["part_movie", "فیلمە پارچەییەکان", "#/browse"],
    ["watching_now", "ئێستا زۆرترین بینەر", "#/browse?sort=views"],
  ];

  function heroHTML(c) {
    const bg = assetUrl(c.bd || c.p);
    return (
      '<section class="hero">' +
      (bg ? `<img class="hero-bg" src="${esc(bg)}" alt="">` : "") +
      '<div class="hero-inner">' +
      (c.p ? `<img class="hero-poster" src="${esc(assetUrl(c.p))}" alt="${esc(c.n)}">` : "") +
      '<div class="hero-info">' +
      (c.g && c.g.length ? `<div class="hero-kicker">${esc(c.g.join(" · "))}</div>` : "") +
      `<h1 class="hero-title">${esc(c.n)}</h1>` +
      (c.ne ? `<div class="hero-title-en">${esc(c.ne)}</div>` : "") +
      '<div class="hero-meta">' +
      (year(c.rd) ? `<span>ساڵ: <b>${year(c.rd)}</b></span>` : "") +
      (c.rt ? `<span><b>${esc(c.rt)}</b></span>` : "") +
      `<span><b>${views(c.v)}</b> بینین</span>` +
      "</div>" +
      (c.d ? `<p class="hero-desc">${esc(c.d)}</p>` : "") +
      '<div class="hero-actions">' +
      `<a class="btn primary" href="#/title/${esc(c.id)}">▶ بینین</a>` +
      `<a class="btn ghost" href="#/title/${esc(c.id)}">زانیاری زیاتر</a>` +
      "</div></div></div></section>"
    );
  }

  function renderHome() {
    document.title = "بینراو — ئەرشیفی فیلم و زنجیرە";
    const hero = (D.main && ((D.main.first_slide && D.main.first_slide[0]) || (D.main.slide && D.main.slide[0]))) || ALL[0];
    let html = "";
    if (hero) html += heroHTML(hero);
    html +=
      '<div class="quick-links">' +
      '<a class="chip" href="#/browse?type=movie">فیلمەکان</a>' +
      '<a class="chip" href="#/browse?type=series">زنجیرەکان</a>' +
      '<a class="chip" href="#/browse?sort=views">بەینیان زیاتر</a>' +
      "</div>";
    for (const [key, label, more] of HOME_ROWS) {
      html += rowSection(label, D.main ? D.main[key] : null, more);
    }
    view.innerHTML = html || '<div class="notice"><h2>هیچ داتایەک نییە</h2></div>';
  }

  /* ---------------- browse ---------------- */
  function hashForBrowse(bs) {
    const p = new URLSearchParams();
    if (bs.type !== "all") p.set("type", bs.type);
    if (bs.sort !== "new") p.set("sort", bs.sort);
    if (bs.g) p.set("g", bs.g);
    if (bs.q) p.set("q", bs.q);
    const s = p.toString();
    return "#/browse" + (s ? "?" + s : "");
  }

  const SORTS = {
    new: (a, b) => Number(b.id) - Number(a.id),
    views: (a, b) => (Number(b.v) || 0) - (Number(a.v) || 0),
    az: (a, b) => String(a.n).localeCompare(String(b.n), "ckb"),
  };

  function renderBrowse(params) {
    const bs = {
      type: params.get("type") === "movie" || params.get("type") === "series" ? params.get("type") : "all",
      sort: params.get("sort") === "views" || params.get("sort") === "az" ? params.get("sort") : "new",
      g: params.get("g") || "",
      q: (params.get("q") || "").trim(),
    };
    document.title = "گەڕان و پاڵاوتن — بینراو";
    searchInput.value = bs.q;

    let shown = 60;

    function filtered() {
      const q = bs.q.toLowerCase();
      const list = ALL.filter((t) => {
        if (bs.type === "movie" && t.s) return false;
        if (bs.type === "series" && !t.s) return false;
        if (bs.g && !(t.g || []).includes(bs.g)) return false;
        if (q && !((t.n + " " + (t.ne || "")).toLowerCase().includes(q))) return false;
        return true;
      });
      return list.sort(SORTS[bs.sort]);
    }

    function gridHTML(list) {
      const slice = list.slice(0, shown);
      let html = `<div class="browse-count">${ku(list.length.toLocaleString("en-US"))} ئەنجام</div>`;
      if (!list.length) {
        html +=
          '<div class="notice"><h2>هیچ ئەنجامێک نەدۆزرایەوە</h2>' +
          '<p>هەوڵ بدە بە وشەیەکی تر یان فلتەرەکان بسڕەوە.</p>' +
          '<p><a class="btn ghost" href="#/browse">سڕینەوەی هەموو فلتەران</a></p></div>';
        return html;
      }
      html += `<div class="grid">${slice.map(cardHTML).join("")}</div>`;
      if (slice.length < list.length) {
        html += `<div class="load-more-wrap"><button class="btn ghost" id="loadMore">بەشی تر (${ku(list.length - slice.length)})</button></div>`;
      }
      return html;
    }

    function paint() {
      const list = filtered();
      view.innerHTML =
        '<div class="browse-bar">' +
        '<div class="pills">' +
        ["all", "movie", "series"].map((tp) => {
          const href = hashForBrowse({ ...bs, type: tp });
          const label = tp === "all" ? "هەموو" : tp === "movie" ? "فیلمەکان" : "زنجیرەکان";
          return `<a class="pill${bs.type === tp ? " active" : ""}" href="${esc(href)}">${label}</a>`;
        }).join("") +
        "</div>" +
        '<select id="sortSel" aria-label="ڕیزکردن">' +
        [["new", "دوایین زیادکراو"], ["views", "بەینیان زیاتر"], ["az", "پیتی ئەلفوبێ"]].map(([v, l]) =>
          `<option value="${v}"${bs.sort === v ? " selected" : ""}>${l}</option>`).join("") +
        "</select>" +
        '<select id="genreSel" aria-label="جۆر">' +
        `<option value="">هەموو جۆرەکان</option>` +
        GENRES.map((g) => `<option value="${esc(g)}"${bs.g === g ? " selected" : ""}>${esc(g)}</option>`).join("") +
        "</select>" +
        '<input type="search" id="browseSearch" placeholder="گەڕان لەناو ئەنجامەکان…" value="' + esc(bs.q) + '">' +
        "</div>" +
        '<div id="gridWrap">' + gridHTML(list) + "</div>";

      view.querySelectorAll(".pill").forEach((a) => {
        a.addEventListener("click", (e) => {
          const href = a.getAttribute("href");
          if (href && href.startsWith("#")) { e.preventDefault(); location.hash = href; }
        });
      });
      document.getElementById("sortSel").addEventListener("change", (e) => {
        bs.sort = e.target.value; shown = 60;
        history.replaceState(null, "", hashForBrowse(bs)); paint();
      });
      document.getElementById("genreSel").addEventListener("change", (e) => {
        bs.g = e.target.value; shown = 60;
        history.replaceState(null, "", hashForBrowse(bs)); paint();
      });
      const bsInput = document.getElementById("browseSearch");
      let deb = 0;
      bsInput.addEventListener("input", () => {
        clearTimeout(deb);
        deb = setTimeout(() => {
          bs.q = bsInput.value.trim(); shown = 60;
          history.replaceState(null, "", hashForBrowse(bs));
          document.getElementById("gridWrap").innerHTML = gridHTML(filtered());
          bindGrid();
        }, 180);
      });
      bindGrid();
    }

    function bindGrid() {
      const lm = document.getElementById("loadMore");
      if (lm) lm.addEventListener("click", () => { shown += 60; paint(); });
    }

    paint();
  }

  /* ---------------- title page ---------------- */
  function renderTitle(idStr) {
    const t = byId[idStr];
    if (!t) {
      view.innerHTML =
        '<div class="notice"><h2>ئەم توێمە نەدۆزرایەوە</h2>' +
        `<p>کۆد: <code>${esc(idStr)}</code></p>` +
        '<p><a class="btn ghost" href="#/">گەڕانەوە بۆ سەرەتا</a></p></div>';
      return;
    }
    document.title = t.n + " — بینراو";

    const seasons = t.seasons || [];
    let seasonIdx = seasons.findIndex((s) => s.eps && s.eps.length);
    if (seasonIdx < 0) seasonIdx = 0;
    let epIdx = 0;
    let curSel = 0;

    function currentVids() {
      if (!t.s) return (t.vids || []).filter((v) => v.c !== "download");
      const s = seasons[seasonIdx];
      const ep = s && s.eps[epIdx];
      return ep ? (ep.vids || []).filter((v) => v.c !== "download") : [];
    }

    const bg = assetUrl(t.bd || t.p);
    const metaBits = [];
    if (year(t.rd)) metaBits.push(`ساڵ: <b>${year(t.rd)}</b>`);
    if (t.rt) metaBits.push(`<b>${esc(t.rt)}</b>`);
    if (t.co) metaBits.push(esc(t.co));
    metaBits.push(`<span><b>${views(t.v)}</b> بینین</span>`);

    const certName = t.cert ? (typeof t.cert === "object" ? t.cert.name || "" : String(t.cert)) : "";
    const certDesc = t.cert && typeof t.cert === "object" ? t.cert.description || "" : "";
    const badges =
      (certName ? `<span class="badge gold" title="${esc(certDesc)}">${esc(certName)}</span>` : "") +
      (t.f ? '<span class="badge gold">4K</span>' : "") +
      (t.ended ? '<span class="badge dim">تەواوبوو</span>' : "") +
      (t.t250 && t.t250.length
        ? `<span class="badge">Top 250 · #${ku(t.t250[0].v)}${t.t250[0].n ? " " + esc(t.t250[0].n) : ""}</span>`
        : "");

    const downloads = t.s ? [] : (t.vids || []).filter((v) => v.c === "download");
    const dlRow = downloads.length
      ? '<div class="servers" style="margin-top:10px">' +
        downloads.map((v) =>
          `<a class="chip" href="${esc(fixUrl(v.u))}" target="_blank" rel="noopener">داگرتن` +
          (v.s ? " — " + esc(v.s) : "") + (v.q ? " (" + esc(v.q) + ")" : "") + "</a>"
        ).join("") + "</div>"
      : "";

    view.innerHTML =
      '<section class="title-hero">' +
      (bg ? `<img class="hero-bg" src="${esc(bg)}" alt="">` : "") +
      '<div class="title-hero-inner">' +
      (t.p ? `<img class="hero-poster" src="${esc(assetUrl(t.p))}" alt="${esc(t.n)}">` : "") +
      '<div class="hero-info">' +
      (badges ? `<div class="chips" style="margin-bottom:8px">${badges}</div>` : "") +
      `<h1 class="hero-title">${esc(t.n)}</h1>` +
      (t.ne ? `<div class="hero-title-en">${esc(t.ne)}</div>` : "") +
      `<div class="hero-meta">${metaBits.join("")}</div>` +
      (t.g && t.g.length
        ? '<div class="chips">' +
          t.g.map((g) => `<a class="chip" href="#/browse?g=${encodeURIComponent(g)}">${esc(g)}</a>`).join("") +
          "</div>"
        : "") +
      "</div></div></section>" +
      '<div class="t-cols"><div>' +
      '<div class="player-box"><div class="player-frame-wrap">' +
      '<div class="player-empty" id="playerEmpty" hidden>هیچ ڤیدیۆیەک بۆ ئەم هەڵبژاردنە بەردەست نییە</div>' +
      // sandbox is applied per-server in updatePlayer() — see there
      '<iframe id="playerFrame" allowfullscreen allow="autoplay; encrypted-media; fullscreen"></iframe>' +
      "</div>" +
      '<div class="servers" id="servers"></div>' + dlRow + "</div>" +
      (t.s ? '<div class="seasons" id="seasonTabs"></div><div class="ep-grid" id="epGrid"></div>' : "") +
      (t.parts && t.parts.length ? rowSection("بەشەکان", t.parts, null) : "") +
      (t.d ? '<h2 class="section-title">بارە</h2><p class="desc">' + esc(t.d) + "</p>" : "") +
      (t.cast && t.cast.length
        ? '<h2 class="section-title">ئەکتەرەکان و پیشەسازان</h2><div class="cast-row">' +
          t.cast.map((c) =>
            '<div class="cast-item">' +
            (c.p ? `<img class="cast-ava" loading="lazy" src="${esc(assetUrl(c.p))}" alt="${esc(c.n)}">` : '<div class="cast-ava"></div>') +
            `<div class="cast-name">${esc(c.n)}</div>` +
            (c.job ? `<div class="cast-job">${esc(c.job)}</div>` : "") +
            "</div>"
          ).join("") + "</div>"
        : "") +
      rowSection("های پەیوەندیدار", t.near, null) +
      "</div>" +
      "<aside>" +
      (t.staff && t.staff.length
        ? '<div class="side-box"><h3>تیمە پیشەسازییەکان</h3><div class="staff-list">' +
          t.staff.map((x) => `<div><b>${esc(x.n)}</b> <span>${esc(x.w || "")}</span></div>`).join("") +
          "</div></div>"
        : "") +
      (t.rv && t.rv.length
        ? '<div class="side-box"><h3>هەڵسەنگاندنی بینەران</h3><div class="ratings">' +
          t.rv.map((x) =>
            '<div class="rate-item"><div class="vote">' + esc(x.vote) + "</div>" +
            '<div class="rate-body"><div class="rate-user">' + esc(x.u) + "</div>" +
            '<div class="rate-comment">' + esc(x.c || "") + "</div></div></div>"
          ).join("") + "</div></div>"
        : "") +
      "</aside></div>";

    /* player wiring */
    const frame = document.getElementById("playerFrame");
    const emptyMsg = document.getElementById("playerEmpty");
    const serversEl = document.getElementById("servers");

    function updatePlayer() {
      const vids = currentVids();
      if (!vids.length) {
        frame.hidden = true;
        emptyMsg.hidden = false;
        serversEl.innerHTML = "";
        return;
      }
      frame.hidden = false;
      emptyMsg.hidden = true;
      if (curSel >= vids.length) curSel = 0;
      const u = fixUrl(vids[curSel].u);
      // Some embeds pop an extra browser tab (their ad-lander, e.g.
      // rv.convictgreyed.com) via window.open when play is clicked.
      // Sandboxing without allow-popups kills that — but only embeds that
      // ACCEPT a sandbox can use it: vidmoly and beenar.uns.bio do;
      // playerwish (StreamSB) and voe.sx (KRJ) refuse any sandboxed frame,
      // so those load bare and may pop occasionally. Must be set before
      // assigning src.
      if (/vidmoly|beenar\.uns\.bio/i.test(u)) {
        frame.setAttribute(
          "sandbox",
          "allow-scripts allow-same-origin allow-forms allow-modals allow-pointer-lock allow-orientation-lock"
        );
      } else {
        frame.removeAttribute("sandbox");
      }
      frame.src = u;
      serversEl.innerHTML = vids
        .map((v, i) =>
          `<button class="srv${i === curSel ? " active" : ""}" data-i="${i}">` +
          esc(v.s || "سێرڤەر " + (i + 1)) +
          (v.q ? `<span class="q">${esc(v.q)}</span>` : "") +
          "</button>"
        )
        .join("");
      serversEl.querySelectorAll(".srv").forEach((b) =>
        b.addEventListener("click", () => { curSel = Number(b.dataset.i); updatePlayer(); })
      );
    }

    function renderSeasonTabs() {
      const el = document.getElementById("seasonTabs");
      if (!el) return;
      el.innerHTML = seasons
        .map((s, i) =>
          `<button class="season-tab${i === seasonIdx ? " active" : ""}" data-i="${i}">` +
          `وەرزی ${ku(s.no)} <span style="opacity:.65">(${ku((s.eps || []).length)})</span></button>`
        )
        .join("");
      el.querySelectorAll(".season-tab").forEach((b) =>
        b.addEventListener("click", () => {
          seasonIdx = Number(b.dataset.i); epIdx = 0; curSel = 0;
          renderSeasonTabs(); renderEpGrid(); updatePlayer();
        })
      );
    }

    function renderEpGrid() {
      const el = document.getElementById("epGrid");
      if (!el) return;
      const s = seasons[seasonIdx];
      const eps = (s && s.eps) || [];
      if (!eps.length) {
        el.innerHTML = '<div class="notice" style="margin:20px 0"><p>ئەم وەرزە هێشتا ئەپیسۆدی نییە.</p></div>';
        return;
      }
      el.innerHTML = eps
        .map((e, i) => {
          const nVids = (e.vids || []).filter((v) => v.c !== "download").length;
          return (
            `<button class="ep-card${i === epIdx ? " active" : ""}" data-i="${i}">` +
            `<span class="ep-no">${ku(e.no)}</span>` +
            `<span style="min-width:0"><span class="ep-name">${esc(e.n)}</span><br>` +
            `<span class="ep-sub">${nVids ? ku(nVids) + " سێرڤەر" : "ڤیدیۆ نییە"}</span></span>` +
            "</button>"
          );
        })
        .join("");
      el.querySelectorAll(".ep-card").forEach((b) =>
        b.addEventListener("click", () => {
          epIdx = Number(b.dataset.i); curSel = 0;
          el.querySelectorAll(".ep-card").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
          updatePlayer();
        })
      );
    }

    if (t.s) { renderSeasonTabs(); renderEpGrid(); }
    updatePlayer();
  }

  /* ---------------- router ---------------- */
  function markNav() {
    const h = location.hash || "#/";
    const isHome = !location.hash || location.hash === "#/" || location.hash === "#";
    const pathPart = h.replace(/^#\/?/, "").split("?")[0];
    const segs = pathPart.split("/").filter(Boolean);
    const isBrowse = segs[0] === "browse";
    const params = new URLSearchParams(h.split("?")[1] || "");
    const map = {
      home: isHome,
      movie: isBrowse && params.get("type") === "movie",
      series: isBrowse && params.get("type") === "series",
      top: isBrowse && params.get("sort") === "views" && !params.get("type"),
    };
    document.querySelectorAll(".nav a").forEach((a) => {
      a.classList.toggle("active", !!map[a.dataset.nav]);
    });
  }

  function route() {
    const h = location.hash || "#/";
    const [pathPart, queryPart] = h.replace(/^#\/?/, "").split("?");
    const segs = pathPart.split("/").filter(Boolean);
    window.scrollTo(0, 0);
    if (!segs.length) renderHome();
    else if (segs[0] === "browse") renderBrowse(new URLSearchParams(queryPart || ""));
    else if (segs[0] === "title" && segs[1]) renderTitle(segs[1]);
    else renderHome();
    markNav();
  }

  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    location.hash = q ? "#/browse?q=" + encodeURIComponent(q) : "#/browse";
  });

  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
      e.preventDefault();
      searchInput.focus();
    }
  });

  window.addEventListener("hashchange", route);
  route();
})();
