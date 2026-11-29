// Automatischer Test für insta-nur-gefolgt.user.js gegen nachgebaute Instagram-Seiten.
// Aufruf: node test/filter.test.js   (benötigt Playwright mit Chromium)
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');
const { pageFor, FEED_LOOP } = require('./filter-mocks');

const BASE = 'https://www.instagram.com';
const SCRIPT = fs.readFileSync(path.join(__dirname, '..', 'insta-nur-gefolgt.user.js'), 'utf8');
let passed = 0;
function ok(cond, msg) { assert.ok(cond, msg); passed++; console.log('  ✓ ' + msg); }

async function newContext(browser, html) {
  const context = await browser.newContext({ viewport: { width: 390, height: 739 }, locale: 'de-DE' });
  const requests = [];
  context.on('request', (r) => requests.push({ url: r.url(), type: r.resourceType() }));
  await context.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.host !== 'www.instagram.com') return route.abort();
    route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html ? html(u) : pageFor(u.pathname) });
  });
  await context.addInitScript({ content: SCRIPT }); // wie @run-at document-start
  return { context, requests };
}

async function go(page, p) {
  try { await page.goto(BASE + p, { waitUntil: 'load' }); }
  catch (e) { if (!/interrupted|aborted|ERR_ABORTED/i.test(e.message)) throw e; }
  await page.waitForLoadState('load');
  await page.waitForTimeout(400);
}
const display = (page, sel) => page.$eval(sel, (e) => getComputedStyle(e).display);
const toastText = (page) => page.evaluate(() => {
  const h = document.getElementById('ing-host');
  return h && h.shadowRoot ? h.shadowRoot.textContent : '';
});
const path_ = (page) => { const u = new URL(page.url()); return u.pathname + u.search; };

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const { context, requests } = await newContext(browser);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  let navs = 0;
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) navs++; });

  console.log('Umleitung');
  await go(page, '/');
  await page.waitForURL(BASE + '/?variant=following');
  ok(path_(page) === '/?variant=following', '„/“ landet im „Gefolgt“-Feed');
  await go(page, '/?variant=home');
  await page.waitForURL(BASE + '/?variant=following');
  ok(path_(page) === '/?variant=following', '„/?variant=home“ landet im „Gefolgt“-Feed');
  await go(page, '/reels/');
  await page.waitForURL(BASE + '/?variant=following');
  ok(true, '„/reels/“ (Reels-Feed) wird umgeleitet');
  await go(page, '/explore/tags/urlaub/');
  await page.waitForURL(BASE + '/?variant=following');
  ok(true, 'Hashtag-Seite wird umgeleitet');
  await go(page, '/explore/search/keyword/?q=hund');
  await page.waitForURL(BASE + '/?variant=following');
  ok(true, 'Stichwort-Ergebnisseite wird umgeleitet');

  console.log('Feed');
  ok(await display(page, '#ad') === 'none', 'Werbung mit „Anzeige“ und Werbelink ausgeblendet');
  ok(await display(page, '#ad2') === 'none', 'Werbung mit zerstückeltem „Gesponsert“ ausgeblendet');
  ok(await display(page, '#sug') === 'none', 'Beitrag „Vorgeschlagen für dich“ ausgeblendet');
  ok(await display(page, '#carousel') === 'none', 'Block „Vorschläge für dich“ ausgeblendet');
  ok(await display(page, '#a1') !== 'none', 'Normaler Beitrag sichtbar (auch mit „Vorgeschlagen“/„Anzeige“ in der Bildunterschrift)');
  ok(await display(page, '#a2') !== 'none', 'Normaler Beitrag mit Video sichtbar (auch mit „In der App öffnen“-Link)');
  ok(await display(page, '#appbanner') === 'none', 'Leiste „App verwenden“ ausgeblendet');
  ok(await display(page, '#inlinebanner') === 'none', 'Banner „Instagram-App öffnen“ im Seiteninhalt ausgeblendet');
  ok(await page.$eval('#hdrapp', (e) => e.getClientRects().length === 0) && await display(page, '#topbar') !== 'none' &&
    await page.$eval('#back', (e) => e.getClientRects().length > 0),
    'Knopf „App öffnen“ in der Kopfzeile ausgeblendet, Kopfzeile bleibt');
  ok(await page.$$eval('meta[name="apple-itunes-app"]', (m) => m.length) === 0, 'Meta-Tag für Safaris App-Banner entfernt');
  const tabs = await page.$$eval('.row > div', (ds) => ds.map((d) => getComputedStyle(d).display));
  ok(tabs[2] === 'none' && tabs.filter((d) => d === 'none').length === 1, 'Nur der Reels-Tab ist in der unteren Leiste ausgeblendet');

  console.log('Klicks');
  await page.evaluate(() => window.scrollTo(0, 300));
  let before = navs;
  await page.click('.row a[href="/"]');
  await page.waitForTimeout(300);
  ok(navs === before && path_(page) === '/?variant=following', 'Tipp auf „Startseite“ bleibt im „Gefolgt“-Feed');
  ok(await page.evaluate(() => window.scrollY) === 0, '… und scrollt nach oben');
  before = navs;
  await page.click('#back');
  await page.waitForTimeout(300);
  ok(navs === before && path_(page) === '/?variant=following', 'Tipp auf „Zurück“ (Für dich) bleibt im „Gefolgt“-Feed');
  before = navs;
  await page.evaluate(() => document.querySelector('a[href="/reels/"]').click());
  await page.waitForTimeout(300);
  ok(navs === before && (await toastText(page)).includes('Gesperrt: Reels-Feed'), 'Reels-Link gesperrt, Hinweis erscheint');
  before = navs;
  await page.click('#taglink');
  await page.waitForTimeout(300);
  ok(navs === before && (await toastText(page)).includes('Gesperrt: Entdecken-Inhalte'), 'Hashtag-Link gesperrt');

  console.log('Entdecken');
  await go(page, '/explore/');
  ok(await display(page, '#grid') === 'none', 'Raster ausgeblendet');
  ok(await display(page, '#searchnav') !== 'none', 'Suchfeld sichtbar');
  await page.evaluate(() => history.pushState({}, '', '/explore/search/'));
  await page.waitForTimeout(500);
  ok(await display(page, '#grid') !== 'none', 'Auf /explore/search/ wird nichts versteckt (Suchergebnisse)');

  console.log('Reels');
  await go(page, '/reels/ABC123/');
  ok(await display(page, '#r1') !== 'none', 'Geöffnetes Reel sichtbar');
  const hiddenReels = await page.$$eval('#r2, #r3, #r4', (es) => es.every((e) => getComputedStyle(e).display === 'none'));
  ok(hiddenReels, 'Weitere Reels ausgeblendet');
  ok(await page.$eval('#swiper', (e) => getComputedStyle(e).overflowY) === 'hidden', 'Wischen gesperrt');

  console.log('Nachrichten');
  await go(page, '/direct/t/1234567/');
  ok(await display(page, '#shared') !== 'none', 'Geschicktes Reel sichtbar');
  ok(await display(page, '#more') === 'none', 'Fremde Reels dahinter ausgeblendet');
  ok(await page.$eval('#chat', (e) => getComputedStyle(e).overflowY) === 'auto' &&
    (await page.$$('#chat [data-ing-hidden]')).length === 0, 'Chat selbst bleibt unverändert (auch Nachricht „App öffnen?“)');

  console.log('Stories');
  await go(page, '/stories/werbefirma/3311/');
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => window.nextClicks) === 1, 'Werbe-Story wird genau einmal übersprungen');

  console.log('Testmodus / Aus');
  await go(page, '/?variant=following&purify=test');
  ok(await page.$eval('#ad', (e) => e.getAttribute('data-ing-hidden') === 'werbung' && getComputedStyle(e).display !== 'none'),
    'Testmodus markiert statt zu verstecken');
  await go(page, '/?variant=following&purify=on');
  ok(await display(page, '#ad') === 'none', '?purify=on schaltet wieder normal');
  await go(page, '/?purify=off');
  ok(path_(page) === '/?purify=off' && await display(page, '#ad') !== 'none', '?purify=off: keine Umleitung, nichts versteckt');
  await go(page, '/?purify=on');
  await page.waitForURL(BASE + '/?variant=following');
  ok(true, 'Nach ?purify=on wieder Umleitung');

  const foreign = requests.filter((r) => r.type !== 'document' || !r.url.startsWith(BASE));
  ok(foreign.length === 0, 'Skript stellt keine eigenen Netzwerk-Anfragen');
  ok(errors.length === 0, 'Keine JavaScript-Fehler' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await context.close();

  console.log('Schleifenschutz');
  const loop = await newContext(browser, () => FEED_LOOP);
  const lp = await loop.context.newPage();
  let loopNavs = 0;
  lp.on('framenavigated', (f) => { if (f === lp.mainFrame()) loopNavs++; });
  try { await lp.goto(BASE + '/', { waitUntil: 'load' }); } catch (e) { /* Umleitungen unterbrechen goto */ }
  await lp.waitForTimeout(4000);
  const loopToast = await toastText(lp);
  ok(loopNavs < 15, 'Keine Endlosschleife (' + loopNavs + ' Seitenwechsel)');
  ok(loopToast.includes('klappt gerade nicht'), 'Hinweis bei nicht funktionierender Umleitung');
  await loop.context.close();

  await browser.close();
  console.log('\nAlle ' + passed + ' Prüfungen bestanden.');
})().catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
