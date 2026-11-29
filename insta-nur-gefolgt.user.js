// ==UserScript==
// @name         Insta Nur Gefolgt
// @namespace    https://github.com/Clerical0931/insta-nur-gefolgt
// @version      1.0.1
// @description  Instagram in Safari nur mit Beiträgen und Stories von Konten, denen du folgst: „Gefolgt“-Feed als Startseite, kein Reels-Feed, kein Entdecken-Raster, keine Werbung, keine Vorschläge.
// @match        https://www.instagram.com/*
// @match        https://instagram.com/*
// @run-at       document-start
// @noframes
// @grant        none
// @updateURL    https://raw.githubusercontent.com/Clerical0931/insta-nur-gefolgt/main/insta-nur-gefolgt.user.js
// @downloadURL  https://raw.githubusercontent.com/Clerical0931/insta-nur-gefolgt/main/insta-nur-gefolgt.user.js
// ==/UserScript==

/*
 * Bedienung über die Adresszeile (gilt bis der Safari-Tab geschlossen wird):
 *   ?purify=test  → Testmodus: nichts wird versteckt, sondern rot gestrichelt markiert
 *   ?purify=off   → Skript aus
 *   ?purify=on    → wieder normal
 * Beispiel: https://www.instagram.com/?variant=following&purify=test
 *
 * Das Skript verändert nur, was Safari anzeigt. Es schickt keine Daten irgendwohin
 * und stellt keine eigenen Anfragen an Instagram.
 */
