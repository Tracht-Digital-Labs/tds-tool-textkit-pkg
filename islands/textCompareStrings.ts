import type { ReadProblem } from "./readText";

export type Lang = "de" | "en";

export interface CompareStrings {
  oldText: string;
  newText: string;
  placeholder: string;
  chooseFile: string;
  dropHint: string;
  dropActive: string;
  reading: string;
  loaded: (name: string) => string;
  problems: Record<ReadProblem, string>;
  emptyPages: (empty: number, all: number) => string;
  mode: string;
  modeLines: string;
  modeFlow: string;
  modeHint: Record<"lines" | "flow", string>;
  ignoreCase: string;
  ignoreWhitespace: string;
  compare: string;
  swap: string;
  example: string;
  clear: string;
  needBoth: string;
  tooLong: string;
  resultHeading: string;
  equal: string;
  equalWithOptions: string;
  linesSummary: (changed: number, added: number, removed: number) => string;
  flowSummary: (places: number, added: number, removed: number) => string;
  coarse: string;
  view: string;
  sideBySide: string;
  stacked: string;
  shorten: string;
  hiddenLines: (n: number) => string;
  hiddenWords: (n: number) => string;
  lineNumber: string;
  legendRemoved: string;
  legendAdded: string;
  note: string;
  /** Stands before and after the linked name of the program that inspired the tool. */
  credit: [string, string];
  exampleOld: string;
  exampleNew: string;
}

const EXAMPLE_DE = [
  "Wartungsvertrag für die Website",
  "Der Vertrag beginnt am 1. März 2026.",
  "Die Kündigungsfrist beträgt vier Wochen zum Monatsende.",
  "Sicherungen werden wöchentlich angelegt.",
  "Die Abrechnung erfolgt monatlich.",
];
const EXAMPLE_EN = [
  "Website maintenance contract",
  "The contract starts on 1 March 2026.",
  "The notice period is four weeks to the end of a month.",
  "Backups are made weekly.",
  "Invoices are issued monthly.",
];

