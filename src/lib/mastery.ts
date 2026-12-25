// Beherrschung einer Kachel: Wie fest sitzt, was man in ihr gelernt hat?
//
// Grundlage ist der Gedächtnis-Stand der Fragen (srs.ts). Es gibt bewusst kein
// zweites Bewertungssystem: Der Wert einer Frage ist ihre Stelle auf der Skala
// der Gedächtnis-Prognose („Gefahr … 5 Jahre+“), gerechnet direkt nach der
// letzten Wiederholung. Er wächst also mit jeder richtigen Wiederholung und
// sinkt nur nach Fehlern – nicht von selbst mit der Zeit. Ob gerade eine
// Wiederholung ansteht, ist eine eigene Angabe (`due`).
// Reine Funktionen → mastery.test.ts.

import { advancedQuestions, cardKey, learnableQuestions, tileStatus } from './model.ts'
import { SRS, daysUntilForgetting, isAtRisk, prognosisPosition } from './srs.ts'
import type { CardState, Course, LearnState, Level, QuestionStep, Tile } from './types.ts'

/** Wie fest eine Frage sitzt (0–1) */
export function cardStrength(card: Pick<CardState, 's' | 'last'>): number {
  return prognosisPosition(daysUntilForgetting(card as CardState, card.last))
}

/** Kacheln ohne Fragen lassen sich nicht prüfen – sie zählen wie frisch gelernt */
const UNTESTED = cardStrength({ s: SRS.firstCorrect, last: 0 })

export interface TileMastery {
  status: 'new' | 'learning' | 'done'
  /** 0 = noch nicht gelernt, 1 = sitzt auf Jahre */
  mastery: number
  /** mindestens eine Frage droht vergessen zu werden */
  due: boolean
}

export function tileMastery(course: Pick<Course, 'id'>, tile: Tile, learn: LearnState, now: number): TileMastery {
  const status = tileStatus(learn, course.id, tile.id)
  if (status !== 'done') return { status, mastery: 0, due: false }
  // Schwerere Fragen zählen mit, sobald sie einmal beantwortet sind
  const cards = learnableQuestions(course.id, tile, learn)
    .map(({ step }) => learn.cards[cardKey(course.id, tile.id, step)])
    .filter((card): card is CardState => card !== undefined)
  if (cards.length === 0) return { status, mastery: UNTESTED, due: false }
  const mastery = cards.reduce((sum, card) => sum + cardStrength(card), 0) / cards.length
  return { status, mastery, due: cards.some((card) => isAtRisk(card, now)) }
}

export type MasteryLevel = 'new' | 'learning' | 'fresh' | 'solid' | 'secure'

/** Ab hier gilt eine Kachel als gefestigt bzw. langfristig sicher */
export const LEVELS = { solid: 0.3, secure: 0.7 } as const

export function masteryLevel(state: TileMastery): MasteryLevel {
  if (state.status !== 'done') return state.status
  if (state.mastery >= LEVELS.secure) return 'secure'
  return state.mastery >= LEVELS.solid ? 'solid' : 'fresh'
}

export const LEVEL_LABEL: Record<MasteryLevel, string> = {
  new: 'Neu',
  learning: 'Angefangen',
  fresh: 'Frisch gelernt',
  solid: 'Gefestigt',
  secure: 'Sitzt langfristig',
}

/** Beherrschung eines ganzen Kurses (Mittel über alle Kacheln, ungelernte zählen 0) */
export function courseMastery(course: Course, learn: LearnState, now: number): number {
  if (course.tiles.length === 0) return 0
  return course.tiles.reduce((sum, tile) => sum + tileMastery(course, tile, learn, now).mastery, 0) / course.tiles.length
}

// ---------------------------------------------------------------------------
// Schwierigkeit wächst mit dem Können (seit 25.12.2026)

/**
 * Ab welcher Beherrschung einer Kachel schwerere Fragen dazukommen.
 * Anwenden ab „Gefestigt“ (nach etwa ein bis zwei richtigen Wiederholungen),
 * Experte ab 0,5 (das Wissen hält gut drei Monate). „Sitzt langfristig“ (0,7)
 * wäre für Experte zu spät: Das erreicht man erst nach Monaten.
 */
export const UNLOCK = { apply: LEVELS.solid, expert: 0.5 } as const

/** Bis zu welcher Stufe die schweren Fragen einer Kachel gerade freigeschaltet sind */
export function unlockedLevel(course: Pick<Course, 'id'>, tile: Tile, learn: LearnState): Level {
  // Die Beherrschung hängt nicht vom Zeitpunkt ab, nur „due“ – deshalb reicht 0
  const { status, mastery } = tileMastery(course, tile, learn, 0)
  if (status !== 'done') return 1
  return mastery >= UNLOCK.expert ? 3 : mastery >= UNLOCK.apply ? 2 : 1
}

/**
 * Schwerere Fragen, die freigeschaltet sind und noch nie drankamen. Sitzt eine
 * Kachel nach Fehlern wieder schwächer, kommen dort vorerst keine neuen dazu.
 */
export function newAdvanced(course: Course, learn: LearnState): { tile: Tile; step: QuestionStep; index: number }[] {
  return course.tiles.flatMap((tile) => {
    const level = unlockedLevel(course, tile, learn)
    if (level === 1) return []
    return advancedQuestions(tile, level)
      .filter(({ step }) => !learn.cards[cardKey(course.id, tile.id, step)])
      .map((question) => ({ tile, ...question }))
  })
}

/** Fragen einer Kachel für eine Prüfung: die normalen, die schon beantworteten schweren und die freigeschalteten */
export function examQuestions(course: Course, tile: Tile, learn: LearnState): { step: QuestionStep; index: number }[] {
  const level = unlockedLevel(course, tile, learn)
  const known = learnableQuestions(course.id, tile, learn)
  const seen = new Set(known.map(({ index }) => index))
  const unlocked = level === 1 ? [] : advancedQuestions(tile, level).filter(({ index }) => !seen.has(index))
  return [...known, ...unlocked]
}
