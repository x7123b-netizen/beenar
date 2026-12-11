# بینراو — beenar.net offline catalog

A local, ad-free mirror of the entire [beenar.net](https://www.beenar.net) catalog:
**2,794 titles** (2,432 movies + 362 series), Kurdish Sorani, RTL, dark cinematic theme.
Data is baked into `data.js` at build time, so the site works straight from `file://`
— no server, no CORS, no network needed after the build.

## Run it

Open `index.html` in any browser. That's it.

## Rebuild the catalog

```powershell
node build.js
```

- Enumerates the beenar.net API (`part:"1"` movies, `part:"2"` series), fetches
  details + every season's episodes, and writes `data.js`.
- Resumable: progress is checkpointed in `.cache-details.json` (gitignored).
  Delete the cache to rebuild from scratch.
- Survives the site's WAF 429s (`retry-after` honored, 5 retries, auto re-pass loop).

## Files

| File | What it is |
| --- | --- |
| `index.html` / `style.css` / `app.js` | The local site (SPA, hash routing) |
| `build.js` | Catalog builder — API recon, fetch, bake `data.js` |
| `data.js` | Generated: `window.BEENAR_DATA = { titles: … }` |
| `../beenar-no-ads.user.js` | Tampermonkey userscript that kills beenar.net's ads on the live site |

## Player notes

- Video plays through **iframe embeds only** (vidmoly, beenar, StreamSB/playerwish,
  sendvid) — hls.js can't load the m3u8 cross-origin, iframes work everywhere.
- Some embeds pop an extra ad tab (`rv.convictgreyed.com` & friends) via
  `window.open` on play-click. The fix: give those frames a `sandbox` without
  `allow-popups` — works for **vidmoly** and **beenar.uns.bio** (both accept a
  sandbox). **StreamSB** (playerwish) and **KRJ** (voe.sx) refuse any sandboxed
  frame, so they load bare and may pop occasionally — pick another server then.
  **Sendvid** never pops.
- vidmoly is flaky (~half of loads show "The embed could not be loaded" from
  inside its own iframe). The server dock under the player re-loads on click —
  even clicking the active server re-fetches.