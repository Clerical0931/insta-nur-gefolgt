// ==UserScript==
// @name         Insta Nur Gefolgt – Diagnose
// @namespace    https://github.com/Clerical0931/insta-nur-gefolgt
// @version      0.1.0
// @description  Erfasst anonymisiert den Aufbau der Instagram-Webseite, damit das Filter-Skript passend gebaut werden kann. Verändert nichts an Instagram und sendet nichts.
// @match        https://www.instagram.com/*
// @match        https://instagram.com/*
// @run-at       document-idle
// @noframes
// @grant        none
// @updateURL    https://raw.githubusercontent.com/Clerical0931/insta-nur-gefolgt/main/insta-diagnose.user.js
// @downloadURL  https://raw.githubusercontent.com/Clerical0931/insta-nur-gefolgt/main/insta-diagnose.user.js
// ==/UserScript==

/*
 * Was dieses Skript tut:
 *  - Es zeigt auf instagram.com einen kleinen runden Knopf (🔍) am rechten Rand.
 *  - Auf Knopfdruck beschreibt es den AUFBAU der aktuellen Seite: welche Links es gibt
 *    (z. B. /reels/), wo Wörter wie „Gesponsert“ stehen, wo das Beitrags-Raster liegt usw.
 *  - Benutzernamen, Beitrags-IDs, Bildunterschriften, Kommentare und Nachrichten werden NIE
 *    übernommen: Texte erscheinen nur, wenn sie in einer festen Liste bekannter
 *    Instagram-Bedienelemente stehen (z. B. „Startseite“, „Folgen“, „Gesponsert“).
 *  - Der Bericht bleibt auf dem Gerät (Browser-Speicher von instagram.com), bis du ihn
 *    selbst kopierst. Es wird nichts verschickt und nichts an Instagram verändert.
 */
