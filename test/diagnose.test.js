// Automatischer Test für insta-diagnose.user.js gegen nachgebaute Instagram-Seiten.
// Aufruf: node test/diagnose.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const SCRIPT = fs.readFileSync(path.join(ROOT, 'insta-diagnose.user.js'), 'utf8');
const FEED = fs.readFileSync(path.join(__dirname, 'mock-feed.html'), 'utf8');
const EXPLORE = fs.readFileSync(path.join(__dirname, 'mock-explore.html'), 'utf8');

// Diese erfundenen privaten Angaben dürfen NIE im Bericht auftauchen
const PRIVATE = ['maxmuster', 'Max Muster', 'annaberlin', 'werbefirma', 'fremd1', 'fremd4',
  'fremdkonto', 'Geheimer', 'Gertrud', 'Oma', 'Hallo Jan', '01701234567', 'Lisa', 'Sommer',
  'C9abcDEF123', 'DA1bcXyz987', 'DB2xyZ456ab', 'AAAaaa11111', '3311223344', 'shop.example',
  'AT0abc', 'abc-123', 'Mai', 'Juni'];

async function clickTask(page, labelStart) {
  const ok = await page.evaluate((label) => {
    const root = document.getElementById('igdiag-host').shadowRoot;
    const rows = Array.from(root.querySelectorAll('div')).filter((d) => {
      const first = d.firstElementChild;
      return first && /^(○|✓) /.test(first.textContent) && first.textContent.slice(2).startsWith(label);
    });
    if (!rows.length) return false;
    rows[0].querySelector('button').click();
    return true;
  }, labelStart);
  assert.ok(ok, 'Aufgabe nicht gefunden: ' + labelStart);
}

