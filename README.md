# Insta nur Gefolgt

Ziel: Instagram in Safari auf dem iPhone so nutzen, dass man nur Beiträge und Stories der Konten sieht, denen man folgt.

- Die Startseite zeigt immer den „Gefolgt“-Feed.
- Reels-Feed und Entdecken sind gesperrt. Einzelne Reels und Beiträge, die dir jemand schickt, bleiben erlaubt.
- Die Suche bleibt, das Raster mit fremden Inhalten darunter wird ausgeblendet.
- Werbung und Vorschläge werden ausgeblendet.

**Aktueller Stand: Phase 2 – Diagnose.** Das eigentliche Filter-Skript entsteht, sobald der Diagnose-Bericht vorliegt.

## Dateien

| Datei | Zweck |
|---|---|
| `insta-diagnose.user.js` | Diagnose-Skript: beschreibt anonymisiert den Aufbau der Instagram-Webseite |
| `test/` | Automatische Tests mit nachgebauten Instagram-Seiten (`node test/diagnose.test.js`, benötigt Playwright) |

## Anleitung: Diagnose-Skript

### 1. Userscripts einrichten (einmalig)

1. Lade im App Store die kostenlose App **„Userscripts“**.
2. Öffne die App und lege den Ordner für Skripte fest. Wähle in „iCloud Drive“ einen neuen Ordner „Userscripts“ und tippe auf „Öffnen“.
3. Öffne die iPhone-Einstellungen und gehe zu **Apps → Safari → Erweiterungen → Userscripts**. Schalte die Erweiterung ein.
4. Lass die Berechtigung für Websites auf **„Fragen“**. Wenn Safari später auf instagram.com oder raw.githubusercontent.com nachfragt, wähle **„Immer erlauben“**.

### 2. Diagnose-Skript installieren

1. Öffne in Safari den folgenden Link. Du siehst Programmtext.
   `https://raw.githubusercontent.com/Clerical0931/insta-nur-gefolgt/main/insta-diagnose.user.js`
2. Tippe in der Adressleiste auf das Symbol für Erweiterungen. Je nach iOS-Version heißt es „AA“, ist ein Puzzleteil oder steckt im „…“-Menü. Wähle dort **Userscripts** und tippe auf **Installieren** (englisch „Install“).
3. Öffne **instagram.com** in Safari und melde dich an. Am rechten Rand erscheint ein blauer runder Knopf mit 🔍.
   Falls der Knopf fehlt: Lade die Seite neu und prüfe, ob Userscripts für instagram.com erlaubt ist.

### 3. Seiten erfassen

So läuft jede Aufgabe ab:

1. Tippe auf 🔍.
2. Tippe auf „Schließen“ und geh zu der Seite, die die Aufgabe beschreibt.
3. Tippe wieder auf 🔍.
4. Tippe bei der Aufgabe auf **Erfassen**.

Ein grüner Haken zeigt, dass die Aufgabe erledigt ist. Die Aufgaben 1 bis 7 sind nötig, 8 und 9 sind freiwillig. Bei jeder Aufgabe steht im Bedienfeld, was zu tun ist.

### 4. Bericht schicken

1. Tippe auf 🔍 und dann auf **Bericht anzeigen**. Du kannst den Bericht durchlesen und auch Zeilen löschen.
2. Tippe auf **Kopieren**. Füg den Text im Claude-Chat ein.

## Datenschutz

- Das Skript **verändert nichts** an Instagram und **sendet nichts** irgendwohin.
- Der Bericht enthält nur den **Aufbau** der Seite, also Links, Knöpfe, Positionen und bekannte Bedienwörter wie „Startseite“, „Folgen“ oder „Gesponsert“.
- Benutzernamen werden zu `:user`, Beitrags-IDs zu `:id`. Bildunterschriften, Kommentare, Nachrichten und Bilder werden nicht erfasst. Texte erscheinen nur, wenn sie in einer festen Liste bekannter Instagram-Bedienelemente stehen.
- Die erfassten Daten liegen im Browser-Speicher von instagram.com auf deinem iPhone, bis du auf „Alles löschen“ tippst.
- Diagnose-Berichte werden **nicht** in dieses Repository hochgeladen.
