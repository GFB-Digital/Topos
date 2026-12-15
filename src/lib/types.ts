// Datenmodell von Topos: Kurs → Kacheln → Schritte (Seiten und Fragen)

// ---------------------------------------------------------------------------
// Inhalte

export interface ImageRef {
  /** Bildadresse (https://…) */
  src: string
  /** Beschreibung für Screenreader */
  alt?: string
  /** Quelle und Lizenz, z. B. „Bild: …, gemeinfrei, via Wikimedia Commons“ */
  credit?: string
}

/** Leseseite. Absätze durch Leerzeile (\n\n) getrennt, **fett** für Schlüsselbegriffe */
export interface TextStep {
  type: 'text'
  title?: string
  text: string
  image?: ImageRef
}

/**
 * Gemeinsam für alle Fragen: Varianten = dasselbe Wissen, anders gefragt oder mit
 * anderem Beispiel. Bei jeder Wiederholung kommt eine andere; der Lernstand gehört
 * zur Hauptfrage (Schlüssel aus deren Text, siehe cardKey). Varianten haben keine
 * eigenen Varianten.
 */
export interface QuestionBase {
  variants?: QuestionStep[]
  /** Nur bei schwereren Fragen in `Tile.advanced`: 2 = Anwenden, 3 = Experte */
  level?: AdvancedLevel
}

/** Schwierigkeitsstufe: 1 = Grundlagen (die Fragen der Kachel), 2 = Anwenden, 3 = Experte */
export type Level = 1 | 2 | 3
export type AdvancedLevel = 2 | 3

/** Auswahlfrage mit 2–6 Antworten (werden beim Anzeigen gemischt) */
export interface ChoiceStep extends QuestionBase {
  type: 'choice'
  question: string
  options: string[]
  /** Index der richtigen Antwort in `options` */
  answer: number
  explanation?: string
}

/** Entweder-oder: eine Antwort oben, eine unten (z. B. Fallbeispiel) */
export interface BinaryStep extends QuestionBase {
  type: 'binary'
  question: string
  options: [string, string]
  answer: 0 | 1
  explanation?: string
}

export interface TrueFalseStep extends QuestionBase {
  type: 'truefalse'
  statement: string
  answer: boolean
  explanation?: string
}

/** Lückentext: `text` enthält genau eine Lücke „___“ */
export interface ClozeStep extends QuestionBase {
  type: 'cloze'
  text: string
  options: string[]
  answer: number
  explanation?: string
}

/** Karteikarte: Antwort erst im Kopf abrufen, dann aufdecken und selbst bewerten */
export interface RecallStep extends QuestionBase {
  type: 'recall'
  question: string
  answer: string
  explanation?: string
}

/** Darstellung von Reihenfolge und Zuordnen: als Pyramide, erster Eintrag = unterste Stufe */
export type QuestionShape = 'pyramid'

/** Reihenfolge: `items` stehen in der richtigen Reihenfolge (3–6), die App mischt sie */
export interface OrderStep extends QuestionBase {
  type: 'order'
  question: string
  items: string[]
  /** Pyramide: `items[0]` ist die unterste Stufe, man baut von unten nach oben */
  shape?: QuestionShape
  explanation?: string
}

/** Ein Eintrag beim Zuordnen und die Nummer seiner Gruppe in `groups` */
export interface SortItem {
  text: string
  group: number
}

/** Zuordnen: Einträge (3–8) in Gruppen (2–6) einsortieren, z. B. Stufen einer Pyramide */
export interface SortStep extends QuestionBase {
  type: 'sort'
  question: string
  groups: string[]
  items: SortItem[]
  /** Pyramide: `groups[0]` ist die unterste Stufe */
  shape?: QuestionShape
  explanation?: string
}

/** Fragen, bei denen man eine von mehreren vorgegebenen Antworten wählt */
export type OptionStep = ChoiceStep | BinaryStep | ClozeStep
export type QuestionStep = OptionStep | TrueFalseStep | RecallStep | OrderStep | SortStep
export type Step = TextStep | QuestionStep

