// ============================================================
// Beenar Local — catalog builder
// Fetches the WHOLE beenar.net catalog (all movies + all series,
// with seasons/episodes/servers) and bakes it into data.js so the
// local site works from file:// with zero API calls at runtime.
//
// Usage:  node build.js
// Output: beenar-local/data.js  (window.BEENAR_DATA = {...})
// ============================================================
const fs = require("fs");
const path = require("path");

const BASE = "https://beenar.net";
const UA = { "User-Agent": "Mozilla/5.0", Accept: "application/json" };
const CONCURRENCY = 8;
const OUT = path.join(__dirname, "data.js");
const CACHE = path.join(__dirname, ".cache-details.json");

let cookieJar = "", csrfToken = "";

// global throttle — space out request starts so the server's rate limiter stays happy
const THROTTLE_MS = 400;
let lastStart = 0;
async function throttle() {
  const wait = lastStart + THROTTLE_MS - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastStart = Date.now();
}

// error carrying the server's Retry-After hint (seconds) when we get 429'd
function httpError(p, status, retryAfter, method) {
  const e = new Error(`non-json (${status}) ${method} ${p}`);
  e.status = status;
  if (retryAfter) e.retryAfter = Math.ceil(retryAfter * 1000); // ms
  return e;
}

async function apiGet(p) {
  await throttle();
  const r = await fetch(BASE + "/api/client/" + p, { headers: { ...UA, Cookie: cookieJar } });
  const ct = r.headers.get("content-type") || "";
  const text = await r.text();
  if (!ct.includes("json")) throw httpError(p, r.status, parseFloat(r.headers.get("retry-after")), "GET");
  return JSON.parse(text);
}

async function apiPost(p, body) {
  await throttle();
  const r = await fetch(BASE + "/api/client/" + p, {
    method: "POST",
    headers: { ...UA, "Content-Type": "application/json", "X-CSRF-TOKEN": csrfToken, "X-XSRF-TOKEN": csrfToken, Cookie: cookieJar, Referer: BASE + "/", Origin: BASE },
    body: JSON.stringify(body || {}),
  });
  const ct = r.headers.get("content-type") || "";
  const text = await r.text();
  if (!ct.includes("json")) throw httpError(p, r.status, parseFloat(r.headers.get("retry-after")), "POST");
  return JSON.parse(text);
}

async function withRetry(fn, label, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try { return await fn(); }
    catch (e) {
      if (i === tries - 1) { console.error(`  FAIL ${label}: ${e.message}`); return null; }
      // honor Retry-After when the server gave one; otherwise gentle backoff
      const wait = e.retryAfter ? e.retryAfter + 500 : 1200 * (i + 1) + Math.random() * 400;
      await new Promise(r => setTimeout(r, wait));
    }
  }
}

// waits for a (possibly down) server to come back, honoring Retry-After
async function patient(fn, label) {
  for (let i = 1; ; i++) {
    try { return await fn(); }
    catch (e) {
      if (i >= 120) { console.error(`  GIVE UP ${label}: ${e.cause?.code || e.message}`); throw e; }
      if (i === 1 || i % 6 === 0) console.log(`  waiting for server (${label}) — try ${i}: ${e.cause?.code || e.message}`);
      const wait = e.retryAfter ? e.retryAfter + 2000 : 10000; // cooldown + buffer
      await new Promise(r => setTimeout(r, wait));
    }
  }
}

// ---------- trimmers (keep the payload small) ----------
function card(t) {
  if (!t) return null;
  const c = {
    id: t.id,
    n: t.name,
    ne: t.name_en || null,
    p: t.path_poster || (t.poster ? "/storage/" + String(t.poster).replace(/^\/?(storage\/)?/, "") : null),
    bd: t.path_backdrop || null,
    d: t.description || null,
    tg: t.tagline || null,
    v: t.views || 0,
    rt: t.runtime_readable || null,
    rd: t.release_date || null,
    s: t.is_series == 1,
    f: t.is_4k == true || t.is_4k === 1,
  };
  if (t.genres) c.g = t.genres.map(x => (x.genre && x.genre.name) || x.name).filter(Boolean);
  if (t.nmra) c.r = t.nmra.map(x => ({ n: x.nmra_relation && x.nmra_relation.name, v: x.nmra })).filter(x => x.n);
  return c;
}

