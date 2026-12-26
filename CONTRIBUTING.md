# Mitmachen

_[English below](#contributing)_

Schön, dass du helfen möchtest! Fehler und Ideen gern als
[Issue](https://github.com/abcscore/abcscore.github.io/issues) melden,
Sicherheitslücken bitte [vertraulich](SECURITY.md). Bei größeren Änderungen
zuerst ein Issue anlegen, damit keine Arbeit umsonst ist.

## Loslegen

Gebraucht wird [Node.js](https://nodejs.org/) 24. Das Repository forken und
klonen, dann:

```sh
cd website
npm install
npm run dev      # http://localhost:3000
```

In VS Code startet F5 das Programm samt Browser, Haltepunkte funktionieren
direkt im Code. Weitere Befehle liegen unter "Terminal > Task ausführen". Wo
was im Code steht, erklärt das [README](README.md#aufbau).

## Vor dem Pull Request

- Die [Coding-Regeln](docs/coding-rules.md) einhalten: Code und Kommentare auf
  Englisch, Texte der Oberfläche nie direkt im Code
- Neue Logik bekommt Tests
- Neue Texte gibt es in allen Sprachen, eine maschinelle Übersetzung reicht
- Änderungen an der Oberfläche auch in Handybreite ansehen
- Alles prüfen: unter Windows mit `check.bat`, sonst in `website` mit

  ```sh
  npm run lint && npm run format:check && npm run typecheck && npm run test
  npm run build
  npx playwright install   # nur beim ersten Mal
  npm run test:browser
  ```

- Nach Änderungen an Paketen `npm run licenses` ausführen (braucht Rust)

## Übersetzungen

Die Übersetzungen sind maschinell entstanden, Verbesserungen sind sehr
willkommen. Jede Sprache ist eine Datei in
`website/src/lib/i18n/translations`. Platzhalter wie `{name}` bleiben stehen.

## Lizenz

Beiträge stehen wie ABCScore unter der [GPL-3.0](LICENSE). Bitte nur einreichen,
was du selbst gemacht hast oder weitergeben darfst - das gilt besonders für
Noten und Klänge.

## Contributing

Bug reports, ideas and pull requests are welcome, in English too. Please open an
issue before you start on a larger change, and report vulnerabilities
[privately](SECURITY.md).

You need Node.js 24: run `npm install` and `npm run dev` in `website`. Before a
pull request, run the checks listed above. Code and comments are in English,
texts of the user interface live in `website/src/lib/i18n`. Better translations
are very welcome: each language is one file in
`website/src/lib/i18n/translations`.

Contributions are licensed under the [GPL-3.0](LICENSE), like ABCScore itself.
Please only submit what you made yourself or may pass on.
