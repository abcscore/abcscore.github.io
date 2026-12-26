# ABCScore

Ein Noteneditor für [ABC-Notation](https://abcnotation.com/): zeigt Noten an,
spielt sie ab und lässt sie bearbeiten - im Browser oder als Windows-Programm.

**[ABCScore im Browser öffnen](https://abcscore.github.io/)** |
[Windows-Setup herunterladen](https://github.com/abcscore/abcscore.github.io/releases/latest) |
[Änderungen](CHANGELOG.md)

![ABCScore: links die Dateien, in der Mitte der ABC-Text, rechts die Noten](docs/screenshot.png)

## In English

ABCScore is a free sheet music editor for
[ABC notation](https://abcnotation.com/). It runs
[in your browser](https://abcscore.github.io/) or as a
[Windows program](https://github.com/abcscore/abcscore.github.io/releases/latest),
speaks 64 languages and uploads nothing.

- Write music with mouse, keyboard or a MIDI keyboard, or edit the ABC text
- Play it back, practise with loops, metronome and a tuner
- Import MusicXML, MuseScore, MIDI and RTTTL; export PDF, MusicXML, MIDI, WAV,
  RTTTL and Arduino sketches
- Transpose, print single parts, combine tunes into a songbook

Opening whole folders needs Chrome or Edge on a computer; other browsers open
and download single files. The Windows setup is not signed: if Windows warns
you, choose "More info" and then "Run anyway". Bug reports in English are
welcome.

## Funktionen

- Abspielen, Pause, Stopp, Springen im Stück
- Tempo, Instrument und einzelne Stimmen ein-/ausschalten
- Die gerade klingenden Noten werden im Notenbild markiert
- Üben: eine Stelle wiederholen (auf Wunsch jedes Mal schneller), Metronom,
  einen Takt vorzählen
- "Mitspielen prüfen" (unter Üben): das Mikrofon hört zu, richtige Töne
  werden grün, falsche rot - für eine Stimme, die Oktave zählt nicht, am
  besten mit Kopfhörern. Die letzten Ergebnisse je Stück bleiben gespeichert,
  nur in diesem Browser
- "Stimmgerät" (unter Werkzeuge) für C-, B-, Es- und F-Instrumente
- Bindebögen klingen gebunden: Bläser, Streicher und Orgel stoßen nur den
  ersten Ton an. Ein Klavier schlägt weiter jeden Ton an, außer bei Haltebögen
- Wiederholungen und Sprünge wie "D.C. al Fine" und "D.S. al Coda" werden
  mitgespielt, auch mehrere in einem Stück und auch in der WAV- und der
  MIDI-Datei
- Lautstärke je Stimme und "Nur diese Stimme hören"
- Einen eigenen Ordner auf dem Computer öffnen: seine `.abc`-Dateien
  erscheinen als durchsuchbare Liste, lassen sich anlegen, umbenennen,
  löschen und speichern (Chrome oder Edge, nichts wird hochgeladen)
- Noten bearbeiten: Noten anklicken, mit Tastatur, Maus oder Werkzeugleiste
  ändern, Stimmen und Takte ergänzen, rückgängig machen
- Lautstärken, Artikulation, Bögen, Triolen und Sprünge per Klick setzen
- "Zweite Stimme vorschlagen" (unter Hinzufügen): schreibt eine Begleitstimme
  unter die Melodie der ausgewählten Note, passend zu den Akkordsymbolen oder
  zur Tonart
- Akkordsymbole wie "C", "G7" oder "Am" über die Noten schreiben; "Akkorde
  vorschlagen" (unter Hinzufügen) setzt passende zur Melodie. In Akkorden
  heißt der Ton H wie im Englischen "B", ein getipptes "H" wird dazu
- Warnung bei Noten, die für das gewählte Instrument zu hoch oder zu tief sind
- "Frühere Stände" (unter Datei): jeden gespeicherten Stand ansehen und
  zurückholen
- Texteditor mit Farben, Zeilennummern und Zeilenumbruch, beides unter
  "Ansicht" und in den Einstellungen abschaltbar
- Ohne Ordner: die Stücke aus `tunes/` als aufklappbare Beispiele
- Einzelne `.abc`-Dateien öffnen, bearbeiten und herunterladen
- Ändert ein anderes Programm eine offene Datei, erscheint die neue Fassung von
  selbst (Chrome oder Edge); eigene ungespeicherte Änderungen bleiben, mit
  einem Hinweis
- Klingeltöne im Format RTTTL (`.rtttl`, `.rtx`) anzeigen, abspielen und
  bearbeiten - im RTTTL-Text oder in den Noten, mit dem Piepton eines Buzzers
  und Lösungsvorschlägen bei Fehlern - und eine oder alle Stimmen
  eines Stücks als RTTTL exportieren. Ein Klingelton ist einstimmig, deshalb
  steht bei mehreren Stimmen jede in einer eigenen Zeile der Datei; ABC Score
  spielt sie zusammen ab, andere Player meist nur die erste. Von
  Akkorden bleibt der höchste Ton, zu tiefe Stimmen rücken Oktaven höher,
  Triolen werden auf Zweiunddreißigstel gerundet. "Importieren > RTTTL"
  macht aus einem Klingelton ein neues Stück in ABC
- Exportieren als PDF, MusicXML, MIDI, WAV und als Arduino-Sketch für einen
  Buzzer
- Importieren aus MuseScore (`.mscz`, `.mscx` ab Version 3), MusicXML, MIDI und
  RTTTL
- "Liedermappe": mehrere Stücke in eigener Reihenfolge in einer PDF mit
  Inhaltsverzeichnis und Seitenzahlen - als Partitur oder nur eine Stimme, auf
  Wunsch für B-, Es- oder F-Instrumente
- "Notenpult" (unter Ansicht): die Noten groß im Vollbild; beim Abspielen
  blättern sie selbst weiter, sonst mit Tippen, Pfeiltasten oder Fußpedal.
  Eine Liedermappe läuft dort als Setliste von Stück zu Stück
- "Als App installieren" (unter Hilfe, Chrome oder Edge): ABC Score startet
  dann wie ein Programm, auch ohne Internet
- "Griffe" (unter Ansicht): die Ventile über den Noten, auch in der PDF
- Liedtext direkt unter die Noten tippen
- Auf Handy und Tablet stehen die Noten zuerst da, ein Schalter wechselt zum
  Text; die Dateiliste klappt ein, sobald eine Datei offen ist
- Nicht gespeicherte Änderungen sind nach einem Absturz oder Neuladen wieder da
- "Link zum Teilen": der Link enthält das ganze Stück, ohne Server
- "Takte neu einteilen": andere Taktart oder anderer Auftakt, die Taktstriche
  rücken nach, zu lange Noten werden übergebunden
- Noten mit einem MIDI-Keyboard eingeben (Chrome oder Edge)

## Stücke ablegen

`.abc`-Dateien in den Ordner `tunes/` legen (Unterordner sind erlaubt, eine
Datei darf mehrere Stücke enthalten). Die Liste entsteht beim Bauen der Seite:
neue Stücke sind mit der nächsten Version online (siehe
[Veröffentlichen](#veröffentlichen)), lokal genügt ein Neuladen.

Unter `/wbs` gibt es dazu den Weihnachtsbläser-Simulator: die
Stücke, gespielt von einer Bläsergruppe, deren Tempo, Blasdruck, Übung,
Glühwein-Pegel und Wetter sich einstellen lassen.

## Noten bearbeiten

"Bearbeiten" blendet die Werkzeuge ein. Eine Note, Pause oder einen
Taktstrich anklicken, dann:

| Taste                | Wirkung                                      |
| -------------------- | -------------------------------------------- |
| `C D E F G A H`      | Note schreiben (über Pausen, sonst dahinter) |
| Umschalt + Buchstabe | Note in den Akkord setzen                    |
| Pfeil hoch / runter  | Tonhöhe, mit Strg eine Oktave                |
| Pfeil links / rechts | Auswahl wandert                              |
| Umschalt + Pfeil     | links / rechts: mehrere Noten auswählen      |
| `3 4 5 6 7`          | Sechzehntel, Achtel, Viertel, Halbe, Ganze   |
| `.`                  | Punktierung                                  |
| `#` / `-` / `N`      | Kreuz, Be, Auflösungszeichen                 |
| `0` oder `P`         | Pause                                        |
| `T` / `J`            | Haltebogen / Balken zur nächsten Note        |
| `\|` / `M`           | Taktstrich / leeren Takt einfügen            |
| `L`                  | Liedtext unter die Note tippen               |
| `K`                  | Akkordsymbol über die Note schreiben         |
| Entf                 | löschen                                      |
| Strg + Z / Y / S     | rückgängig / wiederholen / speichern         |

Noten lassen sich auch mit der Maus nach oben und unten ziehen. Links steht
immer der ABC-Text der Datei, rechts die Vorschau: beides lässt sich
bearbeiten und folgt dem anderen.

Umschalt + Klick wählt alle Noten bis zur angeklickten aus. Mehrere
ausgewählte Noten lassen sich zusammen verschieben, kopieren und löschen.

Über dem Notenbild liegt eine Leiste mit Notenwerten, Pause,
Versetzungszeichen, Bogen und Balken; daneben eine Palette mit aufklappbaren
Gruppen (Stück, Noten, Akkorde, Lautstärke, Zeichen, Sprünge, Tonarten,
Taktarten, Tempo, Tonhöhe, Taktstriche, Stimmen).

Oben liegt eine schmale Menüleiste mit den Menüs Datei, Bearbeiten,
Ansicht, Hinzufügen, Werkzeuge und Hilfe, daneben der Weg zum
Weihnachtsbläser-Simulator und Hell/Dunkel. Jede geöffnete Datei
bekommt einen Tab. Die Breite der Dateiliste lässt sich am Rand ziehen.

Im geöffneten Ordner zeigt die Liste links die Ordnerstruktur mit den
`.abc`-Dateien. Eine ausgewählte Datei löscht Entf (nach Rückfrage), F2
benennt sie um.

### Sprachen

Der Noteneditor spricht die Sprachen der Liste unter Bearbeiten - Einstellungen -
Allgemein - Sprache; die Voreinstellung folgt dem Browser. Geschrieben sind die
Texte auf Deutsch (`website/src/lib/i18n/de/`), die Übersetzungen liegen als
JSON-Dateien in `website/src/lib/i18n/translations/` und sind maschinell erzeugt -
Korrekturen einfach dort eintragen. Der Weihnachtsbläser-Simulator ist nur deutsch.

## Entwickeln

Voraussetzung: Node.js 20.9 oder neuer.

```sh
cd website
npm install
npm run dev      # http://localhost:3000
```

Unter Windows geht das auch per Doppelklick: `install.bat`, dann `start.bat`.

| Befehl                 | Zweck                              |
| ---------------------- | ---------------------------------- |
| `npm run dev`          | Entwicklungsserver                 |
| `npm run build`        | Statische Seite nach `website/out` |
| `npm run lint`         | ESLint                             |
| `npm run format`       | Prettier                           |
| `npm run typecheck`    | TypeScript                         |
| `npm run test`         | Unit-Tests (Vitest)                |
| `npm run audit`        | Bekannte Lücken der Pakete         |
| `npm run test:browser` | Browser-Tests (Playwright)         |

Die Browser-Tests laufen in Chrome, Firefox und WebKit (Safari) mit der
gebauten Seite. Vorher einmal `npx playwright install` und jeweils
`npm run build` ausführen.

`check.bat` prüft unter Windows alles auf einmal, so wie GitHub es nach dem
Push tut.

In VS Code liegen die wichtigsten Befehle unter "Terminal > Task ausführen":
Strg + Umschalt + B startet den Entwicklungsserver, "Alles prüfen" ruft
`check.bat` auf. F5 startet ihn zum Debuggen und öffnet den Browser.

Wer mitmachen möchte, findet alles Weitere in
[CONTRIBUTING.md](CONTRIBUTING.md), Sicherheitslücken bitte
[vertraulich melden](SECURITY.md).

Die Coding-Regeln stehen in [docs/coding-rules.md](docs/coding-rules.md).

## Aufbau

- `website/src/lib` - Logik ohne Oberfläche: ABC-Kopf lesen, Wiedergabe, Zeiten
- `website/src/lib/editor` - der Noteneditor: Noten zerlegen, Befehle, Tasten
- `website/src/components` - die Oberfläche (React): `score-player.tsx` ist das
  ganze Programm, `tune-view.tsx` eine geöffnete Datei; ihre Teile liegen in den
  Ordnern `shell` und `tune`
- `website/src/app` - Seite und Layout (Next.js, statischer Export)

Notensatz und Klang kommen von [abcjs](https://www.abcjs.net/). Klavier,
Trompete, Horn, Posaune, Tuba, Klarinette, Flöte, Altsaxophon und Schlagzeug
liegen in `website/public/sounds`. Alle anderen Instrumente lädt das Programm
beim ersten Abspielen von `paulrosen.github.io/midi-js-soundfonts`, ersatzweise
von `gleitz.github.io/midi-js-soundfonts`. Einmal geladene Klänge bleiben im
Browser und spielen auch ohne Internet.

## Veröffentlichen

Jeder Push auf `main` prüft das Projekt (`.github/workflows/github-ci.yml`).
Veröffentlicht wird nur, wenn es zur Versionsnummer noch keinen Tag gibt. Für
eine neue Version also:

1. In `website` die Nummer erhöhen: `npm version 0.1.1 --no-git-tag-version`
2. In [CHANGELOG.md](CHANGELOG.md) oben einen Abschnitt `## 0.1.1 - Datum`
   anlegen; er wird zum Text des Release
3. Auf `main` pushen

Ist alles grün, kommt die Seite auf GitHub Pages, und es entsteht ein Release
mit dem Windows-Setup und dem Tag `v0.1.1`. Den Tag nicht von Hand anlegen,
sonst gilt die Version als schon veröffentlicht. Schlägt etwas fehl, bleibt die
bisherige Seite online.

Einmalig im Repository einstellen: Settings - Pages - Source: "GitHub Actions".

## Windows-Programm

Den Noteneditor gibt es auch als Windows-Programm mit Setup. Die Hülle ist
[Tauri](https://tauri.app/) (`website/src-tauri`): ein kleines Rust-Programm,
das die exportierte Seite in einem Fenster mit WebView2 zeigt.

Voraussetzung: Rust (`winget install Rustlang.Rustup`) und die
C++-Buildtools von Visual Studio.

Das Setup ist nicht signiert, deshalb warnt Windows beim ersten Start
wahrscheinlich ("Der Computer wurde durch Windows geschützt"). Dann auf
"Weitere Informationen" und "Trotzdem ausführen" klicken.

Beim Start fragt das Programm GitHub nach der neuesten Version. Gibt es eine,
steht oben rechts ein Knopf, der zum Herunterladen führt. Ohne Internet
passiert nichts.

- Lokal bauen: `build-exe.bat` (oder `npm run desktop:build` in `website`).
  Das Setup liegt danach in `website/src-tauri/target/release/bundle/nsis`.
- Auf GitHub entsteht das Setup bei jeder neuen Version und liegt dann beim
  Release.
- `npm run desktop:dev` startet das Programm mit dem Entwicklungsserver.

Die Versionsnummer kommt aus `website/package.json`. Was sich je Version
geändert hat, steht in [CHANGELOG.md](CHANGELOG.md).

## Lizenz

Copyright © 2026 Timo Unger

ABCScore steht unter der GNU General Public License, Version 3 (GPL-3.0) - siehe [LICENSE](LICENSE).

**Nicht** unter der GPL stehen die Weihnachtslieder in
[tunes/weihnachtslieder_poettschacher](tunes/weihnachtslieder_poettschacher):
Die Rechte an den Arrangements liegen bei Markus Pöttschacher, sie werden hier
mit Erlaubnis veröffentlicht - siehe
[tunes/LIZENZ.txt](tunes/LIZENZ.txt).

Die Instrumentenklänge stammen aus dem SoundFont "FluidR3 GM" und stehen unter
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/us/) - siehe
[website/public/sounds/LICENSE.txt](website/public/sounds/LICENSE.txt).

Die Lizenzen der eingebauten fremden Software stehen in
[website/public/third-party-licenses.txt](website/public/third-party-licenses.txt),
auf der Webseite unter "Über ABCScore" und im Ordner des Windows-Programms.
Nach dem Hinzufügen oder Aktualisieren von Paketen schreibt
`npm run licenses` (im Ordner `website`, braucht Rust) die Liste neu; ein Test
meldet, wenn sie bei den Web-Paketen veraltet ist.