function videosDock(list) {
  if (!Array.isArray(list)) return [];
  return list.map(v => ({
    c: v.category,                       // full | trailer | download
    u: v.url,
    q: v.quality || null,
    s: v.server ? v.server.name : null,
  })).filter(v => v.u);
}

function detailCommon(t) {
  const d = {
    id: t.id,
    n: t.name,
    ne: t.name_en || null,
    d: t.description || "",
    tg: t.tagline || null,
    p: t.path_poster || null,
    bd: t.path_backdrop || (t.backdrop && /^https?:/.test(t.backdrop) ? t.backdrop : null),
    rt: t.runtime_readable || null,
    rd: t.release_date || null,
    v: t.views || 0,
    s: t.is_series == 1,
    f: t.is_4k == true || t.is_4k === 1,
    es: t.english_subtitle == 1,
    ended: t.series_ended == 1,
  };
  if (t.certification) d.cert = t.certification;
  if (t.country) d.co = t.country.name || null;
  if (t.company) d.cn = t.company.name || null;
  if (t.genres) d.g = t.genres.map(x => (x.genre && x.genre.name) || x.name).filter(Boolean);
  if (t.nmra) d.r = t.nmra.map(x => ({ n: x.nmra_relation && x.nmra_relation.name, v: x.nmra })).filter(x => x.n);
  if (t.top250 && t.top250.length) d.t250 = t.top250.map(x => ({ n: (x.nmra && x.nmra.name) || null, v: x.order })).filter(x => x.v != null);
  if (t.creditables) {
    d.cast = t.creditables.map(c => ({
      n: c.name,
      p: c.path_poster || null,
      job: (c.pivot && c.pivot.job) || null,
    })).filter(c => c.n);
  }
  if (t.staffs) d.staff = t.staffs.map(s => ({ n: s.staff && s.staff.name, w: s.work })).filter(x => x.n);
  if (t.ratings) {
    d.rv = t.ratings.slice(0, 8).map(x => ({
      u: x.user && x.user.name,
      vote: x.rating_vote,
      c: x.comment || null,
    })).filter(x => x.u);
  }
  if (t.videos) d.vids = videosDock(t.videos);
  if (t.part_movie && t.part_movie.length) d.parts = t.part_movie.map(card).filter(Boolean);
  return d;
}

function pool(items, worker, concurrency) {
  return new Promise(resolve => {
    const results = new Array(items.length);
    let i = 0, done = 0, active = 0;
    function schedule() {
      while (active < concurrency && i < items.length) {
        const idx = i++;
        active++;
        Promise.resolve(worker(items[idx])).then(
          r => { results[idx] = r; },
          () => { results[idx] = null; }
        ).then(() => {
          active--; done++;
          if (done % 100 === 0) console.log(`  … ${done}/${items.length}`);
          schedule();
          if (done === items.length) resolve(results);
        });
      }
    }
    schedule();
  });
}

