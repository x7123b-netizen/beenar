// ==UserScript==
// @name         Beenar — No Ads
// @namespace    beenar-no-ads
// @version      1.2.1
// @description  Removes the ads from beenar.net and its video players: kills the
// @description  invisible click-overlay (so clicking play actually plays), hides
// @description  AdSense/search-ads boxes, download buttons, next-episode popups
// @description  and the is_reklam carousel cards.
// @include      *
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  var host = location.hostname;
  var VERSION = "1.2.1";

  function vw() { return window.innerWidth || document.documentElement.clientWidth; }
  function vh() { return window.innerHeight || document.documentElement.clientHeight; }

  // ─────────────────────────────────────────────────────────────
  // 1) PLAYER FRAMES (any host: vidmoly.org, hgcloud.to, hanerix.com, …)
  // ─────────────────────────────────────────────────────────────

  // CSS-based hiding — safe selectors, injected everywhere, harmless on pages
  // that don't contain them.
  injectCSS([
    "#vidmolyadblocktest", // vidmoly adblock-test slot
    ".adsbygoogle",        // AdSense unit
    ".afs_ads",            // Google search-ads strip inside the player
    ".dl-btn-container",   // vidmoly floating download button
    ".jw-nextup-container",// jwplayer "next episode" overlay
    ".jw-nextup-header",
  ].join(",\n") + " { display: none !important; }");

  // Class-based killing — survives players that rewrite the style attribute
  // afterwards (an inline style set by us can be wiped; a CSS rule can't).
  injectCSS(".bn-dead { pointer-events: none !important; }");

  // ── The invisible click-trap ─────────────────────────────────
  // While the player is idle/paused, an <a target="_blank"> covering the whole
  // player sits on top of the video. Every click lands on it and opens an ad
  // tab instead of playing. We kill it two ways:
  //   A) pointer-events: none as soon as it's detected (with retries, since
  //      it's often added before layout, when its rect is still 0×0)
  //   B) a capture-phase click interceptor: if a click STILL lands on the
  //      trap, disable it and replay the click onto whatever is underneath
  //      (the jwplayer play button) — so "press play" always plays.

  function isTrap(a) {
    var r = a.getBoundingClientRect();
    if (!(r.width > vw() * 0.5 && r.height > vh() * 0.5)) return false;
    // Only links that leave the frame count as traps — never big internal
    // links (e.g. the hero-carousel slides on beenar.net).
    return a.target === "_blank" || (a.host && a.host !== location.host);
  }

  function killTrap(a) {
    a.__bnDone = true;
    a.classList.add("bn-dead");
    a.style.setProperty("pointer-events", "none", "important");
    if (a.parentElement) {
      a.parentElement.classList.add("bn-dead");
      a.parentElement.style.setProperty("pointer-events", "none", "important");
    }
  }

  function trapOne(a) {
    if (a.__bnDone) return;
    var r = a.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      // Added before layout — re-check shortly, several times.
      if (!a.__bnRetry) {
        a.__bnRetry = true;
        var recheck = function () { trapOne(a); };
        if (window.requestAnimationFrame) {
          requestAnimationFrame(function () { setTimeout(recheck, 0); });
        }
        setTimeout(recheck, 400);
        setTimeout(recheck, 1200);
      }
      return;
    }
    if (isTrap(a)) killTrap(a);
  }

  function sweepTraps(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.tagName === "A") trapOne(root);
    var anchors = root.querySelectorAll("a");
    for (var i = 0; i < anchors.length; i++) trapOne(anchors[i]);
  }

  // vidmoly also drops a full-size (often empty, about:blank) iframe over the
  // player once playback starts; it eats clicks too. Neutralise big iframes.
  // (Handles the case where the added node IS the iframe itself.)
  function killBigFrames(root) {
    if (!root) return;
    var frames = root.tagName === "IFRAME" ? [root] : [];
    if (root.querySelectorAll) {
      var list = root.querySelectorAll("iframe");
      for (var i = 0; i < list.length; i++) frames.push(list[i]);
    }
    for (var j = 0; j < frames.length; j++) {
      var r = frames[j].getBoundingClientRect();
      if (r.width > vw() * 0.5 && r.height > vh() * 0.5) {
        frames[j].classList.add("bn-dead");
        frames[j].style.setProperty("pointer-events", "none", "important");
      }
    }
  }

  // (B) Click interceptor — the safety net.
  document.addEventListener("click", function (e) {
    var t = e.target;
    var a = t && t.closest ? t.closest("a") : null;
    if (!a || !isTrap(a)) return;
    e.preventDefault();
    e.stopPropagation();
    killTrap(a);
    // Replay the click onto whatever is underneath (e.g. the play button).
    var below = document.elementFromPoint(e.clientX, e.clientY);
    if (!below || below === a || a.contains(below) ||
        below === document.body || below === document.documentElement ||
        below.tagName === "IFRAME") {
      // No useful element under the cursor — fall back to the player itself.
      below = document.querySelector(".jw-icon-display") ||
              document.querySelector(".jw-display-icon-container") ||
              document.querySelector("video");
    }
    if (below && below !== a && !a.contains(below)) {
      try {
        // dispatchEvent (not .click()) — works on SVG elements too, and the
        // bubbling event reaches jwplayer's handlers on ancestor elements.
        below.dispatchEvent(new MouseEvent("click", {
          bubbles: true, cancelable: true,
          clientX: e.clientX, clientY: e.clientY
        }));
      } catch (err) { /* ignore */ }
    }
  }, true);

  function playerPass() {
    sweepTraps(document.documentElement);
    killBigFrames(document.documentElement);
    maybeBadge();
    setTimeout(maybeBadge, 2500); // players initialise late — check again
    new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        m.addedNodes.forEach(function (node) {
          if (node.nodeType === 1) { sweepTraps(node); killBigFrames(node); }
        });
      });
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  // ── Visible proof-of-life ────────────────────────────────────
  // A tiny "BN 1.2.1" badge fades in at the bottom-left corner, so you can
  // SEE the script is running in this frame. If you don't see it, the script
  // isn't running here (check the Tampermonkey "Allow User Scripts" toggle).
  function showBadge() {
    if (document.__bnBadgeShown || !document.body) return;
    document.__bnBadgeShown = true;
    var d = document.createElement("div");
    d.textContent = "BN " + VERSION;
    d.style.cssText =
      "position:fixed;left:6px;bottom:6px;z-index:2147483647;" +
      "padding:2px 8px;border-radius:4px;background:rgba(0,0,0,.7);" +
      "color:#8f8;font:11px/1.5 monospace;pointer-events:none;" +
      "transition:opacity 1.2s;opacity:0;";
    document.body.appendChild(d);
    requestAnimationFrame(function () { d.style.opacity = "1"; });
    setTimeout(function () { d.style.opacity = "0"; }, 4500);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 6000);
  }

  function maybeBadge() {
    var onSite = host === "beenar.net" || host === "www.beenar.net";
    var hasPlayer = !!(document.querySelector && document.querySelector("video, .jwplayer"));
    if (onSite || hasPlayer) showBadge();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", playerPass);
  } else {
    playerPass();
  }

  // ─────────────────────────────────────────────────────────────
  // 2) SITE SIDE (beenar.net)
  // ─────────────────────────────────────────────────────────────
  if (host === "beenar.net" || host === "www.beenar.net") {
    injectCSS(".s-ad-media-wrap { display: none !important; }");

    // The ad card lives inside a slide wrapper; hide the whole wrapper so no
    // empty slide is left behind.
    function hideAdCards(root) {
      var anchors = root.matches && root.matches("a.s-ad-media-wrap")
        ? [root]
        : root.querySelectorAll("a.s-ad-media-wrap");
      for (var i = 0; i < anchors.length; i++) {
        if (anchors[i].parentElement) anchors[i].parentElement.style.display = "none";
      }
    }

    function sitePass() {
      hideAdCards(document);
      new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          m.addedNodes.forEach(function (node) {
            if (node.nodeType === 1) hideAdCards(node);
          });
        });
      }).observe(document.documentElement, { childList: true, subtree: true });
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", sitePass);
    } else {
      sitePass();
    }
  }

  // ─────────────────────────────────────────────────────────────
  function injectCSS(css) {
    var s = document.createElement("style");
    s.textContent = css;
    if (document.head) {
      document.head.appendChild(s);
    } else {
      document.addEventListener("DOMContentLoaded", function () {
        document.head.appendChild(s);
      });
    }
  }
})();