(function () {
  'use strict';
  if (window.top !== window.self) return;
  if (window.__igDiagLoaded) return;
  window.__igDiagLoaded = true;

  var VERSION = '0.1.0';
  var KEY_SNAPS = 'igdiag.v1.snapshots';
  var KEY_NAV = 'igdiag.v1.nav';
  var MAX_NAV = 120;

  // ------------------------------------------------------------------
  // Aufgaben, die der Nutzer nacheinander erfasst
  // ------------------------------------------------------------------
  var TASKS = [
    { id: 'following', label: '1. „Gefolgt“-Feed', required: true,
      hint: 'Öffne instagram.com/?variant=following oder tippe oben aufs Instagram-Logo und wähle „Gefolgt“. Scrolle ca. 10 Beiträge nach unten. Dann erfassen.' },
    { id: 'home', label: '2. Normale Startseite', required: true,
      hint: 'Öffne instagram.com ohne Zusatz. Scrolle, bis du Werbung („Gesponsert“) oder „Vorgeschlagen für dich“ siehst (oder ca. 20 Beiträge). Dann erfassen.' },
    { id: 'search', label: '3. Suche mit Raster', required: true,
      hint: 'Tippe unten auf die Lupe. Wenn das Raster mit fremden Beiträgen zu sehen ist: erfassen.' },
    { id: 'searchResults', label: '4. Suchergebnisse', required: true,
      hint: 'Tippe ins Suchfeld und gib einen beliebigen Namen ein. Wenn Ergebnisse erscheinen: erfassen.' },
    { id: 'dmReel', label: '5. Reel aus einer Nachricht', required: true,
      hint: 'Öffne deine Nachrichten und tippe auf ein Reel, das dir jemand geschickt hat. Während es läuft: erfassen. (Kein Reel in deinen Nachrichten? Dann 5 und 6 überspringen.)' },
    { id: 'dmReelSwipe', label: '6. Dasselbe Reel nach dem Wischen', required: true,
      hint: 'Wische in diesem Reel einmal nach oben. Egal, was passiert: erfassen.' },
    { id: 'reelsFeed', label: '7. Reels-Feed', required: true,
      hint: 'Tippe unten auf das Reels-Symbol. Wenn ein Reel läuft: erfassen.' },
    { id: 'story', label: '8. Story-Werbung (optional)', required: false, delay: 4,
      hint: 'Nur falls dir in den Stories Werbung begegnet: Auf „Erfassen“ tippen, dann hast du 4 Sekunden, um mit dem Finger auf die Werbe-Story zu drücken und sie so anzuhalten.' },
    { id: 'other', label: '9. Sonstiges (optional)', required: false,
      hint: 'Wenn dich auf einer anderen Seite etwas stört: dort erfassen und mir im Chat kurz schreiben, was.' }
  ];

  // ------------------------------------------------------------------
  // Speicher (mit Ausweichlösung, falls der Browser-Speicher gesperrt ist)
  // ------------------------------------------------------------------
  var memoryStore = {};
  function storageGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      if (key in memoryStore) return memoryStore[key];
    }
    return key in memoryStore ? memoryStore[key] : fallback;
  }
  function storageSet(key, value) {
    memoryStore[key] = value;
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* nur im Speicher */ }
  }
  function storageRemove(key) {
    delete memoryStore[key];
    try { window.localStorage.removeItem(key); } catch (e) { /* egal */ }
  }

  // ------------------------------------------------------------------
  // Anonymisierung: bekannte Bedienelement-Texte (alles andere wird geschwärzt)
  // ------------------------------------------------------------------
  var UI_TERMS = [
    // Navigation
    'Instagram', 'Startseite', 'Home', 'Suche', 'Suchen', 'Search', 'Entdecken', 'Explore',
    'Suchen und entdecken', 'Search and explore', 'Reels', 'Reel', 'Nachrichten', 'Messages',
    'Direct', 'Messenger', 'Chats', 'Benachrichtigungen', 'Notifications', 'Aktivität', 'Activity',
    'Erstellen', 'Create', 'Neuer Beitrag', 'New post', 'Beitrag', 'Post', 'Profil', 'Profile',
    'Mehr', 'More', 'Einstellungen', 'Settings', 'Zurück', 'Back', 'Schließen', 'Close',
    'Weiter', 'Next', 'Abbrechen', 'Cancel', 'Löschen', 'Clear', 'Alle löschen', 'Clear all',
    'Threads', 'Meta AI', 'Meta Verified', 'Gefolgt', 'Following', 'Abonniert', 'Favoriten',
    'Favorites', 'Für dich', 'For you', 'Freunde', 'Friends', 'Live', 'Neu', 'New',
    // Beiträge
    'Gefällt mir', 'Like', 'Gefällt mir nicht mehr', 'Unlike', 'Kommentieren', 'Comment',
    'Kommentar', 'Kommentare', 'Comments', 'Teilen', 'Share', 'Senden', 'Send', 'Speichern',
    'Save', 'Entfernen', 'Remove', 'Mehr Optionen', 'More options', 'Optionen', 'Options',
    'Ton an', 'Ton aus', 'Audio an', 'Audio aus', 'Audio is muted', 'Audio is playing',
    'Stummschalten', 'Mute', 'Unmute', 'Wiedergabe', 'Play', 'Pause', 'Abspielen',
    'Originalton', 'Original audio', 'Audio', 'Übersetzung anzeigen', 'See translation',
    'mehr', 'more', 'Alle anzeigen', 'Alle ansehen', 'See all', 'View all', 'Mehr anzeigen',
    'Mehr ansehen', 'See more', 'Weniger anzeigen', 'See less', 'Markiert', 'Tagged',
    'Karussell', 'Carousel', 'Clip', 'Video', 'Foto', 'Photo', 'Bild', 'Image',
    'Emoji', 'Posten', 'Antworten', 'Reply', 'Verifiziert', 'Verified',
    // Vorschläge / Werbung
    'Folgen', 'Follow', 'Zurückfolgen', 'Follow back', 'Gesponsert', 'Sponsored', 'Anzeige',
    'Werbung', 'Ad', 'Bezahlte Partnerschaft', 'Paid partnership', 'Mehr dazu', 'Learn more',
    'Jetzt einkaufen', 'Shop now', 'Jetzt kaufen', 'Buy now', 'Jetzt buchen', 'Book now',
    'Registrieren', 'Sign up', 'Jetzt registrieren', 'Installieren', 'Install', 'Install now',
    'Jetzt installieren', 'Herunterladen', 'Download', 'Jetzt ansehen', 'Watch now',
    'Kontakt', 'Contact us', 'Angebot sichern', 'Get offer', 'Jetzt bewerben', 'Apply now',
    'Mehr erfahren', 'Weitere Infos', 'Vorgeschlagen für dich', 'Suggested for you',
    'Vorgeschlagene Beiträge', 'Suggested posts', 'Vorschläge für dich', 'Suggestions for you',
    'Vorgeschlagene Reels', 'Suggested reels', 'Vorgeschlagen', 'Suggested', 'Empfohlen',
    'Recommended', 'Nicht interessiert', 'Not interested', 'Interessiert', 'Interested',
    'Verbergen', 'Hide', 'Ausblenden', 'Warum siehst du das?', 'Why you\'re seeing this',
    'Du bist auf dem neuesten Stand', 'You\'re all caught up', 'You’re all caught up',
    'Ältere Beiträge ansehen', 'View older posts',
    // Stories
    'Story', 'Stories', 'Deine Story', 'Your story', 'Story ansehen', 'Neue Story',
    // App-Werbung von Instagram selbst
    'App öffnen', 'Open app', 'In der App öffnen', 'Open in app', 'Open Instagram',
    'Instagram öffnen', 'App verwenden', 'Use the app', 'App herunterladen', 'Get the app',
    'Nicht jetzt', 'Not now', 'Jetzt nicht', 'Anmelden', 'Log in', 'Abmelden', 'Log out',
    'Benachrichtigungen aktivieren', 'Turn on notifications', 'Einschalten', 'Turn on',
    // Suche
    'Letzte', 'Recent', 'Zuletzt gesucht', 'Recent searches', 'Keine kürzlichen Suchen',
    'No recent searches', 'Konten', 'Accounts', 'Hashtags', 'Orte', 'Places', 'Tags', 'Top',
    'Audio-Inhalte', 'Ergebnisse', 'Results', 'Keine Ergebnisse gefunden', 'No results found'
  ];
  // Texte, die mit diesen Wörtern BEGINNEN, werden nur als „Anfang…“ übernommen
  var UI_PREFIXES = [
    'Vorgeschlagen', 'Suggested', 'Vorschläge', 'Suggestions', 'Weil du', 'Because you',
    'Gefolgt von', 'Followed by', 'Profilbild von', 'Profile picture', 'Foto von', 'Photo by',
    'Foto geteilt von', 'Photo shared by', 'Video von', 'Video by', 'Gefällt', 'Liked by',
    'Alle ', 'View all', 'Kommentare', 'Bezahlte Partnerschaft', 'Paid partnership',
    'Gesponsert', 'Sponsored', 'Story von', 'Story by', 'Reel von', 'Reel by', 'Neu auf',
    'New on', 'Empfohlen', 'Recommended', 'Beliebt', 'Popular', 'Entdecke', 'Discover',
    'Threads', 'Meta AI', 'Hol dir', 'Get ', 'Du bist auf dem neuesten Stand',
    'You\'re all caught up', 'You’re all caught up', 'Mehr von', 'More from', 'Audio is',
    'Abgespielt', 'Plays', 'Aufrufe', 'Views'
  ];

  var MARKERS = [
    { key: 'werbung', exact: ['gesponsert', 'sponsored', 'anzeige', 'werbung', 'ad'],
      contains: ['bezahlte partnerschaft', 'paid partnership'] },
    { key: 'vorschlag', exact: [],
      contains: ['vorgeschlagen', 'suggested', 'vorschläge für dich', 'suggestions for you',
        'weil du', 'because you', 'empfohlen', 'recommended', 'neu für dich', 'new for you'] },
    { key: 'folgen-knopf', exact: ['folgen', 'follow', 'zurückfolgen', 'follow back'], contains: [] },
    { key: 'werbe-knopf', exact: ['mehr dazu', 'learn more', 'jetzt einkaufen', 'shop now',
        'jetzt kaufen', 'buy now', 'jetzt buchen', 'book now', 'registrieren', 'sign up',
        'jetzt registrieren', 'installieren', 'install', 'install now', 'jetzt installieren',
        'herunterladen', 'download', 'jetzt ansehen', 'watch now', 'kontakt', 'contact us',
        'angebot sichern', 'get offer', 'jetzt bewerben', 'apply now', 'mehr erfahren',
        'weitere infos'], contains: [] },
    { key: 'ende-feed', exact: [], contains: ['auf dem neuesten stand', 'all caught up',
        'ältere beiträge', 'older posts'] },
    { key: 'threads', exact: ['threads'], contains: ['auf threads', 'on threads'] },
    { key: 'meta-ai', exact: ['meta ai'], contains: ['meta ai'] },
    { key: 'app-werbung', exact: [], contains: ['app öffnen', 'open app', 'in der app',
        'open in app', 'open instagram', 'instagram öffnen', 'app verwenden', 'use the app',
        'app herunterladen', 'get the app'] }
  ];

  function norm(text) {
    return String(text == null ? '' : text)
      .replace(/[​-‍⁠﻿]/g, '')
      .replace(/[ \s]+/g, ' ')
      .trim()
      .toLowerCase();
  }
  var TERM_MAP = {};
  UI_TERMS.forEach(function (t) { TERM_MAP[norm(t)] = t; });
  var PREFIX_LIST = UI_PREFIXES.map(function (p) { return { n: norm(p), label: p.trim() }; });

  // Gibt einen Text nur zurück, wenn er ein bekanntes Bedienelement ist; sonst ''
  function safeText(text) {
    var n = norm(text);
    if (!n) return '';
    if (TERM_MAP[n]) return TERM_MAP[n];
    for (var i = 0; i < PREFIX_LIST.length; i++) {
      if (n.indexOf(PREFIX_LIST[i].n) === 0) return PREFIX_LIST[i].label + '…';
    }
    return '';
  }

  function markerHits(text) {
    var n = norm(text);
    if (!n || n.length > 80) return [];
    var hits = [];
    MARKERS.forEach(function (m) {
      var hit = null;
      m.exact.forEach(function (t) { if (!hit && n === t) hit = t; });
      m.contains.forEach(function (t) { if (!hit && n.indexOf(t) !== -1) hit = t; });
      if (hit) hits.push({ key: m.key, term: hit });
    });
    return hits;
  }

  // ------------------------------------------------------------------
  // Anonymisierung von Links
  // ------------------------------------------------------------------
  var ROUTES_FIRST = ['p', 'reel', 'reels', 'tv', 'explore', 'direct', 'stories', 'accounts',
    'about', 'legal', 'web', 'emails', 'challenge', 'your_activity', 'ar', 'create', 'lite',
    'notifications', 'session', 'oauth', 'nametag', 'qr'];
  var ROUTES_LATER = ['p', 'reel', 'reels', 'tv', 'explore', 'search', 'tags', 'locations',
    'direct', 'inbox', 't', 'new', 'requests', 'stories', 'highlights', 'accounts', 'edit',
    'activity', 'saved', 'tagged', 'followers', 'following', 'mutualfollowers', 'feed',
    'guides', 'channel', 'audio', 'music', 'all-posts', 'settings', 'archive', 'reels_tab',
    'general', 'privacy_and_security', 'notifications', 'select', 'style', 'details',
    'favorites', 'close_friends', 'blocked_accounts', 'muted_accounts', 'topics', 'people'];
  var ID_AFTER = ['p', 'reel', 'reels', 'tv', 't', 'highlights', 'audio', 'locations', 'music'];

  function sanitizePath(pathname) {
    var raw = String(pathname || '/');
    var segs = raw.split('/').filter(function (s) { return s.length > 0; });
    var out = segs.map(function (s, i) {
      var low = s.toLowerCase();
      var prev = i > 0 ? segs[i - 1].toLowerCase() : '';
      if (/^\d+$/.test(s)) return ':id';
      if (i > 0 && ID_AFTER.indexOf(prev) !== -1) return ':id';
      if (prev === 'tags') return ':tag';
      if (prev === 'stories') return ':user';
      if (i === 0) return ROUTES_FIRST.indexOf(low) !== -1 ? low : ':user';
      return ROUTES_LATER.indexOf(low) !== -1 ? low : ':x';
    });
    var path = '/' + out.join('/');
    if (out.length && raw.charAt(raw.length - 1) === '/') path += '/';
    return path;
  }

  function sanitizeSearch(search) {
    var parts = [];
    try {
      var sp = new URLSearchParams(search || '');
      sp.forEach(function (v, k) {
        var key = /^[a-z0-9_]{1,24}$/i.test(k) ? k : '…';
        if (k === 'variant') parts.push('variant=' + (/^[a-z_]{1,24}$/i.test(v) ? v : '…'));
        else parts.push(key + '=…');
      });
    } catch (e) { /* egal */ }
    return parts.length ? '?' + parts.join('&') : '';
  }

  var KNOWN_HOSTS = ['l.instagram.com', 'help.instagram.com', 'about.instagram.com',
    'www.facebook.com', 'facebook.com', 'm.facebook.com', 'www.threads.net', 'threads.net',
    'www.threads.com', 'threads.com', 'apps.apple.com', 'itunes.apple.com', 'play.google.com',
    'about.meta.com', 'www.meta.ai', 'meta.ai', 'transparency.meta.com', 'privacycenter.instagram.com'];

  function sanitizeHref(href) {
    if (!href) return '(leer)';
    var h = String(href).trim();
    if (h === '#' || h.indexOf('javascript:') === 0) return '#';
    var u;
    try { u = new URL(h, window.location.href); } catch (e) { return '(ungültig)'; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '(' + u.protocol.replace(':', '') + ')';
    var host = u.hostname.toLowerCase();
    if (host === 'www.instagram.com' || host === 'instagram.com') {
      return sanitizePath(u.pathname) + sanitizeSearch(u.search);
    }
    return 'extern(' + (KNOWN_HOSTS.indexOf(host) !== -1 ? host : 'andere') + ')';
  }

  // ------------------------------------------------------------------
  // DOM-Hilfsfunktionen
  // ------------------------------------------------------------------
  var host = null; // unser eigener Knopf/Panel (wird bei der Analyse übersprungen)
  function isOurs(el) { return !!(host && el && (el === host || host.contains(el))); }

  function allElements(root) {
    var list = (root || document.body).getElementsByTagName('*');
    var out = [];
    for (var i = 0; i < list.length; i++) if (!isOurs(list[i])) out.push(list[i]);
    return out;
  }

  function dataAttrNames(el) {
    var names = [];
    for (var i = 0; i < el.attributes.length; i++) {
      var n = el.attributes[i].name;
      if (n.indexOf('data-') === 0 && n !== 'data-visualcompletion') names.push(n.slice(5));
    }
    return names;
  }

  function segOf(el) {
    var tag = el.tagName.toLowerCase();
    var s = tag;
    var role = el.getAttribute('role');
    if (role) s += '[role=' + role + ']';
    var dv = el.getAttribute('data-visualcompletion');
    if (dv) s += '[dv=' + dv + ']';
    var al = el.getAttribute('aria-label');
    if (al != null) { var st = safeText(al); s += st ? '[aria="' + st + '"]' : '[aria=…]'; }
    var dn = dataAttrNames(el);
    if (dn.length) s += '{' + dn.join(',') + '}';
    if (tag === 'a') s += '(' + sanitizeHref(el.getAttribute('href')) + ')';
    if (tag === 'input') s += '[type=' + (el.getAttribute('type') || 'text') + ']';
    var p = el.parentElement;
    if (p && p.children.length > 1) s += ':' + (Array.prototype.indexOf.call(p.children, el) + 1);
    return s;
  }

  // Pfad vom <body> (bzw. von stopAt) bis zum Element; aufeinanderfolgende einfache „div“ werden zusammengefasst
  function pathOf(el, stopAt) {
    var parts = [];
    var cur = el;
    var stop = stopAt || document.body;
    while (cur && cur !== stop && cur !== document.documentElement) {
      parts.unshift(segOf(cur));
      cur = cur.parentElement;
    }
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var last = out[out.length - 1];
      if (parts[i] === 'div' && last && /^div(×\d+)?$/.test(last)) {
        var m = last.match(/×(\d+)/);
        out[out.length - 1] = 'div×' + ((m ? parseInt(m[1], 10) : 1) + 1);
      } else {
        out.push(parts[i]);
      }
    }
    return (stopAt ? '' : 'body>') + out.join('>');
  }

  function lca(elements) {
    if (!elements.length) return null;
    var chain = [];
    var cur = elements[0];
    while (cur) { chain.push(cur); cur = cur.parentElement; }
    for (var i = 0; i < chain.length; i++) {
      var cand = chain[i];
      var ok = true;
      for (var j = 1; j < elements.length; j++) {
        if (!cand.contains(elements[j])) { ok = false; break; }
      }
      if (ok) return cand;
    }
    return null;
  }

  function rectStr(el) {
    var r = el.getBoundingClientRect();
    return 'x' + Math.round(r.left) + ' y' + Math.round(r.top) + ' ' + Math.round(r.width) + '×' + Math.round(r.height);
  }

  function countMap(arr) {
    var m = {};
    arr.forEach(function (k) { m[k] = (m[k] || 0) + 1; });
    return m;
  }
  function mapStr(m, limit) {
    var keys = Object.keys(m).sort(function (a, b) { return m[b] - m[a]; });
    var shown = keys.slice(0, limit || 12).map(function (k) { return k + (m[k] > 1 ? '×' + m[k] : ''); });
    if (keys.length > (limit || 12)) shown.push('(+' + (keys.length - (limit || 12)) + ' weitere)');
    return shown.join(', ') || '–';
  }

  function linkPatterns(root) {
    var links = Array.prototype.slice.call(root.querySelectorAll('a[href]'));
    if (root.matches && root.matches('a[href]')) links.unshift(root);
    var arr = [];
    for (var i = 0; i < links.length; i++) if (!isOurs(links[i])) arr.push(sanitizeHref(links[i].getAttribute('href')));
    return countMap(arr);
  }

  // Jeden Link/Knopf eines Bereichs einzeln auflisten (für Menüleisten)
  function controlLines(container, pad, max) {
    var lines = [];
    var ctrls = container.querySelectorAll('a[href], button, [role="button"], [role="tab"], [role="link"]');
    for (var k = 0; k < ctrls.length && k < (max || 20); k++) {
      var a = ctrls[k];
      if (isOurs(a)) continue;
      var lbl = safeText(a.getAttribute('aria-label')) || safeText(a.textContent);
      if (!lbl) { var sv = a.querySelector('svg[aria-label]'); if (sv) lbl = safeText(sv.getAttribute('aria-label')); }
      if (!lbl) { var ti = a.querySelector('svg title'); if (ti) lbl = safeText(ti.textContent); }
      if (!lbl) { var im = a.querySelector('img[alt]'); if (im) lbl = safeText(im.getAttribute('alt')); }
      var kind = a.tagName.toLowerCase() === 'a' ? 'Link ' + sanitizeHref(a.getAttribute('href')) : (a.getAttribute('role') || 'button');
      lines.push(pad + '- ' + kind + ' | „' + (lbl || '?') + '“ | ' + rectStr(a));
    }
    if (ctrls.length > (max || 20)) lines.push(pad + '… ' + (ctrls.length - (max || 20)) + ' weitere');
    return lines;
  }

  // Bekannte Bedienelement-Texte in einem Bereich (aus Text, aria-label, svg-Titel, Bild-Alt)
  function uiTexts(root) {
    var found = {};
    var unknown = 0;
    var els = [root].concat(allElements(root)).slice(0, 4000);
    els.forEach(function (el) {
      var al = el.getAttribute && el.getAttribute('aria-label');
      if (al) { var s1 = safeText(al); if (s1) found[s1] = (found[s1] || 0) + 1; else unknown++; }
      var tag = el.tagName.toLowerCase();
      if (tag === 'title' || tag === 'img') {
        var t = tag === 'img' ? el.getAttribute('alt') : el.textContent;
        if (t) { var s2 = safeText(t); if (s2) found[s2] = (found[s2] || 0) + 1; else unknown++; }
        return;
      }
      if (tag === 'svg' || tag === 'path' || tag === 'script' || tag === 'style') return;
      var txt = el.textContent || '';
      if (el.childElementCount === 0 || txt.length <= 40) {
        if (el.childElementCount > 0 && el.parentElement && (el.parentElement.textContent || '').trim() === txt.trim()) return;
        if (!txt.trim()) return;
        var s3 = safeText(txt);
        if (s3) found[s3] = (found[s3] || 0) + 1; else if (el.childElementCount === 0) unknown++;
      }
    });
    return { found: found, unknown: unknown };
  }

  // Fundstellen von Markern (Werbung, Vorschläge …): jeweils das tiefste Element mit dem Text
  function findMarkers(root) {
    var results = [];
    var els = allElements(root);
    els.forEach(function (el) {
      var tag = el.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'svg' || tag === 'path') return;
      var sources = [];
      var tc = el.textContent || '';
      if (tc.trim() && tc.length <= 80) {
        sources.push({ via: 'text', text: tc });
        if (el.childElementCount > 0 && typeof el.innerText === 'string' && norm(el.innerText) !== norm(tc)) {
          sources.push({ via: 'sichtbarer-text', text: el.innerText });
        }
      }
      var al = el.getAttribute('aria-label');
      if (al) sources.push({ via: 'aria-label', text: al });
      var seenKeys = {};
      sources.forEach(function (src) {
        markerHits(src.text).forEach(function (hit) {
          if (seenKeys[hit.key]) return;
          if (src.via !== 'aria-label') {
            // nur das tiefste Element nehmen: kein Kind enthält denselben Treffer
            for (var c = 0; c < el.children.length; c++) {
              var childHits = markerHits(el.children[c].textContent || '');
              for (var k = 0; k < childHits.length; k++) if (childHits[k].key === hit.key) return;
            }
          }
          seenKeys[hit.key] = true;
          results.push({ el: el, key: hit.key, term: hit.term, via: src.via,
            split: src.via !== 'aria-label' && el.childElementCount > 0 });
        });
      });
    });
    return results;
  }

  function buttonsIn(root) {
    var btns = root.querySelectorAll('button, [role="button"]');
    var arr = [];
    for (var i = 0; i < btns.length && arr.length < 40; i++) {
      var b = btns[i];
      if (isOurs(b)) continue;
      var label = safeText(b.getAttribute('aria-label')) || safeText(b.textContent);
      if (!label) {
        var svg = b.querySelector('svg[aria-label]');
        if (svg) label = safeText(svg.getAttribute('aria-label'));
      }
      if (!label) {
        var tt = b.querySelector('svg title');
        if (tt) label = safeText(tt.textContent);
      }
      arr.push(label || '?');
    }
    return countMap(arr);
  }

  function mediaStr(root) {
    return 'img ' + root.querySelectorAll('img').length +
      ', video ' + root.querySelectorAll('video').length +
      ', svg ' + root.querySelectorAll('svg').length;
  }

  function summary(el, indent) {
    var pad = indent || '    ';
    var lines = [];
    lines.push(pad + 'Lage: ' + rectStr(el) + ' | Kinder: ' + el.children.length + ' | Medien: ' + mediaStr(el));
    var lp = linkPatterns(el);
    if (Object.keys(lp).length) lines.push(pad + 'Links: ' + mapStr(lp, 14));
    var ui = uiTexts(el);
    if (Object.keys(ui.found).length || ui.unknown) {
      lines.push(pad + 'Texte: ' + mapStr(ui.found, 16) + (ui.unknown ? ' | ' + ui.unknown + ' unbekannte/geschwärzte' : ''));
    }
    var bt = buttonsIn(el);
    if (Object.keys(bt).length) lines.push(pad + 'Knöpfe: ' + mapStr(bt, 12));
    return lines;
  }

  function markerList(marks, limitPerKey, relTo) {
    var byKey = {};
    marks.forEach(function (m) { (byKey[m.key] = byKey[m.key] || []).push(m); });
    var lines = [];
    Object.keys(byKey).forEach(function (k) {
      var list = byKey[k];
      lines.push('  [' + k + '] ' + list.length + ' Fundstelle(n)');
      list.slice(0, limitPerKey).forEach(function (m) {
        lines.push('    „' + m.term + '“ via ' + m.via + (m.split ? ' (Text auf mehrere Elemente verteilt)' : '') +
          ' @ ' + pathOf(m.el, relTo || null));
      });
    });
    return lines;
  }

  // ------------------------------------------------------------------
  // Seite erfassen
  // ------------------------------------------------------------------
  function snapshot(task) {
    var t0 = Date.now();
    var L = [];
    var all = allElements(document.body);
    L.push('### ' + task.label + ' [' + task.id + ']');
    L.push('URL: ' + sanitizePath(location.pathname) + sanitizeSearch(location.search) +
      ' | Fenster ' + window.innerWidth + '×' + window.innerHeight +
      ' | gescrollt ' + Math.round(window.scrollY) + 'px von ' + Math.round(document.documentElement.scrollHeight) +
      ' | Elemente ' + all.length);

    // Fixierte Leisten, Scroll-Bereiche
    var fixed = [];
    var scrollers = [];
    all.forEach(function (el) {
      var cs;
      try { cs = window.getComputedStyle(el); } catch (e) { return; }
      if (cs.position === 'fixed' || cs.position === 'sticky') {
        var r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) fixed.push({ el: el, pos: cs.position });
      }
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 10 && el.clientHeight > 100) {
        scrollers.push(el);
      }
    });
    // nur äußerste fixierte Elemente
    fixed = fixed.filter(function (f) {
      return !fixed.some(function (o) { return o.el !== f.el && o.el.contains(f.el); });
    });

    L.push('');
    L.push('[Fixierte Leisten/Overlays] ' + fixed.length);
    fixed.slice(0, 12).forEach(function (f, i) {
      L.push('  F' + (i + 1) + ' (' + f.pos + ') ' + pathOf(f.el));
      summary(f.el).forEach(function (l) { L.push(l); });
      var r = f.el.getBoundingClientRect();
      // kleine Leisten (Menüs, Banner) Knopf für Knopf auflisten
      if (r.height < window.innerHeight * 0.5) controlLines(f.el, '    ', 16).forEach(function (l) { L.push(l); });
    });

    // Navigation
    var navs = Array.prototype.slice.call(document.querySelectorAll('nav, [role="navigation"], [role="tablist"], header'))
      .filter(function (n) { return !isOurs(n) && !n.closest('article'); });
    navs = navs.filter(function (n) { return !navs.some(function (o) { return o !== n && o.contains(n); }); });
    L.push('');
    L.push('[Navigation (nav/header/tablist)] ' + navs.length);
    navs.slice(0, 6).forEach(function (n, i) {
      L.push('  N' + (i + 1) + ' ' + pathOf(n));
      L.push('    Lage: ' + rectStr(n));
      controlLines(n, '    ', 20).forEach(function (l) { L.push(l); });
    });

    // Dialoge
    var dialogs = Array.prototype.slice.call(document.querySelectorAll('[role="dialog"], [aria-modal="true"], dialog'))
      .filter(function (d) { return !isOurs(d); });
    if (dialogs.length) {
      L.push('');
      L.push('[Dialoge/Overlays] ' + dialogs.length);
      dialogs.slice(0, 5).forEach(function (d, i) {
        L.push('  D' + (i + 1) + ' ' + pathOf(d));
        summary(d).forEach(function (l) { L.push(l); });
      });
    }

    // Feed (Beiträge als <article>)
    var articles = Array.prototype.slice.call(document.querySelectorAll('article')).filter(function (a) { return !isOurs(a); });
    var feed = null;
    if (articles.length >= 2) feed = lca(articles);
    else if (articles.length === 1) feed = articles[0].parentElement && articles[0].parentElement.parentElement;
    L.push('');
    L.push('[Feed] ' + articles.length + ' <article>-Elemente');
    if (feed) {
      L.push('  Container: ' + pathOf(feed));
      L.push('  Lage: ' + rectStr(feed) + ' | Kinder: ' + feed.children.length);
      var kids = Array.prototype.slice.call(feed.children);
      kids.slice(0, 45).forEach(function (child, i) {
        var art = child.tagName.toLowerCase() === 'article' ? child : child.querySelector('article');
        var depth = '';
        if (art && art !== child) {
          var d = 0; var c = art; while (c && c !== child) { d++; c = c.parentElement; }
          depth = ' (article ' + d + ' Ebene(n) tiefer)';
        }
        var marks = findMarkers(child);
        var mk = countMap(marks.map(function (m) { return m.key + ':' + m.term; }));
        var lp = linkPatterns(child);
        L.push('  #' + (i + 1) + ' ' + segOf(child) + (art ? ' [Beitrag]' + depth : ' [kein Beitrag]') +
          ' | h' + Math.round(child.getBoundingClientRect().height) +
          ' | Medien: ' + mediaStr(child));
        L.push('      Marker: ' + mapStr(mk, 8));
        L.push('      Links: ' + mapStr(lp, 8));
        var bt = buttonsIn(child);
        L.push('      Knöpfe: ' + mapStr(bt, 10));
      });
      if (kids.length > 45) L.push('  … ' + (kids.length - 45) + ' weitere Einträge');
      if (articles[0]) {
        L.push('  Aufbau des 1. Beitrags (Kopfzeile):');
        var head = articles[0].querySelector('header') || articles[0].firstElementChild;
        if (head) {
          L.push('    ' + pathOf(head, articles[0]));
          summary(head, '      ').forEach(function (l) { L.push(l); });
        }
      }
    }

    // Beitrags-Raster (viele Links auf /p/ oder /reel/)
    var postLinks = Array.prototype.slice.call(document.querySelectorAll('a[href]')).filter(function (a) {
      if (isOurs(a)) return false;
      var s = sanitizeHref(a.getAttribute('href'));
      return /^\/(:user\/)?(p|reel|reels|tv)\/:id/.test(s);
    });
    L.push('');
    L.push('[Beitrags-Links] ' + postLinks.length);
    if (postLinks.length >= 4) {
      var grid = lca(postLinks);
      if (grid) {
        L.push('  Gemeinsamer Container: ' + pathOf(grid));
        L.push('  Lage: ' + rectStr(grid) + ' | Kinder: ' + grid.children.length);
        var gk = Array.prototype.slice.call(grid.children).slice(0, 6);
        gk.forEach(function (c, i) {
          L.push('   Kind ' + (i + 1) + ': ' + segOf(c) + ' | ' + rectStr(c) + ' | Links: ' + mapStr(linkPatterns(c), 6));
        });
      }
    }

    // Profil-Links außerhalb von Navigation (z. B. Suchergebnisse, Vorschläge)
    var userLinks = Array.prototype.slice.call(document.querySelectorAll('a[href]')).filter(function (a) {
      if (isOurs(a) || a.closest('nav') || a.closest('article')) return false;
      if (fixed.some(function (f) { return f.el.contains(a); })) return false;
      return sanitizeHref(a.getAttribute('href')) === '/:user/';
    });
    L.push('');
    L.push('[Profil-Links außerhalb von Beiträgen/Navigation] ' + userLinks.length);
    if (userLinks.length >= 3) {
      var ul = lca(userLinks);
      if (ul) {
        L.push('  Gemeinsamer Container: ' + pathOf(ul));
        L.push('  Lage: ' + rectStr(ul) + ' | Kinder: ' + ul.children.length);
      }
    }

    // Eingabefelder
    var inputs = Array.prototype.slice.call(document.querySelectorAll('input, textarea, [contenteditable="true"]'))
      .filter(function (i) { return !isOurs(i); });
    L.push('');
    L.push('[Eingabefelder] ' + inputs.length);
    inputs.slice(0, 6).forEach(function (inp) {
      L.push('  - ' + pathOf(inp) + ' | aria „' + (safeText(inp.getAttribute('aria-label')) || (inp.getAttribute('aria-label') ? '…' : '–')) +
        '“ | placeholder „' + (safeText(inp.getAttribute('placeholder')) || (inp.getAttribute('placeholder') ? '…' : '–')) +
        '“ | ' + rectStr(inp) + ' | gefüllt: ' + (inp.value ? 'ja' : 'nein'));
    });

    // Scroll-Bereiche
    L.push('');
    L.push('[Eigene Scroll-Bereiche] ' + scrollers.length);
    scrollers.slice(0, 8).forEach(function (s) {
      L.push('  - ' + pathOf(s));
      L.push('    Lage: ' + rectStr(s) + ' | Inhalt ' + s.scrollHeight + 'px, gescrollt ' + Math.round(s.scrollTop) +
        'px | Kinder: ' + s.children.length + ' | Videos: ' + s.querySelectorAll('video').length +
        ' | Beitrags-Links: ' + s.querySelectorAll('a[href*="/p/"], a[href*="/reel"]').length);
    });

    // Videos
    var videos = Array.prototype.slice.call(document.querySelectorAll('video')).filter(function (v) { return !isOurs(v); });
    L.push('');
    L.push('[Videos] ' + videos.length);
    videos.slice(0, 8).forEach(function (v) {
      var r = v.getBoundingClientRect();
      var inView = r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
      var src = v.currentSrc || v.getAttribute('src') || '';
      L.push('  - ' + pathOf(v) + ' | ' + rectStr(v) + (inView ? ' | sichtbar' : ' | nicht sichtbar') +
        ' | ' + (v.paused ? 'pausiert' : 'läuft') + ' | Quelle: ' + (src ? src.split(':')[0] : 'keine'));
    });

    // Alle Marker auf der Seite
    var allMarks = findMarkers(document.body);
    L.push('');
    L.push('[Marker auf der ganzen Seite]');
    if (allMarks.length) markerList(allMarks, 4).forEach(function (l) { L.push(l); });
    else L.push('  keine');

    // Linkmuster gesamt
    L.push('');
    L.push('[Alle Linkmuster] ' + mapStr(linkPatterns(document.body), 25));
    L.push('(Erfasst in ' + (Date.now() - t0) + ' ms)');
    return L.join('\n');
  }

  // ------------------------------------------------------------------
  // Navigationsverlauf (Instagram wechselt Seiten ohne Neuladen)
  // ------------------------------------------------------------------
  function timeStr(d) {
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  var lastHref = null;
  function logNav(note) {
    var nav = storageGet(KEY_NAV, []);
    var entry = timeStr(new Date()) + ' ' + sanitizePath(location.pathname) + sanitizeSearch(location.search) + (note ? ' ' + note : '');
    nav.push(entry);
    if (nav.length > MAX_NAV) nav = nav.slice(nav.length - MAX_NAV);
    storageSet(KEY_NAV, nav);
  }
  function watchNav() {
    lastHref = location.href;
    logNav('(Seite geladen)');
    setInterval(function () {
      if (location.href !== lastHref) {
        lastHref = location.href;
        logNav('');
      }
    }, 400);
  }

  // ------------------------------------------------------------------
  // Bericht
  // ------------------------------------------------------------------
  function buildReport() {
    var snaps = storageGet(KEY_SNAPS, {});
    var nav = storageGet(KEY_NAV, []);
    var ua = navigator.userAgent;
    var ios = (ua.match(/OS (\d+[_\d]*) like Mac OS X/) || [])[1];
    var saf = (ua.match(/Version\/([\d.]+)/) || [])[1];
    var dark = false;
    try { dark = window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { /* egal */ }
    var done = TASKS.filter(function (t) { return snaps[t.id]; });
    var missing = TASKS.filter(function (t) { return t.required && !snaps[t.id]; });
    var L = [];
    L.push('=== INSTA-DIAGNOSE v' + VERSION + ' ===');
    L.push('Datum: ' + new Date().toISOString().slice(0, 10) +
      ' | iOS ' + (ios ? ios.replace(/_/g, '.') : '?') + ' | Safari ' + (saf || '?') +
      ' | Sprache: ' + (document.documentElement.getAttribute('lang') || '?') +
      ' | Dunkelmodus: ' + (dark ? 'ja' : 'nein'));
    L.push('Erfasst: ' + done.length + ' Seite(n)' + (missing.length ? ' | fehlt: ' + missing.map(function (t) { return t.label; }).join(', ') : ''));
    L.push('');
    L.push('--- Navigationsverlauf (anonymisiert) ---');
    nav.forEach(function (n) { L.push(n); });
    TASKS.forEach(function (t) {
      if (!snaps[t.id]) return;
      L.push('');
      L.push('--- ' + t.label + ' (erfasst ' + snaps[t.id].time + ') ---');
      L.push(snaps[t.id].text);
    });
    L.push('');
    L.push('=== ENDE ===');
    return L.join('\n');
  }

  // ------------------------------------------------------------------
  // Oberfläche (im Shadow DOM, damit Instagram-Styles nichts verändern)
  // ------------------------------------------------------------------
  var ui = {};
  function prefersDark() {
    try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; }
  }
  function colors() {
    return prefersDark()
      ? { bg: '#1c1c1e', fg: '#f2f2f7', sub: '#aeaeb2', line: '#3a3a3c', accent: '#0a84ff', ok: '#30d158', btn: '#2c2c2e' }
      : { bg: '#ffffff', fg: '#1c1c1e', sub: '#6c6c70', line: '#d1d1d6', accent: '#007aff', ok: '#248a3d', btn: '#f2f2f7' };
  }
  function el(tag, style, text) {
    var e = document.createElement(tag);
    if (style) Object.keys(style).forEach(function (k) { e.style[k] = style[k]; });
    if (text != null) e.textContent = text;
    return e;
  }
  function baseText(C) {
    return { fontFamily: '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif',
      fontSize: '15px', lineHeight: '1.4', color: C.fg, textAlign: 'left', boxSizing: 'border-box',
      margin: '0', padding: '0', letterSpacing: 'normal', textTransform: 'none' };
  }
  function button(label, primary, onClick) {
    var C = colors();
    var b = el('button', Object.assign(baseText(C), {
      background: primary ? C.accent : C.btn, color: primary ? '#ffffff' : C.fg,
      border: '0', borderRadius: '10px', padding: '10px 14px', fontWeight: '600',
      cursor: 'pointer', minHeight: '44px', margin: '4px 6px 4px 0', appearance: 'none',
      WebkitAppearance: 'none'
    }), label);
    b.type = 'button';
    b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); onClick(ev); });
    return b;
  }

  function toast(msg, ms) {
    var C = colors();
    if (ui.toast) ui.toast.remove();
    var t = el('div', Object.assign(baseText(C), {
      position: 'fixed', left: '16px', right: '16px', top: '12px', zIndex: '2147483647',
      background: C.fg, color: C.bg, borderRadius: '12px', padding: '12px 14px',
      boxShadow: '0 6px 24px rgba(0,0,0,.25)', textAlign: 'center', fontWeight: '600'
    }), msg);
    ui.shadow.appendChild(t);
    ui.toast = t;
    setTimeout(function () { if (ui.toast === t) { t.remove(); ui.toast = null; } }, ms || 2500);
  }

  function closePanel() {
    if (ui.panel) { ui.panel.remove(); ui.panel = null; }
  }

  function capture(task) {
    var delay = task.delay || 0;
    closePanel();
    function go() {
      var text;
      try {
        text = snapshot(task);
      } catch (e) {
        text = '### ' + task.label + ' [' + task.id + ']\nFEHLER beim Erfassen: ' + (e && e.message ? e.message : String(e));
      }
      var snaps = storageGet(KEY_SNAPS, {});
      snaps[task.id] = { time: timeStr(new Date()), text: text };
      storageSet(KEY_SNAPS, snaps);
      logNav('(erfasst: ' + task.id + ')');
      toast('Erfasst ✓ ' + task.label);
    }
    if (!delay) { setTimeout(go, 300); return; }
    var left = delay;
    toast('Erfassung in ' + left + ' s – jetzt auf die Story drücken und halten', 1100);
    var iv = setInterval(function () {
      left--;
      if (left <= 0) { clearInterval(iv); go(); }
      else toast('Erfassung in ' + left + ' s …', 1100);
    }, 1000);
  }

  function openPanel(view) {
    closePanel();
    var C = colors();
    var panel = el('div', Object.assign(baseText(C), {
      position: 'fixed', left: '8px', right: '8px', top: '8%', bottom: '8%', zIndex: '2147483646',
      background: C.bg, border: '1px solid ' + C.line, borderRadius: '16px',
      boxShadow: '0 12px 40px rgba(0,0,0,.35)', display: 'flex', flexDirection: 'column', overflow: 'hidden'
    }));
    var head = el('div', Object.assign(baseText(C), { padding: '14px 16px 10px', borderBottom: '1px solid ' + C.line }));
    head.appendChild(el('div', Object.assign(baseText(C), { fontSize: '17px', fontWeight: '700' }), 'Insta-Diagnose ' + VERSION));
    head.appendChild(el('div', Object.assign(baseText(C), { fontSize: '13px', color: C.sub }),
      'Verändert nichts an Instagram und sendet nichts. Namen, Texte und Bilder werden nicht erfasst.'));
    panel.appendChild(head);
    var body = el('div', Object.assign(baseText(C), { padding: '8px 16px', overflowY: 'auto', flex: '1', WebkitOverflowScrolling: 'touch' }));
    panel.appendChild(body);
    var foot = el('div', Object.assign(baseText(C), { padding: '8px 12px', borderTop: '1px solid ' + C.line, display: 'flex', flexWrap: 'wrap' }));
    panel.appendChild(foot);

    if (view === 'report') {
      var report = buildReport();
      body.appendChild(el('div', Object.assign(baseText(C), { fontSize: '13px', color: C.sub, margin: '4px 0 8px' }),
        'Das ist dein Bericht. Du kannst ihn durchlesen und auch Zeilen löschen. Dann „Kopieren“ tippen und im Claude-Chat einfügen.'));
      var ta = el('textarea', Object.assign(baseText(C), {
        width: '100%', height: '60vh', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: '11px',
        lineHeight: '1.35', background: C.btn, color: C.fg, border: '1px solid ' + C.line,
        borderRadius: '8px', padding: '8px', whiteSpace: 'pre', overflow: 'auto'
      }));
      ta.value = report;
      ta.setAttribute('autocapitalize', 'off');
      ta.setAttribute('autocorrect', 'off');
      ta.setAttribute('spellcheck', 'false');
      body.appendChild(ta);
      var status = el('div', Object.assign(baseText(C), { fontSize: '13px', color: C.sub, marginTop: '6px' }),
        'Länge: ' + report.length + ' Zeichen');
      body.appendChild(status);
      foot.appendChild(button('Kopieren', true, function () {
        copyText(ta.value, ta).then(function (ok) {
          status.style.color = ok ? C.ok : C.fg;
          status.textContent = ok
            ? 'Kopiert ✓ – jetzt in die Claude-App wechseln und den Text in den Chat einfügen.'
            : 'Kopieren hat nicht geklappt. Tippe lange ins Textfeld → „Alles auswählen“ → „Kopieren“.';
        });
      }));
      foot.appendChild(button('Zurück', false, function () { openPanel('tasks'); }));
      foot.appendChild(button('Schließen', false, closePanel));
    } else {
      var snaps = storageGet(KEY_SNAPS, {});
      body.appendChild(el('div', Object.assign(baseText(C), { fontSize: '13px', color: C.sub, margin: '4px 0 6px' }),
        'So geht’s: „Schließen“ tippen → zur beschriebenen Seite gehen → 🔍 tippen → bei der Aufgabe „Erfassen“ tippen.'));
      TASKS.forEach(function (t) {
        var row = el('div', Object.assign(baseText(C), { padding: '10px 0', borderBottom: '1px solid ' + C.line }));
        var done = !!snaps[t.id];
        row.appendChild(el('div', Object.assign(baseText(C), { fontWeight: '700', color: done ? C.ok : C.fg }),
          (done ? '✓ ' : '○ ') + t.label + (done ? ' (erfasst ' + snaps[t.id].time + ')' : '')));
        row.appendChild(el('div', Object.assign(baseText(C), { fontSize: '13px', color: C.sub, margin: '2px 0 4px' }), t.hint));
        row.appendChild(button(done ? 'Erneut erfassen' : 'Erfassen', !done, function () { capture(t); }));
        body.appendChild(row);
      });
      foot.appendChild(button('Bericht anzeigen', true, function () { openPanel('report'); }));
      foot.appendChild(button('Alles löschen', false, function () {
        if (window.confirm('Alle erfassten Seiten und den Verlauf löschen?')) {
          storageRemove(KEY_SNAPS);
          storageRemove(KEY_NAV);
          logNav('(gelöscht)');
          openPanel('tasks');
        }
      }));
      foot.appendChild(button('Schließen', false, closePanel));
    }
    ui.shadow.appendChild(panel);
    ui.panel = panel;
  }

  function copyText(text, textarea) {
    function fallback() {
      try {
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, text.length);
        return document.execCommand('copy');
      } catch (e) { return false; }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
      }
    } catch (e) { /* weiter mit Ausweichlösung */ }
    return Promise.resolve(fallback());
  }

  function mountUI() {
    if (!document.body) return;
    if (host && document.documentElement.contains(host)) return;
    host = document.createElement('div');
    host.id = 'igdiag-host';
    host.style.all = 'initial';
    var shadow = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    ui.shadow = shadow;
    var C = colors();
    var fab = el('button', Object.assign(baseText(C), {
      position: 'fixed', right: '6px', top: '42%', width: '46px', height: '46px', zIndex: '2147483645',
      borderRadius: '23px', border: '2px solid #ffffff', background: 'rgba(0,122,255,.92)', color: '#ffffff',
      fontSize: '22px', lineHeight: '42px', textAlign: 'center', padding: '0', cursor: 'pointer',
      boxShadow: '0 4px 14px rgba(0,0,0,.3)', appearance: 'none', WebkitAppearance: 'none'
    }), '🔍');
    fab.type = 'button';
    fab.setAttribute('aria-label', 'Insta-Diagnose öffnen');
    fab.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (ui.panel) closePanel(); else openPanel('tasks');
    });
    shadow.appendChild(fab);
    document.body.appendChild(host);
  }

  watchNav();
  mountUI();
  // Falls Instagram den Body neu aufbaut: Knopf wieder einhängen
  setInterval(mountUI, 2000);

  // Für automatische Tests
  window.__igDiag = { sanitizePath: sanitizePath, sanitizeHref: sanitizeHref, safeText: safeText,
    markerHits: markerHits, snapshot: snapshot, buildReport: buildReport, TASKS: TASKS };
})();
