// Nachgebaute Instagram-Seiten für die Tests des Filter-Skripts.
// Aufbau orientiert sich am Diagnose-Bericht vom 28.11.2026 (iPhone, Safari, deutsche Oberfläche).
'use strict';

const STYLE = `
  body { margin: 0; font-family: sans-serif; }
  svg { width: 24px; height: 24px; }
  .bottombar { position: fixed; bottom: 0; left: 0; right: 0; height: 50px; background: #fff; z-index: 5; }
  .row { display: flex; justify-content: space-around; }
  .row > div { width: 48px; height: 48px; }
  .topbar { position: fixed; top: 0; left: 0; right: 0; height: 44px; background: #fff; z-index: 5; }
  main { padding-top: 50px; padding-bottom: 60px; }
  article { min-height: 200px; border-bottom: 1px solid #ddd; }
  article video { width: 390px; height: 300px; display: block; }
  .banner { position: fixed; left: 0; right: 0; bottom: 50px; height: 35px; background: #eee; }
`;

const BOTTOM_BAR = `
  <div class="bottombar"><div class="row">
    <div><a href="/"><svg aria-label="Startseite"></svg></a></div>
    <div><a href="/explore/"><svg aria-label="Entdecken"></svg></a></div>
    <div><a href="/reels/"><svg aria-label="Reels"></svg></a></div>
    <div><a href="/direct/inbox/"><svg aria-label="Nachrichten"></svg></a></div>
    <div><a href="/maxmuster/"><img alt=""></a></div>
  </div></div>`;