(function () {
  'use strict';
  if (window.top !== window.self) return;
  if (window.__ingLoaded) return;
  window.__ingLoaded = true;

  var VERSION = '1.0.1';

  // ------------------------------------------------------------------
  // Einstellungen (true = an, false = aus)
  // ------------------------------------------------------------------
  var CONFIG = {
    redirectHomeToFollowing: true, // Startseite → „Gefolgt“-Feed
    blockReelsFeed: true,          // Reels-Tab ausblenden, Reels-Feed sperren
    lockReelSwiping: true,         // geschickte Reels: kein Weiterwischen zu fremden Reels
    hideExploreGrid: true,         // Entdecken: nur Suche, kein Raster
    blockExploreSubpages: true,    // Hashtag-, Orts-, Stichwort- und Vorschlagsseiten sperren
    hideAds: true,                 // Werbung („Anzeige“, „Gesponsert“) ausblenden
    hideSuggestions: true,         // „Vorgeschlagen“, „Vorschläge für dich“ ausblenden
    hideAppBanner: true,           // Leiste „App verwenden“ ausblenden
    skipStoryAds: true             // Werbe-Stories überspringen (experimentell)
  };

  var FOLLOWING_URL = '/?variant=following';
  var ALLOWED_VARIANTS = ['following', 'favorites'];
  var HIDDEN_ATTR = 'data-ing-hidden';
  var KEY_MODE = 'ing.mode';
  var KEY_REDIRECTS = 'ing.redirects';
  var KEY_FOLLOWING_SEEN = 'ing.followingSeen';

  var AD_EXACT = { 'anzeige': 1, 'gesponsert': 1, 'sponsored': 1, 'werbung': 1, 'ad': 1 };
  var SUGGEST_EXACT = ['vorschläge für dich', 'suggestions for you', 'vorgeschlagen für dich',
    'suggested for you', 'vorgeschlagene beiträge', 'suggested posts', 'vorgeschlagene konten',
    'suggested accounts', 'vorgeschlagene reels', 'suggested reels', 'neu für dich', 'new for you'];
  var SUGGEST_PREFIX = ['vorgeschlagen', 'suggested', 'weil du ', 'because you ', 'empfohlen', 'recommended'];
  // Texte von „Nutze die App“-Bannern (Teilwort genügt, z. B. „Instagram-App öffnen“)
  var APP_PHRASES = ['app verwenden', 'app nutzen', 'app öffnen', 'in app öffnen', 'in der app',
    'app herunterladen', 'app laden', 'instagram öffnen', 'zur app', 'use the app', 'open app',
    'open in app', 'open in the app', 'view in app', 'in the app', 'get the app', 'download the app',
    'open instagram'];
  var NEXT_LABELS = ['weiter', 'next'];

  // ------------------------------------------------------------------
  // Hilfsfunktionen
  // ------------------------------------------------------------------
  function norm(text) {
    return String(text == null ? '' : text)
      .replace(/[​-‍⁠﻿]/g, '')
      .replace(/[ \s]+/g, ' ')
      .trim()
      .toLowerCase();
  }
  function ssGet(k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) {
    try {
      if (v == null) window.sessionStorage.removeItem(k);
      else window.sessionStorage.setItem(k, v);
    } catch (e) { /* Speicher gesperrt: egal */ }
  }
  function variantOf(u) {
    try { return new URLSearchParams(u.search).get('variant') || ''; } catch (e) { return ''; }
  }
  function isFollowingUrl(u) { return u.pathname === '/' && ALLOWED_VARIANTS.indexOf(variantOf(u)) !== -1; }
  function isHomeUrl(u) { return u.pathname === '/' && ALLOWED_VARIANTS.indexOf(variantOf(u)) === -1; }
  function blockedReason(u) {
    var p = u.pathname;
    if (CONFIG.blockReelsFeed && (p === '/reels/' || p === '/reels' || /^\/reels\/audio\//.test(p))) return 'Reels-Feed';
    if (CONFIG.blockExploreSubpages && /^\/explore\/(tags|locations|people|search\/keyword)(\/|$)/.test(p)) return 'Entdecken-Inhalte';
    return null;
  }
  function isSuggestionText(n) {
    if (SUGGEST_EXACT.indexOf(n) !== -1) return true;
    for (var i = 0; i < SUGGEST_PREFIX.length; i++) if (n.indexOf(SUGGEST_PREFIX[i]) === 0) return true;
    return false;
  }
  function each(list, fn) { for (var i = 0; i < list.length; i++) fn(list[i], i); }
  function whenBody(fn) {
    if (document.body) { fn(); return; }
    document.addEventListener('DOMContentLoaded', function () { fn(); }, { once: true });
  }

  // ------------------------------------------------------------------
  // Modus: an / test / aus
  // ------------------------------------------------------------------
  var mode = (function () {
    var p = null;
    try { p = new URLSearchParams(location.search).get('purify'); } catch (e) { /* egal */ }
    if (p === 'off' || p === 'test') ssSet(KEY_MODE, p);
    else if (p === 'on') ssSet(KEY_MODE, null);
    return ssGet(KEY_MODE) || 'on';
  })();
  var TEST = mode === 'test';
  var stats = {};

  // ------------------------------------------------------------------
  // Kurze Hinweise oben am Bildschirm (im Shadow DOM, unabhängig von Instagram)
  // ------------------------------------------------------------------
  var host = null;
  var shadow = null;
  var toastEl = null;
  function ensureHost() {
    if (!document.body) return false;
    if (host && document.documentElement.contains(host)) return true;
    host = document.createElement('div');
    host.id = 'ing-host';
    host.style.all = 'initial';
    shadow = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    document.body.appendChild(host);
    return true;
  }
  function toast(msg, ms) {
    whenBody(function () {
      if (!ensureHost()) return;
      if (toastEl) toastEl.remove();
      var t = document.createElement('div');
      var s = t.style;
      s.position = 'fixed'; s.left = '16px'; s.right = '16px'; s.top = '12px'; s.zIndex = '2147483647';
      s.background = 'rgba(28,28,30,.94)'; s.color = '#ffffff'; s.borderRadius = '12px';
      s.padding = '10px 14px'; s.boxShadow = '0 6px 24px rgba(0,0,0,.25)'; s.textAlign = 'center';
      s.fontFamily = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif';
      s.fontSize = '14px'; s.lineHeight = '1.35'; s.fontWeight = '600'; s.pointerEvents = 'none';
      t.textContent = msg;
      shadow.appendChild(t);
      toastEl = t;
      setTimeout(function () { if (toastEl === t) { t.remove(); toastEl = null; } }, ms || 2000);
    });
  }

  // ------------------------------------------------------------------
  // Ausblenden / wieder einblenden
  // ------------------------------------------------------------------
  function hide(el, reason) {
    if (!el || el === document.body || el === document.documentElement) return;
    if (el.getAttribute(HIDDEN_ATTR) === reason) return;
    if (!el.hasAttribute(HIDDEN_ATTR)) el.setAttribute('data-ing-prev-display', el.style.getPropertyValue('display') || '');
    el.setAttribute(HIDDEN_ATTR, reason);
    if (TEST) {
      el.style.setProperty('outline', '3px dashed #ff3b30', 'important');
      el.style.setProperty('outline-offset', '-3px', 'important');
      el.style.setProperty('opacity', '0.45', 'important');
    } else {
      el.style.setProperty('display', 'none', 'important');
    }
    stats[reason] = (stats[reason] || 0) + 1;
  }
  function unhide(el) {
    var prev = el.getAttribute('data-ing-prev-display');
    el.removeAttribute(HIDDEN_ATTR);
    el.removeAttribute('data-ing-prev-display');
    el.style.removeProperty('display');
    if (prev) el.style.setProperty('display', prev);
    el.style.removeProperty('outline');
    el.style.removeProperty('outline-offset');
    el.style.removeProperty('opacity');
  }

  // ------------------------------------------------------------------
  // Umleitung zum „Gefolgt“-Feed (mit Schutz gegen Endlosschleifen)
  // ------------------------------------------------------------------
  var redirectWarned = false;
  function goFollowing(auto, fromHome) {
    if (auto) {
      var now = Date.now();
      var seen = parseInt(ssGet(KEY_FOLLOWING_SEEN) || '0', 10) || 0;
      // Nur mitzählen, wenn wir gerade erst im „Gefolgt“-Feed angekommen waren und
      // Instagram uns sofort wieder auf die Startseite geworfen hat (sonst ist es keine Schleife).
      if (fromHome && now - seen < 5000) {
        var list = [];
        try { list = JSON.parse(ssGet(KEY_REDIRECTS) || '[]'); } catch (e) { list = []; }
        list = list.filter(function (t) { return now - t < 30000; });
        list.push(now);
        ssSet(KEY_REDIRECTS, JSON.stringify(list));
        if (list.length >= 3) {
          if (!redirectWarned) {
            redirectWarned = true;
            toast('Insta nur Gefolgt: Die Umleitung zum „Gefolgt“-Feed klappt gerade nicht. Bitte Claude Bescheid geben.', 7000);
          }
          return false;
        }
      }
      location.replace(FOLLOWING_URL);
    } else {
      location.assign(FOLLOWING_URL);
    }
    return true;
  }

  // ------------------------------------------------------------------
  // Klicks abfangen, bevor Instagram sie verarbeitet
  // ------------------------------------------------------------------
  function stopEvent(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
  }
  function onClick(ev) {
    var t = ev.target;
    if (!t || !t.closest || t === host) return;
    var a = t.closest('a[href]');
    if (!a) return;
    var u;
    try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { return; }
    if (u.host !== location.host) return;
    if (CONFIG.redirectHomeToFollowing && isHomeUrl(u)) {
      stopEvent(ev);
      if (isFollowingUrl(location)) window.scrollTo(0, 0);
      else goFollowing(false);
      return;
    }
    var reason = blockedReason(u);
    if (reason) {
      stopEvent(ev);
      toast('Gesperrt: ' + reason);
    }
  }

  // ------------------------------------------------------------------
  // Seitenwechsel beobachten (Instagram wechselt Seiten ohne Neuladen)
  // ------------------------------------------------------------------
  var lastHref = null;
  var followingSince = 0;
  function checkUrl() {
    if (location.href !== lastHref) {
      lastHref = location.href;
      onRouteChange();
    }
    if (isFollowingUrl(location)) {
      if (!followingSince) followingSince = Date.now();
      else if (Date.now() - followingSince > 3000) ssSet(KEY_REDIRECTS, null);
    } else {
      followingSince = 0;
    }
  }
  function onRouteChange() {
    if (isFollowingUrl(location)) ssSet(KEY_FOLLOWING_SEEN, String(Date.now()));
    if (CONFIG.redirectHomeToFollowing && isHomeUrl(location) && goFollowing(true, true)) return;
    if (blockedReason(location) && goFollowing(true, false)) return;
    resetRouteHides();
    scheduleScan(0);
  }
  function resetRouteHides() {
    if (location.pathname !== '/explore/') {
      each(document.querySelectorAll('[' + HIDDEN_ATTR + '="entdecken-raster"]'), unhide);
    }
  }

  // ------------------------------------------------------------------
  // 1. Werbung und Vorschläge im Feed
  // ------------------------------------------------------------------
  function headerOf(article) {
    var wrap = article.firstElementChild;
    if (wrap && wrap.children.length >= 2) return wrap.firstElementChild;
    return article.querySelector('header');
  }
  function classifyArticle(article) {
    if (CONFIG.hideAds && article.querySelector('a[href*="a_mpk="], a[href*="enable_persistent_cta"]')) return 'werbung';
    var head = headerOf(article);
    var region = head || article;
    var top = head ? 0 : article.getBoundingClientRect().top;
    var els = region.querySelectorAll('span, a, div');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var tc = el.textContent;
      if (!tc || tc.length > 60) continue;
      if (!head && el.getBoundingClientRect().top - top > 120) continue; // ohne Kopfzeile nur oberer Bereich
      var n = norm(tc);
      if (!n) continue;
      if (CONFIG.hideAds && AD_EXACT[n]) return 'werbung';
      if (CONFIG.hideSuggestions && isSuggestionText(n)) return 'vorschlag';
      if (CONFIG.hideAds && el.childElementCount > 0 && typeof el.innerText === 'string' && AD_EXACT[norm(el.innerText)]) return 'werbung';
    }
    return null;
  }
  function lca(elements) {
    if (!elements.length) return null;
    for (var cur = elements[0]; cur; cur = cur.parentElement) {
      var ok = true;
      for (var j = 1; j < elements.length; j++) if (!cur.contains(elements[j])) { ok = false; break; }
      if (ok) return cur;
    }
    return null;
  }
  function countFollowButtons(el) {
    var n = 0;
    each(el.querySelectorAll('button, [role="button"]'), function (b) {
      var t = norm(b.textContent);
      if (t === 'folgen' || t === 'follow') n++;
    });
    return n;
  }
  function filterFeed() {
    var articles = document.querySelectorAll('main article');
    each(articles, function (art) {
      if (art.hasAttribute(HIDDEN_ATTR)) return;
      var reason = classifyArticle(art);
      if (reason) hide(art, reason);
    });
    if (!CONFIG.hideSuggestions) return;
    // Vorschlags-Blöcke außerhalb von Beiträgen („Vorschläge für dich“ mit Folgen-Knöpfen)
    var feed = articles.length >= 2 ? lca(Array.prototype.slice.call(articles)) : null;
    each(document.querySelectorAll('main span'), function (s) {
      var tc = s.textContent;
      if (!tc || tc.length > 40 || s.closest('article') || s.closest('[' + HIDDEN_ATTR + ']')) return;
      var n = norm(tc);
      if (SUGGEST_EXACT.indexOf(n) === -1) return;
      var item = null;
      if (feed && feed.contains(s)) {
        item = s;
        while (item.parentElement && item.parentElement !== feed) item = item.parentElement;
        if (item.parentElement !== feed) item = null;
      }
      if (!item) {
        for (var cur = s.parentElement, k = 0; cur && cur !== document.body && k < 10; cur = cur.parentElement, k++) {
          if (cur.tagName === 'MAIN') break;
          if (countFollowButtons(cur) >= 2 && cur.getBoundingClientRect().height < 700) { item = cur; break; }
        }
      }
      if (item) hide(item, 'vorschlag');
    });
  }

  // ------------------------------------------------------------------
  // 2. Reels-Tab in der unteren Leiste
  // ------------------------------------------------------------------
  function pathOfLink(a) {
    try { var u = new URL(a.getAttribute('href'), location.href); return u.host === location.host ? u.pathname + u.search : null; }
    catch (e) { return null; }
  }
  function hideReelsTab() {
    var navLinks = [];
    var reelsLinks = [];
    each(document.querySelectorAll('a[href]'), function (a) {
      var p = pathOfLink(a);
      if (p === '/' || p === '/explore/' || p === '/direct/inbox/') navLinks.push(a);
      else if (p === '/reels/') reelsLinks.push(a);
    });
    reelsLinks.forEach(function (r) {
      if (r.closest('[' + HIDDEN_ATTR + ']')) return;
      var bar = null;
      for (var cur = r.parentElement, k = 0; cur && k < 8; cur = cur.parentElement, k++) {
        if (navLinks.some(function (n) { return cur.contains(n); })) { bar = cur; break; }
      }
      var item = r;
      if (bar) while (item.parentElement && item.parentElement !== bar) item = item.parentElement;
      hide(item, 'reels-tab');
    });
  }

  // ------------------------------------------------------------------
  // 3. Entdecken: Suche behalten, Raster ausblenden
  // ------------------------------------------------------------------
  function hideExploreGrid() {
    if (location.pathname !== '/explore/') return;
    each(document.querySelectorAll('main'), function (m) {
      if (!m.querySelector('input[type="search"], input[placeholder]')) return;
      each(m.children, function (c) {
        if (c.tagName === 'NAV' || c.querySelector('input')) return;
        hide(c, 'entdecken-raster');
      });
    });
  }

  // ------------------------------------------------------------------
  // 4. Reels: nur das geöffnete Reel, kein Weiterwischen
  // ------------------------------------------------------------------
  var swiperKeep = new WeakMap();
  function findSwiper(video) {
    var r = video.getBoundingClientRect();
    if (r.height < window.innerHeight * 0.5) return null;
    for (var cur = video.parentElement, k = 0; cur && k < 30; cur = cur.parentElement, k++) {
      if (cur === document.body || cur === document.documentElement) return null;
      var cs = window.getComputedStyle(cur);
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && cur.children.length >= 2 &&
          cur.scrollHeight > cur.clientHeight + 10) return cur;
    }
    return null;
  }
  function visibleVideoChild(sw) {
    var top = sw.getBoundingClientRect().top;
    var best = null;
    var bestDist = Infinity;
    each(sw.children, function (c) {
      if (c.hasAttribute(HIDDEN_ATTR) || !c.querySelector('video')) return;
      var d = Math.abs(c.getBoundingClientRect().top - top);
      if (d < bestDist) { bestDist = d; best = c; }
    });
    return best;
  }
  function lockReelSwipers() {
    if (/^\/stories\//.test(location.pathname)) return;
    each(document.querySelectorAll('video'), function (v) {
      if (v.closest('article') || v.closest('[' + HIDDEN_ATTR + ']')) return;
      var sw = findSwiper(v);
      if (sw && !sw.hasAttribute('data-ing-swiper')) sw.setAttribute('data-ing-swiper', '1');
    });
    each(document.querySelectorAll('[data-ing-swiper]'), function (sw) {
      var keep = swiperKeep.get(sw);
      if (!keep || keep.parentElement !== sw) {
        keep = visibleVideoChild(sw);
        if (!keep) return;
        swiperKeep.set(sw, keep);
      }
      each(sw.children, function (c) { if (c !== keep) hide(c, 'reel-weiterwischen'); });
      if (!TEST) sw.style.setProperty('overflow-y', 'hidden', 'important');
    });
  }

  // ------------------------------------------------------------------
  // 5. Leiste „App verwenden“
  // ------------------------------------------------------------------
  function fixedAncestor(el) {
    for (var cur = el, k = 0; cur && k < 12 && cur !== document.body; cur = cur.parentElement, k++) {
      var cs = window.getComputedStyle(cur);
      if ((cs.position === 'fixed' || cs.position === 'sticky') && cur.getBoundingClientRect().height < 250) return cur;
    }
    return null;
  }
  function isAppText(n) {
    if (!n || n.length > 40) return false;
    for (var i = 0; i < APP_PHRASES.length; i++) if (n.indexOf(APP_PHRASES[i]) !== -1) return true;
    return false;
  }
  // Enthält der Bereich Bedienelemente von Instagram, die bleiben müssen?
  function hasNavigation(el) {
    return !!el.querySelector('a[href="/"], a[href="/explore/"], a[href="/direct/inbox/"], a[href="/notifications/"], ' +
      'a[href="/?variant=home"], a[href="/?variant=following"], input, textarea, article, video');
  }
  // Nicht fixierte Leiste im Seiteninhalt: flacher, breiter Streifen ohne Navigation
  function inlineStrip(ctrl) {
    var best = null;
    for (var cur = ctrl.parentElement, k = 0; cur && k < 6 && cur !== document.body; cur = cur.parentElement, k++) {
      if (/^(MAIN|ARTICLE|NAV|HEADER|SECTION)$/.test(cur.tagName) || hasNavigation(cur)) break;
      var r = cur.getBoundingClientRect();
      if (r.height > 120) break;
      if (r.width >= window.innerWidth * 0.8) best = cur;
    }
    return best;
  }
  function bannerBox(ctrl) {
    var box = ctrl.closest('[data-visualcompletion="ignore"]');
    if (box && box.getBoundingClientRect().height <= 250 && !hasNavigation(box)) return box;
    var fixed = fixedAncestor(ctrl);
    if (fixed && !hasNavigation(fixed)) return fixed;
    // In Nachrichten keine Streifen ausblenden (könnte eine Nachricht sein)
    if (/^\/direct\//.test(location.pathname)) return null;
    return inlineStrip(ctrl);
  }
  function hideAppBanner() {
    each(document.querySelectorAll('button, [role="button"], [role="link"], a, span'), function (el) {
      var tc = el.textContent;
      if (!tc || tc.length > 40 || !isAppText(norm(tc))) return;
      if (el.closest('[' + HIDDEN_ATTR + ']') || el.closest('article') || el.closest('[role="textbox"]')) return;
      var ctrl = el.closest('button, [role="button"], [role="link"], a');
      if (!ctrl) {
        // reiner Text ohne Knopf: nur als Teil einer fixierten Leiste ausblenden
        var f = fixedAncestor(el);
        if (f && !hasNavigation(f)) hide(f, 'app-banner');
        return;
      }
      var box = bannerBox(ctrl);
      if (box) hide(box, 'app-banner');
      // Notlösung: nur den Knopf ausblenden – nie in Nachrichten (könnte eine Nachricht sein)
      else if (!/^\/direct\//.test(location.pathname)) hide(ctrl, 'app-banner');
    });
  }
  // Safaris eigener App-Banner („Instagram – Öffnen“ ganz oben) wird über dieses Meta-Tag ausgelöst
  function removeSmartAppBanner() {
    each(document.querySelectorAll('meta[name="apple-itunes-app"]'), function (m) { m.remove(); });
  }

  // ------------------------------------------------------------------
  // 6. Werbe-Stories überspringen (experimentell)
  // ------------------------------------------------------------------
  var lastStorySkip = 0;
  function skipStoryAd() {
    if (!/^\/stories\//.test(location.pathname)) return;
    if (Date.now() - lastStorySkip < 1500) return;
    var label = null;
    each(document.querySelectorAll('span'), function (s) {
      if (label) return;
      var tc = s.textContent;
      if (!tc || tc.length > 20 || !AD_EXACT[norm(tc)]) return;
      var r = s.getBoundingClientRect();
      if (r.width === 0 || r.bottom < 0 || r.top > window.innerHeight) return;
      label = s;
    });
    if (!label) return;
    lastStorySkip = Date.now();
    if (TEST) {
      label.style.setProperty('outline', '3px dashed #ff3b30', 'important');
      toast('Testmodus: Werbe-Story erkannt (würde übersprungen)');
      return;
    }
    var next = null;
    each(document.querySelectorAll('[aria-label]'), function (el) {
      if (next) return;
      if (NEXT_LABELS.indexOf(norm(el.getAttribute('aria-label'))) === -1) return;
      var btn = el.closest('button, [role="button"]') || el;
      var r = btn.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) next = btn;
    });
    if (next) {
      next.click();
      stats['story-werbung'] = (stats['story-werbung'] || 0) + 1;
    }
  }

  // ------------------------------------------------------------------
  // Ablauf
  // ------------------------------------------------------------------
  function scan() {
    if (!document.body) return;
    var steps = [
      [CONFIG.hideAds || CONFIG.hideSuggestions, filterFeed],
      [CONFIG.blockReelsFeed, hideReelsTab],
      [CONFIG.hideExploreGrid, hideExploreGrid],
      [CONFIG.lockReelSwiping, lockReelSwipers],
      [CONFIG.hideAppBanner, hideAppBanner],
      [CONFIG.skipStoryAds, skipStoryAd]
    ];
    steps.forEach(function (s) {
      if (!s[0]) return;
      try { s[1](); } catch (e) { /* ein Fehler darf die anderen Schritte nicht stoppen */ }
    });
  }
  var scanTimer = null;
  function scheduleScan(delay) {
    if (scanTimer) return;
    scanTimer = setTimeout(function () { scanTimer = null; scan(); }, delay == null ? 200 : delay);
  }

  function start() {
    window.addEventListener('click', onClick, true);
    window.addEventListener('popstate', checkUrl);
    checkUrl();
    // Beim Start (document-start) gibt es <html> unter Umständen noch nicht – daher das Dokument selbst beobachten
    var mo = new MutationObserver(function () {
      if (CONFIG.hideAppBanner) removeSmartAppBanner(); // sofort, bevor Safari das Meta-Tag auswertet
      scheduleScan();
    });
    mo.observe(document, { childList: true, subtree: true });
    if (CONFIG.hideAppBanner) removeSmartAppBanner();
    setInterval(checkUrl, 250);
    setInterval(function () { scheduleScan(0); }, 1500);
    whenBody(function () {
      scheduleScan(0);
      if (TEST) toast('Insta nur Gefolgt ' + VERSION + ': Testmodus – Ausgeblendetes ist rot markiert. Zurück mit ?purify=on', 5000);
    });
  }

  if (mode === 'off') {
    whenBody(function () { toast('Insta nur Gefolgt ist AUS. Wieder einschalten mit ?purify=on', 4000); });
  } else {
    start();
  }

  // Für automatische Tests und die Fehlersuche
  window.__ing = { version: VERSION, mode: mode, stats: stats, config: CONFIG, scan: scan };
})();
