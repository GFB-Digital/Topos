// Ablauf einer Lernsitzung (Kachel lernen, nur lesen oder wiederholen).
// Falsch beantwortete Fragen werden hinten angehängt und kommen so lange
// wieder, bis sie richtig beantwortet sind. Reine Funktionen → session.test.ts.

import { cardKey, tileQuestionAt } from './model.ts'
import { isQuestion, type Course, type QuestionStep, type Tile } from './types.ts'

interface Base {
  courseId: string
  tileId: string
}

export type SessionItem =
  | (Base & { kind: 'intro' })
  | (Base & { kind: 'page'; step: number })
  | (Base & { kind: 'question'; step: number; retry: boolean; variant?: number; recall?: boolean })
  | (Base & { kind: 'recap' })

/** learn = erstes Lernen, read = nur Seiten, relearn = fertige Kachel erneut lernen (zählt als Wiederholung) */
export type TileMode = 'learn' | 'read' | 'relearn'

/** Schritte einer Kachel: Einleitung, Seiten und Fragen in Reihenfolge, Rückblick */
export function tileItems(courseId: string, tile: Tile, mode: TileMode): SessionItem[] {
  const base = { courseId, tileId: tile.id }
  const items: SessionItem[] = []
  if (tile.intro?.length) items.push({ ...base, kind: 'intro' })
  tile.steps.forEach((step, index) => {
    if (!isQuestion(step)) items.push({ ...base, kind: 'page', step: index })
    else if (mode !== 'read') items.push({ ...base, kind: 'question', step: index, retry: false })
  })
  if (tile.recap?.length) items.push({ ...base, kind: 'recap' })
  return items
}

export interface QuestionRef extends Base {
  step: number
  /** Wie die Frage gezeigt wird (siehe variants.ts); ohne Angabe: Hauptfrage */
  variant?: number
  recall?: boolean
}

export function reviewItems(refs: QuestionRef[]): SessionItem[] {
  return refs.map(({ courseId, tileId, step, variant, recall }) => ({ courseId, tileId, step, variant, recall, kind: 'question', retry: false }))
}

export interface SessionState {
  items: SessionItem[]
  index: number
  /** weitester bisher erreichter Schritt (nach dem Zurückblättern) */
  furthest: number
  /** Ergebnis beim ersten Versuch je Frage (Schlüssel siehe cardKey) */
  firstTry: Record<string, boolean>
}

export function startSession(items: SessionItem[]): SessionState {
  return { items, index: 0, furthest: 0, firstTry: {} }
}

/**
 * Antwort auf die aktuelle Frage einrechnen; falsch → hinten erneut anhängen.
 * In einer Prüfung (`retry` = false) kommt jede Frage genau einmal.
 */
export function answer(state: SessionState, key: string, correct: boolean, retry = true): SessionState {
  const item = state.items[state.index]
  if (!item || item.kind !== 'question') return state
  const firstTry = key in state.firstTry ? state.firstTry : { ...state.firstTry, [key]: correct }
  const items = correct || !retry ? state.items : [...state.items, { ...item, retry: true }]
  return { ...state, items, firstTry }
}

export function advance(state: SessionState): SessionState {
  const index = Math.min(state.items.length, state.index + 1)
  return { ...state, index, furthest: Math.max(state.furthest, index) }
}

/** Zurückblättern geht, solange die Sitzung läuft und es einen vorherigen Schritt gibt */
export function canGoBack(state: SessionState): boolean {
  return state.index > 0 && !isFinished(state)
}

/** Einen Schritt zurück – nur zum Ansehen, beantwortete Fragen bleiben gewertet */
export function back(state: SessionState): SessionState {
  return canGoBack(state) ? { ...state, index: state.index - 1 } : state
}

/** Nach dem Zurückblättern: Wischen nach vorn führt wieder bis zum weitesten Schritt */
export function canGoForward(state: SessionState): boolean {
  return state.index < state.furthest && !isFinished(state)
}

/** Ist der aktuelle Schritt schon einmal erledigt worden (also nur zum Ansehen)? */
export function isRevisit(state: SessionState): boolean {
  return state.index < state.furthest
}

export function isFinished(state: SessionState): boolean {
  return state.index >= state.items.length
}

/** Noch offene Wiederholungen (angehängt, aber noch nicht dran gewesen) */
export function pendingRetries(state: SessionState): number {
  return state.items.slice(state.furthest + 1).filter((item) => item.kind === 'question' && item.retry).length
}

export function firstTryStats(state: SessionState) {
  const values = Object.values(state.firstTry)
  return { correct: values.filter(Boolean).length, total: values.length }
}

/** Frage zu einem Sitzungsschritt nachschlagen */
export function lookupQuestion(
  courses: Course[],
  ref: Base & { step: number },
): { course: Course; tile: Tile; step: QuestionStep; key: string } | null {
  const course = courses.find((c) => c.id === ref.courseId)
  const tile = course?.tiles.find((t) => t.id === ref.tileId)
  const step = tile && tileQuestionAt(tile, ref.step)
  if (!course || !tile || !step) return null
  return { course, tile, step, key: cardKey(course.id, tile.id, step) }
}