function page(body, extraHead) {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Instagram</title>
<style>${STYLE}</style>${extraHead || ''}</head><body><div id="mount_0_0_x"><div><div>${body}</div></div></div></body></html>`;
}

function article(id, headInner, mediaInner, footInner) {
  return `<article id="${id}"><div>
    <div class="head">${headInner}</div>
    <div class="media">${mediaInner || '<div style="height:200px"></div>'}</div>
    <div class="foot">${footInner || ''}</div>
  </div></article>`;
}

const FEED = page(`
  ${BOTTOM_BAR}
  <section>
    <nav><div><header class="topbar" id="topbar">
      <a id="back" href="/?variant=home">Zurück</a>
      <div><div role="button" id="hdrapp"><span>App öffnen</span></div></div>
      <a href="#"><svg aria-label="Startseite"></svg></a>
      <a href="/notifications/"><svg aria-label="Benachrichtigungen"></svg></a>
    </header></div></nav>
    <main role="main">
    <div id="inlinebanner"><div style="display:flex;height:44px">
      <div><span>Instagram</span></div>
      <div role="link" tabindex="0"><span>Instagram-App öffnen</span></div>
    </div></div>
    <div><div><div class="feed">
      ${article('a1',
        '<a href="/maxmuster/">maxmuster</a><span>2 Std.</span>',
        '<div style="height:200px"></div>',
        '<span>Vorgeschlagen</span><span>Anzeige</span><a id="taglink" href="/explore/tags/urlaub/">#urlaub</a>')}
      ${article('ad',
        '<a href="/werbefirma/?enable_persistent_cta=true&entry_point=x&a_mpk=y">werbefirma</a><span><div><div><div><span>Anzeige</span></div></div></div></span>',
        '<video muted></video>',
        '<a href="https://www.facebook.com/ads/x">Mehr dazu</a>')}
      ${article('ad2',
        '<a href="/werbefirma2/">werbefirma2</a><span><span>Ges</span><span style="display:none">qx</span><span>ponsert</span></span>')}
      <div id="carousel"><div><div><span>Vorschläge für dich</span><a href="/explore/people/">Alle ansehen</a></div></div>
        <div><ul>
          <li><a href="/fremd1/">fremd1</a><div role="button">Folgen</div></li>
          <li><a href="/fremd2/">fremd2</a><div role="button">Folgen</div></li>
          <li><a href="/fremd3/">fremd3</a><div role="button">Folgen</div></li>
        </ul></div>
      </div>
      ${article('sug',
        '<a href="/fremd4/">fremd4</a><div><div><span>Vorgeschlagen für dich</span></div></div>',
        '<div style="height:200px"></div>')}
      ${article('a2',
        '<a href="/annaberlin/">annaberlin</a><span>Berlin</span>',
        '<video muted></video>',
        '<span>Unser Sommer</span><a href="/p/XYZ/">In der App öffnen</a>')}
    </div></div></div></main>
    <div><div data-visualcompletion="ignore" id="appbanner"><div class="banner"><div>
      <div><button>Schließen</button></div><div><button>App verwenden</button></div>
    </div></div></div></div>
  </section>`, '<meta name="apple-itunes-app" content="app-id=389801252">');

// Wie FEED, aber Instagram „verliert“ ?variant=following (für den Schleifenschutz-Test)
const FEED_LOOP = FEED.replace('</head>',
  '<script>if (location.search.indexOf("variant=following") !== -1) history.replaceState(null, "", "/");</script></head>');

const EXPLORE = page(`
  ${BOTTOM_BAR}
  <section><main role="main">
    <nav id="searchnav"><div><div style="position:fixed;top:0;left:0;right:0;height:68px;background:#fff">
      <label><input type="search" placeholder="Suchen"></label>
    </div></div></nav>
    <div id="grid" style="padding-top:70px"><div><div><div>
      <div><a href="/p/AAA111/">a</a><a href="/p/BBB222/">b</a><a href="/p/CCC333/">c</a></div>
      <div><a href="/p/DDD444/">d</a><a href="/p/EEE555/">e</a><a href="/p/FFF666/">f</a></div>
    </div></div></div></div>
  </main></section>
  <div data-visualcompletion="ignore"><div class="banner"><div>
    <div><button>Schließen</button></div><div><button>App verwenden</button></div>
  </div></div></div>`);

const REELS = page(`
  ${BOTTOM_BAR}
  <section><main role="main"><div>
    <div id="swiper" style="position:fixed;top:0;left:0;width:390px;height:654px;overflow-y:auto">
      <div id="r1" data-virtualized="1"><video muted style="width:390px;height:654px;display:block"></video><a href="/maxmuster/reels/">x</a></div>
      <div id="r2" data-virtualized="1"><video muted style="width:390px;height:654px;display:block"></video><a href="/fremd1/reels/">x</a></div>
      <div id="r3" data-virtualized="1"><video muted style="width:390px;height:654px;display:block"></video><a href="/fremd2/reels/">x</a></div>
      <div id="r4" data-virtualized="1"><video muted style="width:390px;height:654px;display:block"></video><a href="/fremd3/reels/">x</a></div>
    </div>
    <div style="position:fixed;top:8px;left:8px"><button>Für dich</button></div>
  </div></main></section>`);

const DM = page(`
  <section>
    <div id="chat" style="height:500px;overflow-y:auto"><div>
      ${Array.from({ length: 30 }, (_, i) => `<div style="height:60px">Nachricht ${i}</div>`).join('')}
      <div id="dmmsg" style="height:40px"><div role="button"><span>App öffnen?</span></div></div>
      <video id="dmvideo" muted style="width:200px;height:150px;display:block"></video>
    </div></div>
    <div id="overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:#000">
      <div id="dmswiper" style="height:580px;overflow-y:auto">
        <div id="shared"><div data-fbid="1" data-reel-type="x"><video muted style="width:390px;height:580px;display:block"></video></div></div>
        <div id="more">
          <div data-fbid="2" data-reel-type="x"><video muted style="width:390px;height:580px;display:block"></video></div>
          <div data-fbid="3" data-reel-type="x"><video muted style="width:390px;height:580px;display:block"></video></div>
          <div data-fbid="4" data-reel-type="x"><video muted style="width:390px;height:580px;display:block"></video></div>
        </div>
      </div>
    </div>
  </section>`);

const STORY = page(`
  <section>
    <header><a href="/werbefirma/">werbefirma</a> <span id="adlabel">Gesponsert</span></header>
    <div><video muted style="width:390px;height:600px;display:block"></video></div>
    <div role="button" aria-label="Weiter" style="position:fixed;right:0;top:300px;width:60px;height:60px"
      onclick="window.nextClicks=(window.nextClicks||0)+1; var l=document.getElementById('adlabel'); if (l) l.remove();">›</div>
  </section>`);

function pageFor(pathname) {
  if (pathname.startsWith('/explore')) return EXPLORE;
  if (pathname.startsWith('/reels/')) return REELS;
  if (pathname.startsWith('/direct/')) return DM;
  if (pathname.startsWith('/stories/')) return STORY;
  return FEED;
}

module.exports = { pageFor, FEED, FEED_LOOP };