/** Eine Kachel = eine kurze Lerneinheit */
export interface Tile {
  id: string
  title: string
  emoji?: string
  /** „Du lernst …“ – Leitfragen, die man zu Beginn aufdeckt */
  intro?: string[]
  steps: Step[]
  /** „Rückblick“ – Kernaussagen am Ende */
  recap?: string[]
  /**
   * Schwerere Fragen (jede mit `level` 2 oder 3). Sie kommen nicht beim Lernen der
   * Kachel dran, sondern bei „Wissen stärken“, sobald alle Kacheln des Kurses fertig
   * sind und man die Stufe gewählt hat.
   */
  advanced?: QuestionStep[]
}

export interface Course {
  id: string
  title: string
  emoji?: string
  description?: string
  /** Farbname aus der Palette (siehe colors.ts) */
  color?: string
  /** Themengebiet: Kurse mit demselben Namen stehen auf der Karte beieinander */
  group?: string
  tiles: Tile[]
}

// ---------------------------------------------------------------------------
// Lernstand

export interface TileState {
  status: 'learning' | 'done'
  startedAt: number
  completedAt?: number
  /** Ergebnis beim ersten Durcharbeiten */
  firstTry?: { correct: number; total: number }
}

/** Gedächtnis-Stand einer Frage (Spaced Repetition, siehe srs.ts) */
export interface CardState {
  /** Stabilität in Tagen: nach dieser Zeit weiß man es noch zu ~90 % */
  s: number
  /** Wachstumsfaktor (schwierige Fragen wachsen langsamer) */
  ease: number
  /** letzte Wiederholung (ms) */
  last: number
  /** fällig ab (ms) */
  due: number
  reps: number
  lapses: number
  /** zuletzt gezeigte Variante (0 = Hauptfrage, 1 = erste Variante …) */
  v?: number
}

export interface DayActivity {
  tiles: number
  reviews: number
  /** Lernzeit in ms */
  ms: number
}

/** Ergebnis der letzten Prüfung eines Kurses */
export interface ExamResult {
  at: number
  correct: number
  total: number
}

export interface LearnState {
  /** tiles[kursId][kachelId] */
  tiles: Record<string, Record<string, TileState>>
  /** cards[kartenSchlüssel] – siehe cardKey() in model.ts */
  cards: Record<string, CardState>
  /** days["JJJJ-MM-TT"] */
  days: Record<string, DayActivity>
  /** Lernzeit pro Kurs in ms */
  courseMs: Record<string, number>
  answers: { total: number; correct: number }
  /** zuletzt gelernter Kurs (für „Schlau lernen“) */
  lastCourseId?: string
  /** Prüfungstermin je Kurs, „JJJJ-MM-TT“ */
  examDates?: Record<string, string>
  /** letzte Prüfung je Kurs */
  exams?: Record<string, ExamResult>
  /** gewählte Schwierigkeit je Kurs (ohne Angabe: 1 = Grundlagen) */
  levels?: Record<string, Level>
}

export const EMPTY_LEARN: LearnState = {
  tiles: {},
  cards: {},
  days: {},
  courseMs: {},
  answers: { total: 0, correct: 0 },
}

// ---------------------------------------------------------------------------
// Einstellungen

export type ReadingMode = 'normal' | 'speed'
export type FontSize = 'S' | 'M' | 'L' | 'XL'
export type Theme = 'auto' | 'light' | 'dark'

export interface Settings {
  readingMode: ReadingMode
  wpm: number
  fontSize: FontSize
  theme: Theme
  /** Fragen pro Wiederholungsrunde */
  reviewBatch: number
  /** Wann zuletzt eine Sicherung gespeichert wurde (ms) */
  lastBackupAt?: number
}

export const DEFAULT_SETTINGS: Settings = {
  readingMode: 'normal',
  wpm: 300,
  fontSize: 'M',
  theme: 'auto',
  reviewBatch: 10,
}

export function isQuestion(step: Step): step is QuestionStep {
  return step.type !== 'text'
}
