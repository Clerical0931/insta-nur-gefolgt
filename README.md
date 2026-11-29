# Insta nur Gefolgt

Instagram in Safari auf dem iPhone so nutzen, dass man nur Beiträge und Stories der Konten sieht, denen man folgt.

**Aktueller Stand: Version 1.0.1 des Filter-Skripts.** Grundlage ist der Diagnose-Bericht vom 28.11.2026 (iPhone, Safari, deutsche Oberfläche).

## Was das Filter-Skript macht

| Bereich | Verhalten |
|---|---|
| Startseite | Öffnet immer den **„Gefolgt“-Feed** (`/?variant=following`). Ein Tipp auf „Startseite“ oder „Zurück“ bleibt dort und scrollt nach oben. |
| Werbung | Beiträge mit „Anzeige“ oder „Gesponsert“ und Beiträge mit Werbelinks werden ausgeblendet. |
| Vorschläge | Beiträge mit „Vorgeschlagen …“ und Blöcke wie „Vorschläge für dich“ werden ausgeblendet. |
| Reels | Der Reels-Tab unten ist weg, der Reels-Feed ist gesperrt. Ein Reel, das dir jemand schickt, kannst du ansehen. Weiterwischen zu fremden Reels geht nicht. |
| Entdecken | Das Suchfeld bleibt, das Raster mit fremden Beiträgen ist ausgeblendet. Suchergebnisse (Konten) bleiben sichtbar. |
| Hashtag-, Orts- und Stichwortseiten | Gesperrt, weil sie nur aus fremden Beiträgen bestehen. |
| App-Banner | Instagrams Banner und Knöpfe wie „App verwenden“ oder „App öffnen“ werden ausgeblendet. In Nachrichten wird nur ein fest stehender Banner entfernt, Nachrichten selbst bleiben unberührt. Banner von Safari bzw. iOS kann das Skript nicht entfernen, siehe „Im Alltag“. |
| Werbe-Stories | Werden automatisch übersprungen (**experimentell**, noch nicht am echten Instagram geprüft). |

Gesperrte Links zeigen kurz einen Hinweis „Gesperrt: …“ oben am Bildschirm.

Alle Funktionen lassen sich oben in `insta-nur-gefolgt.user.js` im Block `CONFIG` einzeln an- und ausschalten.

## Dateien

| Datei | Zweck |
|---|---|
| `insta-nur-gefolgt.user.js` | **Filter-Skript** – das, was du im Alltag nutzt |
| `insta-diagnose.user.js` | Diagnose-Skript: beschreibt anonymisiert den Aufbau der Instagram-Webseite (für Fehlersuche und Anpassungen) |
| `test/` | Automatische Tests mit nachgebauten Instagram-Seiten (`node test/filter.test.js`, `node test/diagnose.test.js`; benötigt Playwright) |

## Anleitung

### 1. Userscripts einrichten (einmalig)

1. Lade im App Store die kostenlose App **„Userscripts“**.
2. Öffne die App und lege den Ordner für Skripte fest. Wähle in „iCloud Drive“ einen neuen Ordner „Userscripts“ und tippe auf „Öffnen“.
3. Öffne die iPhone-Einstellungen und gehe zu **Apps → Safari → Erweiterungen → Userscripts**. Schalte die Erweiterung ein.
4. Lass die Berechtigung für Websites auf **„Fragen“**. Wenn Safari später auf instagram.com oder raw.githubusercontent.com nachfragt, wähle **„Immer erlauben“**.

### 2. Filter-Skript installieren

1. Öffne in Safari den folgenden Link. Du siehst Programmtext.
   `https://raw.githubusercontent.com/Clerical0931/insta-nur-gefolgt/main/insta-nur-gefolgt.user.js`
2. Tippe in der Adressleiste auf das Symbol für Erweiterungen („AA“, Puzzleteil oder „…“-Menü). Wähle **Userscripts** und tippe auf **Installieren**.
3. Öffne **instagram.com**. Du solltest direkt im „Gefolgt“-Feed landen.

### 3. Im Alltag

- **Instagram-App löschen.** Dann öffnen sich Instagram-Links automatisch in Safari, wo das Skript wirkt. Außerdem verschwindet so der Banner „App öffnen“. Den zeigt Safari bzw. iOS selbst an, solange die App installiert ist, und ein Skript kommt an ihn nicht heran (getestet am 29.11.2026).
- **Symbol auf dem Homescreen:** Öffne in Safari `instagram.com`, tippe auf **Teilen** und dann auf **„Zum Home-Bildschirm“**. Falls dort ein Schalter **„Als Web-App öffnen“** erscheint, schalte ihn **aus**. In Web-Apps laufen Safari-Erweiterungen nicht.
- **Diagnose-Skript:** Das kann installiert bleiben. Den 🔍-Knopf blendest du aus, indem du das Diagnose-Skript im Userscripts-Menü von Safari ausschaltest. Bei Problemen schaltest du es wieder ein.

### 4. Testmodus und Notschalter

Diese Zusätze hängst du an die Adresse in der Safari-Adresszeile an. Sie gelten, bis du den Tab schließt.

| Zusatz | Wirkung |
|---|---|
| `?purify=test` | **Testmodus:** Nichts wird versteckt. Was ausgeblendet würde, ist rot gestrichelt markiert. |
| `?purify=off` | Skript **aus** |
| `?purify=on` | Wieder **normal** |

Beispiel: `https://www.instagram.com/?variant=following&purify=test`

### 5. Wenn Instagram etwas ändert

Symptome sind zum Beispiel: Wieder auftauchende Reels oder Vorschläge, oder ein Hinweis „Die Umleitung … klappt gerade nicht“.

1. Schalte das Diagnose-Skript ein und erfasse die betroffene Seite mit 🔍.
2. Kopiere den Bericht und schick ihn an Claude.
3. Installiere die neue Version über denselben Link wie oben.

## Diagnose-Skript

Installationslink:
`https://raw.githubusercontent.com/Clerical0931/insta-nur-gefolgt/main/insta-diagnose.user.js`

So läuft eine Erfassung ab:

1. Tippe auf 🔍.
2. Tippe auf „Schließen“ und geh zur beschriebenen Seite.
3. Tippe wieder auf 🔍.
4. Tippe bei der Aufgabe auf **Erfassen**.

Den fertigen Bericht holst du über 🔍 → **Bericht anzeigen** → **Kopieren**.

## Datenschutz

- Beide Skripte ändern **nur die Anzeige** in Safari. Sie **senden nichts** irgendwohin und stellen keine eigenen Anfragen an Instagram.
- Das Diagnose-Skript erfasst nur den **Aufbau** der Seite. Benutzernamen werden zu `:user`, Beitrags-IDs zu `:id`. Bildunterschriften, Kommentare, Nachrichten und Bilder werden nicht erfasst.
- Diagnose-Berichte werden **nicht** in dieses Repository hochgeladen.