/** German is the default at every level, as in the other islands of this pack. */
export const STRINGS = {
  de: {
    oldText: "Alte Fassung",
    newText: "Neue Fassung",
    placeholder: "Text hier einfügen",
    chooseFile: "Datei auswählen",
    dropHint: "PDF, Text oder Code, auch per Ziehen",
    dropActive: "Loslassen zum Einlesen",
    reading: "Datei wird gelesen …",
    loaded: (name) => `Eingelesen: ${name}`,
    problems: {
      "too-large": "Die Datei ist größer als 50 MB.",
      "not-text": "Diese Datei enthält keinen reinen Text. Ein Word-Dokument lässt sich vergleichen, wenn es als PDF gespeichert oder sein Text eingefügt wird.",
      "no-text-layer": "Dieses PDF enthält keinen Text, vermutlich ist es ein Scan. Die Texterkennung auf dieser Website macht aus einem Bild der Seite Text, der sich hier einfügen lässt.",
      password: "Das PDF ist mit einem Passwort geschützt.",
      unreadable: "Das PDF konnte nicht gelesen werden.",
    },
    emptyPages: (empty, all) => `${empty} von ${all} Seiten enthalten keinen Text, vermutlich Scans. Diese Seiten fehlen im Vergleich.`,
    mode: "Art des Vergleichs",
    modeLines: "Zeile für Zeile",
    modeFlow: "Fließtext",
    modeHint: {
      lines: "Für Code, Listen und Texte mit festen Zeilen.",
      flow: "Für PDFs, Verträge und Briefe: Verschobene Zeilenumbrüche zählen nicht als Änderung.",
    },
    ignoreCase: "Groß- und Kleinschreibung ignorieren",
    ignoreWhitespace: "Zusätzliche Leerzeichen ignorieren",
    compare: "Vergleichen",
    swap: "Seiten tauschen",
    example: "Beispiel laden",
    clear: "Leeren",
    needBoth: "Für den Vergleich werden beide Fassungen gebraucht.",
    tooLong: "Der Vergleich reicht bis 500.000 Zeichen und 20.000 Zeilen je Fassung. Längere Texte bitte aufteilen.",
    resultHeading: "Unterschiede",
    equal: "Beide Fassungen sind gleich.",
    equalWithOptions: "Mit den gewählten Einstellungen sind beide Fassungen gleich.",
    linesSummary: (changed, added, removed) => `Zeilen geändert: ${changed}, hinzugefügt: ${added}, entfernt: ${removed}.`,
    flowSummary: (places, added, removed) => `Geänderte Stellen: ${places}. Wörter hinzugefügt: ${added}, entfernt: ${removed}.`,
    coarse: "Die Fassungen unterscheiden sich sehr stark. Ein Abschnitt ist deshalb als Ganzes markiert, nicht Wort für Wort.",
    view: "Ansicht",
    sideBySide: "Nebeneinander",
    stacked: "Untereinander",
    shorten: "Gleiche Abschnitte kürzen",
    hiddenLines: (n) => (n === 1 ? "1 gleiche Zeile" : `${n} gleiche Zeilen`),
    hiddenWords: (n) => `${n} gleiche Wörter`,
    lineNumber: "Zeile",
    legendRemoved: "Entfernt",
    legendAdded: "Hinzugefügt",
    note: "Beide Fassungen bleiben auf diesem Gerät. Verglichen wird im Browser, nichts wird hochgeladen.",
    credit: ["Vorbild ist das Open-Source-Programm ", ". Dieses Werkzeug ist eine eigene Umsetzung ohne dessen Code."],
    exampleOld: EXAMPLE_DE.join("\n"),
    exampleNew: [
      EXAMPLE_DE[0],
      "Der Vertrag beginnt am 1. April 2026.",
      "Die Kündigungsfrist beträgt drei Monate zum Monatsende.",
      EXAMPLE_DE[3],
      "Updates werden innerhalb von zwei Werktagen eingespielt.",
      EXAMPLE_DE[4],
    ].join("\n"),
  },
  en: {
    oldText: "Old version",
    newText: "New version",
    placeholder: "Paste text here",
    chooseFile: "Choose a file",
    dropHint: "PDF, text or code, or drag it here",
    dropActive: "Release to read it",
    reading: "Reading the file …",
    loaded: (name) => `Read: ${name}`,
    problems: {
      "too-large": "The file is larger than 50 MB.",
      "not-text": "This file does not contain plain text. A Word document can be compared once it is saved as a PDF or its text is pasted.",
      "no-text-layer": "This PDF contains no text, it is probably a scan. The text recognition tool on this site turns an image of the page into text that can be pasted here.",
      password: "The PDF is protected with a password.",
      unreadable: "The PDF could not be read.",
    },
    emptyPages: (empty, all) => `${empty} of ${all} pages contain no text and are probably scans. They are missing from the comparison.`,
    mode: "Type of comparison",
    modeLines: "Line by line",
    modeFlow: "Running text",
    modeHint: {
      lines: "For code, lists and texts with fixed lines.",
      flow: "For PDFs, contracts and letters: line breaks that moved do not count as a change.",
    },
    ignoreCase: "Ignore upper and lower case",
    ignoreWhitespace: "Ignore extra spaces",
    compare: "Compare",
    swap: "Swap sides",
    example: "Load example",
    clear: "Clear",
    needBoth: "The comparison needs both versions.",
    tooLong: "The comparison takes up to 500,000 characters and 20,000 lines per version. Please split longer texts.",
    resultHeading: "Differences",
    equal: "Both versions are identical.",
    equalWithOptions: "With the chosen settings both versions are identical.",
    linesSummary: (changed, added, removed) => `Lines changed: ${changed}, added: ${added}, removed: ${removed}.`,
    flowSummary: (places, added, removed) => `Places changed: ${places}. Words added: ${added}, removed: ${removed}.`,
    coarse: "The versions differ a great deal. One passage is therefore marked as a whole instead of word by word.",
    view: "View",
    sideBySide: "Side by side",
    stacked: "Stacked",
    shorten: "Shorten identical passages",
    hiddenLines: (n) => (n === 1 ? "1 identical line" : `${n} identical lines`),
    hiddenWords: (n) => `${n} identical words`,
    lineNumber: "Line",
    legendRemoved: "Removed",
    legendAdded: "Added",
    note: "Both versions stay on this device. The comparison runs in the browser, nothing is uploaded.",
    credit: ["Inspired by the open-source program ", ". This tool is a separate implementation and uses none of its code."],
    exampleOld: EXAMPLE_EN.join("\n"),
    exampleNew: [
      EXAMPLE_EN[0],
      "The contract starts on 1 April 2026.",
      "The notice period is three months to the end of a month.",
      EXAMPLE_EN[3],
      "Updates are installed within two working days.",
      EXAMPLE_EN[4],
    ].join("\n"),
  },
} satisfies Record<Lang, CompareStrings>;