(async () => {
  console.log("== Beenar local builder ==");
  const t0 = Date.now();

  // resume cache: keep every completed detail on disk so restarts are cheap
  let cache = {};
  try {
    cache = JSON.parse(fs.readFileSync(CACHE, "utf8"));
    console.log(`cache: ${Object.keys(cache).length} details already cached`);
  } catch {}
  let dirty = 0;
  const saveCache = () => { fs.writeFileSync(CACHE, JSON.stringify(cache)); dirty = 0; };

  // 1) cookies + CSRF (patient: the site may be temporarily down)
  const home = await patient(() => fetch(BASE + "/", { headers: UA }), "handshake");
  const setCookies = home.headers.getSetCookie ? home.headers.getSetCookie() : [];
  cookieJar = setCookies.map(c => c.split(";")[0]).join("; ");
  const html = await home.text();
  const metaCsrf = html.match(/name="csrf-token"\s+content="([^"]+)"/);
  const xsrf = setCookies.map(c => c.match(/XSRF-TOKEN=([^;]+)/)).find(Boolean);
  csrfToken = metaCsrf ? metaCsrf[1] : xsrf ? decodeURIComponent(xsrf[1]) : "";
  console.log("session ok (csrf:", !!csrfToken, ")");

  // 2) home rows
  const main = await patient(() => apiGet("main"), "main rows");
  const mainOut = {};
  for (const key of ["slide", "first_slide", "newest_movie", "newest_serise", "anime", "part_movie", "watching_now", "active_users"]) {
    if (Array.isArray(main[key])) mainOut[key] = main[key].map(card).filter(Boolean);
  }
  console.log("main rows:", Object.entries(mainOut).map(([k, v]) => `${k}[${v.length}]`).join(" "));

  // 3) full catalog via paginated POST — part "1" = movies, part "2" = series
  //    (same /api/client/movie endpoint; the part param picks the list.
  //     id namespaces are disjoint — verified 0 collisions — so one titles map is safe)
  async function enumerate(part, label) {
    const body = (p) => ({
      filter_genres: [], filter_years: [], filter_name: "", filter_country: null,
      filter_sort: "newest", filter_runtime: null, filter_status: null, filter_4k: false,
      page: String(p), part: String(part), type: null, lang: null,
    });
    const first = await patient(() => apiPost("movie", body(1)), `${label} page 1`);
    const lastPage = first.data.last_page;
    console.log(`${label}: ${first.data.total} titles across ${lastPage} pages`);
    const rows = [...(first.data.data || [])];
    for (let p = 2; p <= lastPage; p++) {
      const r = await withRetry(() => apiPost("movie", body(p)), `${label} page ${p}`);
      if (r && r.data && r.data.data) rows.push(...r.data.data);
      if (p % 20 === 0) console.log(`  … ${label} page ${p}/${lastPage}`);
    }
    return rows;
  }
  const listing = await enumerate(1, "movies");
  const seriesRows = await enumerate(2, "series");
  listing.push(...seriesRows);
  console.log(`listing fetched: ${listing.length} rows (${seriesRows.length} series)`);

  // 4) details for every title — re-pass until nothing is missing
  let seasonFetches = 0;
  async function fetchDetail(row) {
    if (cache[row.id]) return cache[row.id];          // resume: skip already-built details
    const isSeries = row.is_series == 1;
    const p = isSeries ? `series-show/${row.id}` : `title-show/${row.id}`;
    const r = await withRetry(() => apiGet(p), `detail ${row.id}`);
    if (!r || !r.data) return null;
    const t = r.data;
    const out = detailCommon(t);
    if (isSeries) {
      out.sc = t.seasons_count || (t.seasons ? t.seasons.length : 0);
      const seasonOut = [];
      for (const s of (t.seasons || [])) {
        let eps = s.episodes;
        // only season 1 is pre-embedded — fetch the rest via series-season/<id>
        if (!Array.isArray(eps)) {
          const sr = await withRetry(() => apiGet(`series-season/${s.id}`), `season ${s.id}`);
          seasonFetches++;
          eps = (sr && sr.episodes) || [];
        }
        seasonOut.push({
          id: s.id,
          no: s.number,
          rd: s.release_date || null,
          v: s.views || 0,
          eps: eps.map(e => ({
            n: e.name,
            no: e.episode_number,
            vids: videosDock(e.videos),
          })),
        });
      }
      out.seasons = seasonOut;
    }
    if (r.nearest_title && r.nearest_title.length) out.near = r.nearest_title.map(card).filter(Boolean);
    cache[row.id] = out;                               // checkpoint every success
    if (++dirty >= 25) saveCache();
    return out;
  }

  for (let pass = 1; pass <= 15; pass++) {
    const missing = listing.filter(row => !cache[row.id]);
    if (!missing.length) break;
    console.log(`details pass ${pass}: ${missing.length} to go`);
    const before = Object.keys(cache).length;
    await pool(missing, fetchDetail, CONCURRENCY);
    if (Object.keys(cache).length === before) {
      console.log("  pass added nothing — cooling down 30s before retrying");
      await new Promise(r => setTimeout(r, 30000));
    }
  }
  saveCache();
  console.log(`season fetches: ${seasonFetches}`);

  const titles = {};
  let okCount = 0, failCount = 0;
  listing.forEach(row => {
    if (cache[row.id]) { titles[row.id] = cache[row.id]; okCount++; }
    else failCount++;
  });
  console.log(`details: ${okCount} ok, ${failCount} failed`);

  // 5) write data.js
  console.log("writing data.js …");

  fs.writeFileSync(OUT, "/* baked " + new Date().toISOString() + " */\nwindow.BEENAR_DATA = " +
    JSON.stringify({ built: new Date().toISOString(), base: BASE + "/", titles: titles, main: mainOut, counts: { total: listing.length, ok: okCount, failed: failCount } }) +
    ";\n");
  console.log("done in", ((Date.now() - t0) / 1000).toFixed(1) + "s");
})().catch(e => { console.error("ERR", e); process.exit(1); });
