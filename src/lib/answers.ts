// Auswertung der Fragetypen mit eigener Eingabe: Zahl eintippen, mehrere richtige,
// Paare verbinden, Schätzen, Bild antippen. Reine Funktionen → answers.test.ts.
//
// Während man antwortet, hält die Fragekarte einen Entwurf (`Draft`). „Prüfen“ geht,
// sobald er vollständig ist (`draftReady`), gewertet wird er mit `draftCorrect`.

import type { EstimateStep, HotspotArea, MatchStep, MultiStep, NumberStep, QuestionStep } from './types.ts'

// ---------------------------------------------------------------------------
// Zahlen

/**
 * Eingetippte Zahl lesen: „12,5“, „12.5“, „1.234,5“, „1 234,5“, „−3“, „2,5e3“.
 * Mit Komma gilt der Punkt als Tausendertrenner, sonst als Dezimalpunkt.
 * null, wenn es keine Zahl ist.
 */
export function parseNumber(input: string): number | null {
  let text = input.trim().replace(/[\s  ']/g, '').replace(/[−–]/g, '-')
  if (text === '') return null
  if (text.includes(',')) text = text.replace(/\./g, '').replace(',', '.')
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(text)) return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

/** Vorzeichen der Eingabe wechseln: „7“ → „−7“ → „7“ (Minus als U+2212, wie im Kurstext) */
export function toggleSign(text: string): string {
  const trimmed = text.trim()
  return /^[-−–]/.test(trimmed) ? trimmed.slice(1) : `−${trimmed}`
}

/** Zahl auf Deutsch, ohne unnötige Nachkommastellen: 1.234,5 */
export function formatNumber(value: number, maxDigits = 6): string {
  return value.toLocaleString('de-DE', { maximumFractionDigits: maxDigits })
}

/** Zahl mit Einheit: „12,5 mm“ */
export function withUnit(value: number, unit?: string): string {
  return unit ? `${formatNumber(value)} ${unit}` : formatNumber(value)
}

/** Erlaubte Abweichung: angegeben oder 1 % der Antwort */
export function numberTolerance(step: Pick<NumberStep, 'answer' | 'tolerance'>): number {
  return step.tolerance ?? Math.abs(step.answer) * 0.01
}

export function numberCorrect(step: Pick<NumberStep, 'answer' | 'tolerance'>, value: number): boolean {
  // winziger Zuschlag gegen Rundungsfehler beim Rechnen mit Kommazahlen
  const slack = 1e-9 * Math.max(1, Math.abs(step.answer))
  return Math.abs(value - step.answer) <= numberTolerance(step) + slack
}

// ---------------------------------------------------------------------------
// Mehrere richtige, Paare verbinden

export function multiCorrect(step: Pick<MultiStep, 'answers'>, chosen: number[]): boolean {
  const right = new Set(step.answers)
  return chosen.length === right.size && chosen.every((option) => right.has(option))
}

/** `assign[links]` = Nummer des Paares, dessen rechter Teil dort liegt (−1 = frei) */
export function matchCorrect(step: Pick<MatchStep, 'pairs'>, assign: number[]): boolean {
  return assign.length === step.pairs.length && assign.every((pair, left) => pair === left)
}

// ---------------------------------------------------------------------------
// Schätzen

/** Stelle eines Werts auf dem Schieberegler (0 = min, 1 = max) */
export function estimatePosition(step: Pick<EstimateStep, 'min' | 'max' | 'log'>, value: number): number {
  const clamped = Math.min(step.max, Math.max(step.min, value))
  const position = step.log
    ? Math.log(clamped / step.min) / Math.log(step.max / step.min)
    : (clamped - step.min) / (step.max - step.min)
  return Number.isFinite(position) ? position : 0
}

/** Wert zu einer Stelle, auf drei gültige Ziffern gerundet (so wird er angezeigt und gewertet) */
export function estimateValue(step: Pick<EstimateStep, 'min' | 'max' | 'log'>, position: number): number {
  const p = Math.min(1, Math.max(0, position))
  const raw = step.log ? step.min * (step.max / step.min) ** p : step.min + p * (step.max - step.min)
  return roundSignificant(raw, 3)
}

export function roundSignificant(value: number, digits: number): number {
  if (value === 0 || !Number.isFinite(value)) return value
  const magnitude = Math.floor(Math.log10(Math.abs(value)))
  const factor = 10 ** (digits - 1 - magnitude)
  return Math.round(value * factor) / factor
}

/** Bereich, der als richtig gilt: angegeben oder ±5 % der Skala um die Antwort */
export function estimateAccept(step: Pick<EstimateStep, 'min' | 'max' | 'log' | 'answer' | 'accept'>): [number, number] {
  if (step.accept) return step.accept
  const at = estimatePosition(step, step.answer)
  return [estimateValue(step, at - 0.05), estimateValue(step, at + 0.05)]
}

export function estimateCorrect(step: EstimateStep, value: number): boolean {
  const [from, to] = estimateAccept(step)
  return value >= from && value <= to
}

// ---------------------------------------------------------------------------
// Bild antippen

/** Getippte Stelle in Prozent der Bildbreite (x) und -höhe (y); `ratio` = Höhe / Breite des Bildes */
export interface HotspotPoint {
  x: number
  y: number
  ratio: number
}

/** Liegt der Punkt im Kreis? Der Radius zählt in Prozent der Bildbreite, auch nach unten. */
export function hotspotCorrect(area: HotspotArea, point: HotspotPoint): boolean {
  const dx = point.x - area.x
  const dy = (point.y - area.y) * point.ratio
  return Math.hypot(dx, dy) <= area.r
}

// ---------------------------------------------------------------------------
// Entwurf während des Antwortens

export type Draft =
  | { kind: 'number'; text: string }
  | { kind: 'multi'; chosen: number[] }
  /** active = Zeile links, in die das nächste angetippte Kärtchen kommt */
  | { kind: 'match'; assign: number[]; active: number }
  | { kind: 'estimate'; position: number; moved: boolean }
  | { kind: 'hotspot'; point: HotspotPoint | null }

export function initialDraft(step: QuestionStep): Draft | null {
  switch (step.type) {
    case 'number':
      return { kind: 'number', text: '' }
    case 'multi':
      return { kind: 'multi', chosen: [] }
    case 'match':
      return { kind: 'match', assign: step.pairs.map(() => -1), active: 0 }
    case 'estimate':
      return { kind: 'estimate', position: 0.5, moved: false }
    case 'hotspot':
      return { kind: 'hotspot', point: null }
    default:
      return null
  }
}

/** Ist der Entwurf vollständig, sodass man prüfen kann? */
export function draftReady(step: QuestionStep, draft: Draft | null): boolean {
  if (!draft) return false
  switch (draft.kind) {
    case 'number':
      return parseNumber(draft.text) !== null
    case 'multi':
      return draft.chosen.length > 0
    case 'match':
      return step.type === 'match' && draft.assign.every((pair) => pair >= 0)
    case 'estimate':
      return draft.moved
    case 'hotspot':
      return draft.point !== null
  }
}

export function draftCorrect(step: QuestionStep, draft: Draft | null): boolean {
  if (!draft || !draftReady(step, draft)) return false
  if (step.type === 'number' && draft.kind === 'number') return numberCorrect(step, parseNumber(draft.text)!)
  if (step.type === 'multi' && draft.kind === 'multi') return multiCorrect(step, draft.chosen)
  if (step.type === 'match' && draft.kind === 'match') return matchCorrect(step, draft.assign)
  if (step.type === 'estimate' && draft.kind === 'estimate') return estimateCorrect(step, estimateValue(step, draft.position))
  if (step.type === 'hotspot' && draft.kind === 'hotspot') return hotspotCorrect(step.area, draft.point!)
  return false
}

/** Paare verbinden: Kärtchen in die aktive Zeile legen, danach die nächste freie Zeile aktiv */
export function matchPlace(draft: Extract<Draft, { kind: 'match' }>, pair: number): Extract<Draft, { kind: 'match' }> {
  if (draft.assign.includes(pair)) return draft
  const assign = draft.assign.map((p, left) => (left === draft.active ? pair : p))
  const nextFree = assign.findIndex((p, left) => p === -1 && left > draft.active)
  const active = nextFree >= 0 ? nextFree : Math.max(0, assign.indexOf(-1))
  return { kind: 'match', assign, active }
}

/** Paare verbinden: Zeile antippen = sie wird aktiv; war sie belegt, kommt ihr Kärtchen zurück */
export function matchSelect(draft: Extract<Draft, { kind: 'match' }>, left: number): Extract<Draft, { kind: 'match' }> {
  return { kind: 'match', assign: draft.assign.map((p, i) => (i === left ? -1 : p)), active: left }
}