async function openFab(page) {
  await page.locator('#igdiag-host button[aria-label="Insta-Diagnose öffnen"]').click();
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, locale: 'de-DE' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://www.instagram.com' });
  await context.route('https://www.instagram.com/**', (route) => {
    const u = new URL(route.request().url());
    const body = u.pathname.startsWith('/explore') ? EXPLORE : FEED;
    route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body });
  });
  await context.route('https://scontent.cdninstagram.com/**', (route) => route.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // --- Einheitentests der Anonymisierung ---
  await page.goto('https://www.instagram.com/?variant=following');
  await page.addScriptTag({ content: SCRIPT });
  const unit = await page.evaluate(() => {
    const d = window.__igDiag;
    return {
      p1: d.sanitizePath('/maxmuster/'),
      p2: d.sanitizePath('/reels/C9abcDEF123/'),
      p3: d.sanitizePath('/maxmuster/reel/C9abcDEF123/'),
      p4: d.sanitizePath('/stories/maxmuster/3311223344/'),
      p5: d.sanitizePath('/direct/t/1234567890/'),
      p6: d.sanitizePath('/explore/tags/urlaub/'),
      p7: d.sanitizePath('/explore/search/keyword/'),
      h1: d.sanitizeHref('https://l.instagram.com/?u=https%3A%2F%2Fshop.example'),
      h2: d.sanitizeHref('https://shop.example/x'),
      h3: d.sanitizeHref('/explore/search/keyword/?q=hund'),
      h4: d.sanitizeHref('/?variant=following'),
      t1: d.safeText('Profilbild von maxmuster'),
      t2: d.safeText('maxmuster'),
      t3: d.safeText('  Gesponsert '),
      t4: d.safeText('Weil du annaberlin folgst'),
      m1: d.markerHits('Ges​ponsert').map((h) => h.key),
      m2: d.markerHits('Alle anzeigen').map((h) => h.key),
      m3: d.markerHits('Folgen').map((h) => h.key)
    };
  });
  assert.strictEqual(unit.p1, '/:user/');
  assert.strictEqual(unit.p2, '/reels/:id/');
  assert.strictEqual(unit.p3, '/:user/reel/:id/');
  assert.strictEqual(unit.p4, '/stories/:user/:id/');
  assert.strictEqual(unit.p5, '/direct/t/:id/');
  assert.strictEqual(unit.p6, '/explore/tags/:tag/');
  assert.strictEqual(unit.p7, '/explore/search/:x/');
  assert.strictEqual(unit.h1, 'extern(l.instagram.com)');
  assert.strictEqual(unit.h2, 'extern(andere)');
  assert.strictEqual(unit.h3, '/explore/search/:x/?q=…');
  assert.strictEqual(unit.h4, '/?variant=following');
  assert.strictEqual(unit.t1, 'Profilbild von…');
  assert.strictEqual(unit.t2, '');
  assert.strictEqual(unit.t3, 'Gesponsert');
  assert.strictEqual(unit.t4, 'Weil du…');
  assert.deepStrictEqual(unit.m1, ['werbung']);
  assert.deepStrictEqual(unit.m2, [], '„Alle anzeigen“ darf nicht als Werbung („Anzeige“) zählen');
  assert.deepStrictEqual(unit.m3, ['folgen-knopf']);
  console.log('✓ Anonymisierung (Einheitentests)');

  // --- Ablauf wie auf dem iPhone ---
  await openFab(page);
  await clickTask(page, '1. „Gefolgt“-Feed');
  await page.waitForTimeout(700);
  // Seitenwechsel ohne Neuladen (wie Instagram) – muss anonymisiert im Verlauf landen
  await page.evaluate(() => history.pushState({}, '', '/maxmuster/'));
  await page.waitForTimeout(600);
  await page.evaluate(() => history.pushState({}, '', '/stories/annaberlin/3311223355/'));
  await page.waitForTimeout(600);

  await page.goto('https://www.instagram.com/explore/');
  await page.addScriptTag({ content: SCRIPT });
  await openFab(page);
  await clickTask(page, '3. Suche mit Raster');
  await page.waitForTimeout(700);

  await openFab(page);
  await page.locator('#igdiag-host button', { hasText: 'Bericht anzeigen' }).click();
  const report = await page.locator('#igdiag-host textarea').inputValue();
  fs.writeFileSync(path.join(__dirname, 'beispiel-bericht.txt'), report);

  // Kopieren
  await page.locator('#igdiag-host button', { hasText: 'Kopieren' }).click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  assert.strictEqual(clip, report, 'Zwischenablage stimmt nicht mit dem Bericht überein');
  const statusText = await page.evaluate(() => document.getElementById('igdiag-host').shadowRoot.textContent);
  assert.ok(statusText.includes('Kopiert ✓'), 'Kopier-Bestätigung fehlt');
  console.log('✓ Bericht kopiert (' + report.length + ' Zeichen)');

  // --- Inhalt des Berichts ---
  const must = [
    ['Verlauf: Gefolgt-Feed', '/?variant=following'],
    ['Verlauf: Profil anonymisiert', '/:user/'],
    ['Verlauf: Story anonymisiert', '/stories/:user/:id/'],
    ['Navigation: Reels-Link', 'Link /reels/ | „Reels“'],
    ['Navigation: Suche-Link', 'Link /explore/ | „Suchen und entdecken“'],
    ['Navigation: Logo-Knopf', '„Instagram“'],
    ['Feed gefunden', '[Feed] 4 <article>-Elemente'],
    ['Werbung erkannt (zerstückelter Text)', '„gesponsert“ via sichtbarer-text (Text auf mehrere Elemente verteilt)'],
    ['Werbelink erkannt', 'extern(l.instagram.com)'],
    ['Vorschlag erkannt', '[vorschlag]'],
    ['Folgen-Knopf erkannt', 'folgen-knopf:folgen'],
    ['Feed-Ende erkannt', '[ende-feed]'],
    ['Vorschlags-Block ohne Beitrag', '[kein Beitrag]'],
    ['Reel im Feed', '/:user/reel/:id/'],
    ['Raster gefunden', '[Beitrags-Links] 15'],
    ['Raster-Kinder mit eigenem Link', 'Kind 2: a(/reel/:id/):2'],
    ['Profil-Tab unten', 'Link /:user/ | „Profilbild von…“'],
    ['Suchfeld', 'aria „Suchen“ | placeholder „Suchen“'],
    ['Scroll-Bereich', '[Eigene Scroll-Bereiche] 1'],
    ['Fehlende Aufgaben gelistet', 'fehlt: 2. Normale Startseite']
  ];
  must.forEach(([name, needle]) => {
    assert.ok(report.includes(needle), 'Fehlt im Bericht – ' + name + ': ' + needle);
  });
  console.log('✓ Bericht enthält alle erwarteten Strukturangaben (' + must.length + ' Prüfungen)');

  PRIVATE.forEach((p) => {
    assert.ok(!report.includes(p), 'PRIVATE ANGABE IM BERICHT: ' + p);
  });
  console.log('✓ Keine privaten Angaben im Bericht (' + PRIVATE.length + ' Prüfungen)');

  // --- Alles löschen ---
  await page.locator('#igdiag-host button', { hasText: 'Zurück' }).click();
  page.once('dialog', (d) => d.accept());
  await page.locator('#igdiag-host button', { hasText: 'Alles löschen' }).click();
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => window.__igDiag.buildReport());
  assert.ok(after.includes('Erfasst: 0 Seite(n)'), 'Löschen hat nicht funktioniert');
  console.log('✓ Alles löschen');

  // Screenshot des Panels zur Sichtprüfung
  await page.screenshot({ path: path.join(__dirname, 'panel.png') });

  assert.deepStrictEqual(errors, [], 'JavaScript-Fehler: ' + errors.join(' | '));
  console.log('✓ Keine JavaScript-Fehler');
  await browser.close();
  console.log('\nAlle Tests bestanden.');
})().catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
