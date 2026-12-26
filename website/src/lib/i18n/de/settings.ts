/**
 * German texts of the "settings" part of the note editor.
 *
 * @module
 */

/** The texts, by their key - every key starts with "settings.". */
export const SETTINGS_DE = {
  "settings.title": "Einstellungen",
  "settings.resetAll": "Einstellungen zurücksetzen",

  "settings.group.general": "Allgemein",
  "settings.group.look": "Aussehen",
  "settings.group.saving": "Speichern",
  "settings.group.playback": "Wiedergabe",
  "settings.group.keys": "Tastaturkürzel",

  "settings.language.title": "Sprache",
  "settings.language.system": "Systemvoreinstellung",

  "settings.startup.title": "Programmstart",
  "settings.startup.session": "Mit letzter Sitzung fortfahren",
  "settings.startup.empty": "Leer beginnen",
  "settings.startup.hint":
    "Die letzte Sitzung sind die Dateien, die beim Schließen des Programms offen waren.",

  "settings.look.title": "Darstellung",
  "settings.look.light": "Hell",
  "settings.look.dark": "Dunkel",
  "settings.look.followSystem": "Der Systemdarstellung folgen",
  "settings.look.accent": "Betonungsfarbe",
  "settings.look.reset": "Aussehen zu Voreinstellungen zurücksetzen",

  "settings.accent.red": "Rot",
  "settings.accent.rust": "Rostrot",
  "settings.accent.gold": "Gold",
  "settings.accent.teal": "Türkis",
  "settings.accent.blue": "Blau",
  "settings.accent.violet": "Violett",
  "settings.accent.pink": "Pink",

  "settings.textEditor.title": "Texteditor",
  "settings.textEditor.lineNumbers": "Zeilennummern anzeigen",
  "settings.textEditor.wrapLines": "Lange Zeilen umbrechen",
  "settings.textEditor.syntaxColors": "ABC-Text einfärben",

  "settings.saving.title": "Automatisches Speichern",
  "settings.saving.autoSaveEvery": "Automatische Speicherung alle",
  "settings.saving.minutesLabel": "Minuten zwischen zwei Speicherungen",
  "settings.saving.minutesUnit": "min",
  "settings.saving.hint":
    "Gespeichert werden geänderte Dateien aus geöffneten Ordnern und einzeln geöffnete Dateien. Neue Stücke ohne Speicherort und die Beispiele bleiben unberührt.",

  "settings.playback.title": "Beim Abspielen",
  "settings.playback.follow": "Der Wiedergabe folgen",
  "settings.playback.hint":
    "Noten und Text blättern zu der Stelle mit, die gerade klingt.",

  "settings.keys.dialogTitle": "Tastenkürzel",
  "settings.keys.search": "Tastaturkürzel suchen",
  "settings.keys.columnAction": "Aktion",
  "settings.keys.columnKeys": "Tastaturkürzel",
  "settings.keys.nothingFound": "Nichts gefunden.",

  "settings.keys.noteKeys": "C D E F G A H",
  "settings.keys.noteEffect": "Note schreiben, mit Umschalt als Akkord dazu",
  "settings.keys.pitchKeys": "Pfeil hoch / runter",
  "settings.keys.pitchEffect": "Tonhöhe, mit Strg eine Oktave",
  "settings.keys.selectionKeys": "Pfeil links / rechts",
  "settings.keys.selectionEffect": "Auswahl wandert",
  "settings.keys.severalKeys": "Umschalt + Pfeil links / rechts",
  "settings.keys.severalEffect":
    "Mehrere Noten auswählen, auch mit Umschalt + Klick",
  "settings.keys.lengthKeys": "3 4 5 6 7",
  "settings.keys.lengthEffect": "Sechzehntel, Achtel, Viertel, Halbe, Ganze",
  "settings.keys.dotKeys": ".",
  "settings.keys.dotEffect": "Punktierung",
  "settings.keys.accidentalKeys": "# / - / N",
  "settings.keys.accidentalEffect": "Kreuz, Be, Auflösungszeichen",
  "settings.keys.restKeys": "0 oder P",
  "settings.keys.restEffect": "Pause",
  "settings.keys.tieKeys": "T / J",
  "settings.keys.tieEffect": "Haltebogen / Balken zur nächsten Note",
  "settings.keys.barKeys": "| / M",
  "settings.keys.barEffect": "Taktstrich / leeren Takt einfügen",
  "settings.keys.lyricsKeys": "L",
  "settings.keys.lyricsEffect":
    "Liedtext tippen: Leertaste oder - geht zur nächsten Note, Pfeil runter zur nächsten Strophe",
  "settings.keys.chordKeys": "K",
  "settings.keys.chordEffect":
    "Akkordsymbol tippen: Leertaste geht zur nächsten Note",
  "settings.keys.deleteKeys": "Entf",
  "settings.keys.deleteEffect": "Note löschen - in der Dateiliste die Datei",
  "settings.keys.renameKeys": "F2",
  "settings.keys.renameEffect": "Datei in der Dateiliste umbenennen",
  "settings.keys.clipboardKeys": "Strg + C / X / V",
  "settings.keys.clipboardEffect":
    "Note kopieren / ausschneiden / dahinter einfügen",
  "settings.keys.undoKeys": "Strg + Z / Y",
  "settings.keys.undoEffect": "rückgängig / wiederherstellen",
  "settings.keys.saveKeys": "Strg + S",
  "settings.keys.saveEffect": "speichern",

  "settings.theme.switchToDark": "Hell - auf Dunkel umschalten",
  "settings.theme.switchToLight": "Dunkel - auf Hell umschalten",
} as const;
