// Hilfsfunktionen rund um Kurse, Kacheln und Fragen (ohne Seiteneffekte)

import { estimateAccept, estimatePosition, formatNumber, withUnit } from './answers.ts'
import {
  isQuestion,
  type Course,
  type LearnState,
  type Level,
  type OptionStep,
  type OrderStep,
  type QuestionStep,
  type SortStep,
  type Tile,
  type TileState,
  type TrueFalseStep,
} from './types.ts'

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

// ---------------------------------------------------------------------------
// Text

/** Text in Absätze zerlegen (getrennt durch eine Leerzeile) */
export function paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
}

/** Abschnitt eines Textes: normaler Text oder Codeblock (```…```) */
export type TextBlock = { kind: 'text'; text: string } | { kind: 'code'; code: string; lang: string }

/** Zeile, die einen Codeblock öffnet oder schließt: ``` oder ```html */
const FENCE = /^\s*```\s*([\w+-]*)\s*$/

/**
 * Text in normalen Text und Codeblöcke zerlegen. Ein Codeblock beginnt mit einer
 * Zeile ``` (optional mit Sprache, z. B. ```html) und endet mit einer Zeile ```.
 * Im Code bleiben Einrückungen und Leerzeilen erhalten. Ein nicht geschlossener
 * Block reicht bis zum Ende (der Import meldet das, siehe `unclosedFence`).
 */
export function textBlocks(text: string): TextBlock[] {
  const blocks: TextBlock[] = []
  let prose: string[] = []
  let code: string[] | null = null
  let lang = ''
  const flushProse = () => {
    const joined = prose.join('\n').trim()
    if (joined) blocks.push({ kind: 'text', text: joined })
    prose = []
  }
  for (const line of text.split('\n')) {
    const fence = FENCE.exec(line)
    if (code === null) {
      if (fence) {
        flushProse()
        code = []
        lang = fence[1].toLowerCase()
      } else {
        prose.push(line)
      }
    } else if (fence && fence[1] === '') {
      blocks.push({ kind: 'code', code: code.join('\n').replace(/\s+$/, ''), lang })
      code = null
    } else {
      code.push(line)
    }
  }
  if (code !== null) blocks.push({ kind: 'code', code: code.join('\n').replace(/\s+$/, ''), lang })
  flushProse()
  return blocks
}

/** Wie `textBlocks`, aber normaler Text zusätzlich in Absätze zerlegt (für Leseseiten) */
export function pageBlocks(text: string): TextBlock[] {
  return textBlocks(text).flatMap((block) =>
    block.kind === 'code' ? [block] : paragraphs(block.text).map((p): TextBlock => ({ kind: 'text', text: p })),
  )
}

/** Hat der Text einen Codeblock? */
export function hasCodeBlock(text: string): boolean {
  return textBlocks(text).some((block) => block.kind === 'code')
}

/** Öffnet der Text einen Codeblock, der nie geschlossen wird? */
export function unclosedFence(text: string): boolean {
  let open = false
  for (const line of text.split('\n')) {
    const fence = FENCE.exec(line)
    if (fence && (open ? fence[1] === '' : true)) open = !open
  }
  return open
}

export interface InlineSegment {
  text: string
  kind: 'plain' | 'bold' | 'code'
}

/** „**fett**“ und „`Code`“ im Satz → Abschnitte. Im Code gilt ** nicht als fett. */
export function inlineSegments(text: string): InlineSegment[] {
  const segments: InlineSegment[] = []
  for (const part of text.split(/(`[^`\n]+`)/)) {
    if (!part) continue
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      segments.push({ text: part.slice(1, -1), kind: 'code' })
      continue
    }
    for (const piece of part.split(/(\*\*[^*]+\*\*)/)) {
      if (!piece) continue
      segments.push(
        piece.startsWith('**') && piece.endsWith('**') && piece.length > 4
          ? { text: piece.slice(2, -2), kind: 'bold' }
          : { text: piece, kind: 'plain' },
      )
    }
  }
  return segments
}

/**
 * Markierungen entfernen (für Speed-Reader, Suche, Bildschirmleser): ** und `
 * verschwinden. Ganze Codeblöcke werden durch „(Codebeispiel)“ ersetzt –
 * oder mit `keepCode` als Text behalten (für die Suche).
 */
export function stripMarkup(text: string, keepCode = false): string {
  return textBlocks(text)
    .map((block) =>
      block.kind === 'code'
        ? keepCode
          ? block.code
          : '(Codebeispiel)'
        : block.text.replace(/\*\*/g, '').replace(/`([^`\n]+)`/g, '$1'),
    )
    .join('\n\n')
}

/** Zufällige Reihenfolge der Zahlen 0 … count-1 (Fisher-Yates) */
export function shuffledIndices(count: number, random: () => number = Math.random): number[] {
  const result = Array.from({ length: count }, (_, i) => i)
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

// ---------------------------------------------------------------------------
// Fragen

export interface Choice {
  /** Original-Index der Antwort (bei Richtig/Falsch: 1 = stimmt, 0 = stimmt nicht) */
  value: number
  label: string
}

export function questionText(step: QuestionStep): string {
  switch (step.type) {
    case 'truefalse':
      return step.statement
    case 'cloze':
    case 'case':
      return step.text
    default:
      return step.question
  }
}

export function questionChoices(step: OptionStep | TrueFalseStep, order: number[]): Choice[] {
  if (step.type === 'truefalse') {
    return [
      { value: 1, label: 'Stimmt' },
      { value: 0, label: 'Stimmt nicht' },
    ]
  }
  const options = step.options as string[]
  const indices = order.length === options.length ? order : options.map((_, i) => i)
  return indices.map((i) => ({ value: i, label: options[i] }))
}

export function correctValue(step: OptionStep | TrueFalseStep): number {
  if (step.type === 'truefalse') return step.answer ? 1 : 0
  return step.answer
}

export function correctLabel(step: QuestionStep): string {
  if (step.type === 'truefalse') return step.answer ? 'Die Aussage stimmt.' : 'Die Aussage stimmt nicht.'
  if (step.type === 'recall') return step.answer
  if (step.type === 'order') return step.items.join(' → ')
  if (step.type === 'sort') {
    return step.groups
      .map((group, g) => `${group}: ${step.items.filter((item) => item.group === g).map((item) => item.text).join(', ') || 'nichts'}`)
      .join('; ')
  }
  if (step.type === 'number') return withUnit(step.answer, step.unit)
  if (step.type === 'multi') return step.answers.map((i) => step.options[i]).join('; ')
  if (step.type === 'match') return step.pairs.map((pair) => `${pair.left} → ${pair.right}`).join('; ')
  if (step.type === 'estimate') {
    const [from, to] = estimateAccept(step)
    return `${withUnit(step.answer, step.unit)} (richtig gilt ${formatNumber(from)} bis ${withUnit(to, step.unit)})`
  }
  if (step.type === 'hotspot') return 'die markierte Stelle im Bild'
  if (step.type === 'case') return step.parts.map((part, i) => `${partLetter(i)}) ${correctLabel(part)}`).join(' ')
  return step.options[step.answer]
}

/** Teilfragen einer Fallstudie heißen a), b), c) … */
export function partLetter(index: number): string {
  return String.fromCharCode(97 + index)
}

/** Zuordnen: Gruppe je Eintrag (-1 = noch nicht einsortiert) */
export type Placement = number[]

/** Richtig ist eine Zuordnung nur, wenn jeder Eintrag in seiner Gruppe liegt */
export function sortCorrect(step: SortStep, placement: Placement): boolean {
  return step.items.every((item, i) => placement[i] === item.group)
}

/** Reihenfolge: richtig, wenn die gewählten Nummern genau 0, 1, 2 … sind */
export function orderCorrect(step: OrderStep, picked: number[]): boolean {
  return picked.length === step.items.length && picked.every((item, position) => item === position)
}

/**
 * Wie wahrscheinlich man die Frage durch bloßes Raten richtig hat (0–1).
 * Richtig geratene Antworten sollen den Wiederholungsabstand weniger verlängern.
 */
export function guessChance(step: QuestionStep): number {
  switch (step.type) {
    case 'recall':
    case 'order':
    case 'sort':
    case 'number':
    case 'match':
    case 'hotspot':
      return 0
    case 'truefalse':
      return 0.5
    case 'multi':
      // jede nicht leere Auswahl ist ein Rateversuch
      return 1 / (2 ** step.options.length - 1)
    case 'estimate': {
      const [from, to] = estimateAccept(step)
      return Math.max(0, estimatePosition(step, to) - estimatePosition(step, from))
    }
    case 'case':
      return step.parts.reduce((chance, part) => chance * guessChance(part), 1)
    default:
      return 1 / step.options.length
  }
}

/** Kurzer, stabiler Fingerabdruck einer Frage (FNV-1a) */
export function questionKey(step: QuestionStep): string {
  let hash = 0x811c9dc5
  for (const char of `${step.type}|${questionText(step)}`) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(36)
}

/** Schlüssel einer Frage im Lernstand */
export function cardKey(courseId: string, tileId: string, step: QuestionStep): string {
  return `${courseId}::${tileId}::${questionKey(step)}`
}

export function tileQuestions(tile: Tile): { step: QuestionStep; index: number }[] {
  return tile.steps.flatMap((step, index) => (isQuestion(step) ? [{ step, index }] : []))
}

/**
 * Schwerere Fragen einer Kachel bis zur Stufe `maxLevel`. Ihre Nummer zählt hinter
 * den Schritten weiter (erste schwere Frage = `steps.length`), so lassen sie sich in
 * einer Sitzung wie jede andere Frage ansprechen (siehe tileQuestionAt).
 */
export function advancedQuestions(tile: Tile, maxLevel: Level = 3): { step: QuestionStep; index: number }[] {
  return (tile.advanced ?? []).flatMap((step, i) =>
    (step.level ?? 2) <= maxLevel ? [{ step, index: tile.steps.length + i }] : [],
  )
}

/** Frage zu einer Nummer: zuerst die Schritte, dahinter die schwereren Fragen */
export function tileQuestionAt(tile: Tile, index: number): QuestionStep | undefined {
  const step = index < tile.steps.length ? tile.steps[index] : tile.advanced?.[index - tile.steps.length]
  return step && isQuestion(step) ? step : undefined
}

/** Stellen der Leseseiten einer Kachel (Nummern in `steps`) */
export function tilePages(tile: Tile): number[] {
  return tile.steps.flatMap((step, index) => (isQuestion(step) ? [] : [index]))
}

/**
 * Seite zum Nachlesen einer Frage: Fragen stehen hinter der Seite, die ihren
 * Inhalt erklärt, also die letzte Seite davor (sonst die erste der Kachel).
 * Ergebnis ist die Stelle in `tilePages(tile)`; undefined, wenn die Kachel keine Seite hat.
 */
export function sourcePage(tile: Tile, questionStep: number): number | undefined {
  const pages = tilePages(tile)
  if (pages.length === 0) return undefined
  const before = pages.filter((index) => index < questionStep).length
  return Math.max(0, before - 1)
}

/** Lesetempo beim Lernen (Wörter pro Minute) und Zeit je Frage – für die geschätzte Dauer einer Kachel */
export const STUDY_PACE = { wordsPerMinute: 180, secondsPerQuestion: 25 } as const

export function tileStats(tile: Tile) {
  const questions = tile.steps.filter(isQuestion).length
  let words = 0
  for (const step of tile.steps) {
    if (step.type === 'text') words += stripMarkup(step.text).split(/\s+/).filter(Boolean).length
  }
  const minutes = words / STUDY_PACE.wordsPerMinute + (questions * STUDY_PACE.secondsPerQuestion) / 60
  return { pages: tile.steps.length - questions, questions, words, minutes: Math.max(1, Math.round(minutes)) }
}

// ---------------------------------------------------------------------------
// Lernstand

export function tileState(learn: LearnState, courseId: string, tileId: string): TileState | undefined {
  return learn.tiles[courseId]?.[tileId]
}

export function tileStatus(learn: LearnState, courseId: string, tileId: string): 'new' | 'learning' | 'done' {
  return tileState(learn, courseId, tileId)?.status ?? 'new'
}

/**
 * Fragen einer fertigen Kachel ohne Gedächtnis-Stand: Sie kamen nach dem
 * Lernen neu dazu (Kachel ergänzt) oder ihr Text hat sich geändert. Sie
 * gelten erst als gelernt, wenn man die Kachel erneut lernt – sonst würde
 * „Wissen stärken“ nach Seiten fragen, die man nie gelesen hat.
 */
export function addedQuestions(learn: LearnState, courseId: string, tile: Tile): number {
  if (tileStatus(learn, courseId, tile.id) !== 'done') return 0
  return tileQuestions(tile).filter(({ step }) => !learn.cards[cardKey(courseId, tile.id, step)]).length
}

/** Kurs pausiert? Dann ist er auf der Karte grau und fehlt in „Schlau lernen“ und im allgemeinen „Wissen stärken“. */
export function isPaused(learn: LearnState, courseId: string): boolean {
  return learn.paused?.includes(courseId) ?? false
}

/** Die Kurse, die „Schlau lernen“ und das allgemeine „Wissen stärken“ berücksichtigen */
export function activeCourses(courses: Course[], learn: LearnState): Course[] {
  return learn.paused?.length ? courses.filter((course) => !isPaused(learn, course.id)) : courses
}

export function courseStats(course: Course, learn: LearnState) {
  const done = course.tiles.filter((tile) => tileStatus(learn, course.id, tile.id) === 'done').length
  const total = course.tiles.length
  return { done, total, percent: total > 0 ? Math.round((done / total) * 100) : 0 }
}

// ---------------------------------------------------------------------------
// Schwierigkeitsstufen

export const LEVEL_NAMES: Record<Level, string> = { 1: 'Grundlagen', 2: 'Anwenden', 3: 'Experte' }

/** Alle Kacheln des Kurses fertig? Erst dann lassen sich schwerere Fragen wählen. */
export function courseComplete(course: Course, learn: LearnState): boolean {
  return course.tiles.length > 0 && course.tiles.every((tile) => tileStatus(learn, course.id, tile.id) === 'done')
}

/** Hat der Kurs schwerere Fragen (bis zur Stufe `level`)? */
export function hasAdvanced(course: Course, level: Level = 3): boolean {
  return course.tiles.some((tile) => advancedQuestions(tile, level).length > 0)
}

/**
 * Gewählte Stufe eines Kurses. Sie gilt auch dann weiter, wenn der Kurs später neue
 * Kacheln bekommt: Schon beantwortete schwere Fragen bleiben in der Wiederholung.
 */
export function chosenLevel(learn: LearnState, courseId: string): Level {
  return learn.levels?.[courseId] ?? 1
}

/** Lässt sich die Stufe gerade wählen? (Kurs fertig oder schon eine Stufe gewählt) */
export function levelChoosable(course: Course, learn: LearnState): boolean {
  return hasAdvanced(course) && (courseComplete(course, learn) || chosenLevel(learn, course.id) > 1)
}

/** Fragen einer Kachel, die zur gewählten Stufe gehören: die normalen und die schwereren bis zur Stufe */
export function levelQuestions(courseId: string, tile: Tile, learn: LearnState): { step: QuestionStep; index: number }[] {
  return [...tileQuestions(tile), ...advancedQuestions(tile, chosenLevel(learn, courseId))]
}

/**
 * Schwerere Fragen der gewählten Stufe, die noch nie drankamen. Neue kommen nur dazu,
 * solange alle Kacheln des Kurses fertig sind.
 */
export function newAdvanced(course: Course, learn: LearnState): { tile: Tile; step: QuestionStep; index: number }[] {
  if (!courseComplete(course, learn)) return []
  return course.tiles.flatMap((tile) =>
    advancedQuestions(tile, chosenLevel(learn, course.id))
      .filter(({ step }) => !learn.cards[cardKey(course.id, tile.id, step)])
      .map((question) => ({ tile, ...question })),
  )
}

/** Nächste Kachel zum Lernen: zuerst eine angefangene, sonst die erste neue */
export function nextTile(course: Course, learn: LearnState): Tile | undefined {
  return (
    course.tiles.find((tile) => tileStatus(learn, course.id, tile.id) === 'learning') ??
    course.tiles.find((tile) => tileStatus(learn, course.id, tile.id) === 'new')
  )
}

/** „2 h 15 min“, „12 min“, „< 1 min“ */
export function formatStudyTime(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return ms > 0 ? '< 1 min' : '0 min'
  const hours = Math.floor(minutes / 60)
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`
}
