/**
 * German texts of the "library" part of the note editor.
 *
 * @module
 */

/** The texts, by their key - every key starts with "library.". */
export const LIBRARY_DE = {
  "library.nav.label": "Dateien",
  "library.own.heading": "Eigene Noten",
  "library.own.folderHint":
    "Einen Ordner auf diesem Computer wählen: seine .abc-Dateien erscheinen hier und lassen sich bearbeiten, neu anlegen und speichern. Nichts wird hochgeladen.",
  "library.own.openFolder": "Ordner öffnen",
  "library.own.reopen": "Wieder öffnen: {names}",
  "library.own.noFolderHint":
    "Einen eigenen Ordner öffnen kann nur Chrome oder Edge auf dem Computer. Hier lassen sich einzelne Dateien öffnen, bearbeiten und wieder herunterladen.",
  "library.examples.heading": "Beispiele",
  "library.examples.count": "{count} Weihnachtslieder",
  "library.examples.empty": "Keine Beispiele vorhanden.",
  "library.git.modified": "Geändert seit dem letzten Commit",
  "library.git.untracked": "Neu - noch nicht in Git",
  "library.git.branch": "Git-Zweig {branch}",
  "library.menu.open": "Öffnen",
  "library.menu.duplicate": "Duplizieren",
  "library.menu.download": "Herunterladen",
  "library.menu.copyPath": "Pfad kopieren",
  "library.menu.rename": "Umbenennen...",
  "library.menu.renameShortcut": "F2",
  "library.menu.delete": "Löschen",
  "library.menu.deleteShortcut": "Entf",
  "library.menu.newFile": "Neue Datei...",
  "library.menu.newFolder": "Neuer Ordner...",
  "library.action.newFile": "Neue Datei",
  "library.action.newFolder": "Neuer Ordner",
  "library.action.refresh": "Aktualisieren",
  "library.action.collapseAll": "Alle Ordner einklappen",
  "library.action.closeFolder": "Ordner schließen",
  "library.search.filePlaceholder": "Datei oder Titel suchen",
  "library.search.fileLabel": "Dateien durchsuchen",
  "library.search.tunePlaceholder": "Stück oder Komponist suchen",
  "library.search.tuneLabel": "Stücke durchsuchen",
  "library.folder.noFiles": "Noch keine .abc-Dateien.",
  "library.folder.nothingFound": "Nichts gefunden.",
  "library.list.foundOf": "{found} von {total} Stücken",
  "library.list.count": "Stücke: {count}",
  "library.list.noTuneFound": "Kein Stück gefunden.",
  "library.picker.abcFiles": "ABC-Noten",
} as const;
