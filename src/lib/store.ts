// Zentraler App-Zustand: Kurse, Lernstand, Einstellungen.
// Wird beim Start aus dem Gerätespeicher geladen; jede Änderung wird sofort
// gespeichert. Komponenten lesen ihn mit useAppState().

import { useSyncExternalStore } from 'react'
import { SAMPLE_COURSE } from '../content/sample-course.ts'
import { STUDY_FILE } from '../content/study.ts'
import { MOVED_TILES, WEBDESIGN_COURSE, WWW_COURSE } from '../content/webdesign/index.ts'
import { applyTileMoves } from './moves.ts'
import { getItem, getStorageMode, removeItem, setItem, type StorageMode } from './db.ts'
import { parseCourses, validateCourses } from './importer.ts'
import { cardKey, tileQuestions } from './model.ts'
import { isRecord, sanitizeLearn, sanitizeSettings } from './sanitize.ts'
import { newCard, reviewCard } from './srs.ts'
import { dayKey } from './streak.ts'
import { normalizePassword, openText, VaultError } from './vault.ts'
import {
  DEFAULT_SETTINGS,
  EMPTY_LEARN,
  type Course,
  type DayActivity,
  type LearnState,
  type Level,
  type Settings,
} from './types.ts'

/** Fest eingebaute Kurse – können durch einen Import ersetzt, aber nicht gelöscht werden */
export const BUILTIN_COURSES: Course[] = [SAMPLE_COURSE, WEBDESIGN_COURSE, WWW_COURSE]

const KEYS = {
  courses: 'courses',
  learn: 'learn',
  settings: 'settings',
  /** Freigeschaltete Studienkurse: { version, password, courses } */
  study: 'study',
  /** Fortschritt im alten Format (bis Phase 6) */
  legacyProgress: 'progress',
} as const

export interface AppState {
  loaded: boolean
  storage: StorageMode
  /** Selbst importierte Kurse */
  importedCourses: Course[]
  /** Studienkurse, freigeschaltet mit Passwort (siehe vault.ts) */
  studyCourses: Course[]
  studyUnlocked: boolean
  /** Alle Kurse in Anzeigereihenfolge (eingebaute + Studienkurse + importierte) */
  courses: Course[]
  learn: LearnState
  settings: Settings
}

let state: AppState = {
  loaded: false,
  storage: 'device',
  importedCourses: [],
  studyCourses: [],
  studyUnlocked: false,
  courses: BUILTIN_COURSES,
  learn: EMPTY_LEARN,
  settings: DEFAULT_SETTINGS,
}

const listeners = new Set<() => void>()

function setState(patch: Partial<AppState>) {
  const next = { ...state, ...patch }
  if (patch.importedCourses || patch.studyCourses) next.courses = combineCourses(next.importedCourses, next.studyCourses)
  next.storage = getStorageMode()
  state = next
  listeners.forEach((listener) => listener())
}

/** Ein importierter Kurs mit gleicher ID ersetzt einen eingebauten oder einen Studienkurs */
function combineCourses(imported: Course[], study: Course[]): Course[] {
  const own = [...BUILTIN_COURSES, ...study].filter((b) => !imported.some((c) => c.id === b.id))
  return [...own, ...imported]
}

/** Gespeicherte Kurse lesen; ältere („lessons“) werden dabei umgewandelt */
function loadCourses(stored: unknown): { courses: Course[]; converted: boolean } {
  if (!Array.isArray(stored)) return { courses: [], converted: false }
  const courses: Course[] = []
  let converted = false
  for (const raw of stored) {
    if (isRecord(raw) && 'lessons' in raw) converted = true
    const result = validateCourses(raw)
    if (result.ok) courses.push(...result.courses)
    else console.warn('Topos: gespeicherter Kurs konnte nicht gelesen werden', result.errors)
  }
  return { courses, converted }
}

/** Fortschritt aus dem alten Format: erledigte Lektionen → gelernte Kacheln */
function migrateLegacyProgress(stored: unknown, courses: Course[]): LearnState {
  const learn: LearnState = { ...EMPTY_LEARN, tiles: {}, cards: {}, days: {} }
  if (!isRecord(stored)) return learn
  for (const course of courses) {
    const lessons = stored[course.id]
    if (!isRecord(lessons)) continue
    for (const tile of course.tiles) {
      const result = lessons[tile.id]
      if (!isRecord(result)) continue
      const at = typeof result.completedAt === 'number' ? result.completedAt : Date.now()
      const correct = Number(result.correct) || 0
      const total = Number(result.total) || 0
      learn.tiles[course.id] = {
        ...learn.tiles[course.id],
        [tile.id]: { status: 'done', startedAt: at, completedAt: at, firstTry: { correct, total } },
      }
      for (const { step } of tileQuestions(tile)) {
        learn.cards[cardKey(course.id, tile.id, step)] = newCard(correct === total, at)
      }
      // Der damalige Abschluss zählt als Lerntag
      const day = learn.days[dayKey(at)] ?? { tiles: 0, reviews: 0, ms: 0 }
      learn.days[dayKey(at)] = { ...day, tiles: day.tiles + 1 }
    }
  }
  return learn
}

// ---------------------------------------------------------------------------
// Laden

export async function loadAppState() {
  const [storedCourses, storedLearn, storedSettings, legacy, storedStudy] = await Promise.all([
    getItem<unknown>(KEYS.courses),
    getItem<unknown>(KEYS.learn),
    getItem<unknown>(KEYS.settings),
    getItem<unknown>(KEYS.legacyProgress),
    getItem<unknown>(KEYS.study),
  ])
  const study = readStudy(storedStudy)

  const { courses: imported, converted } = loadCourses(storedCourses)
  let learn = sanitizeLearn(storedLearn)
  const migrate = !learn && legacy !== undefined
  if (!learn) learn = migrate ? migrateLegacyProgress(legacy, combineCourses(imported, [])) : EMPTY_LEARN
  // Kacheln, die in einen anderen eingebauten Kurs umgezogen sind, nehmen ihren Lernstand mit
  const moved = applyTileMoves(learn, MOVED_TILES)
  learn = moved.learn

  setState({
    loaded: true,
    importedCourses: imported,
    studyCourses: study?.courses ?? [],
    studyUnlocked: study !== null,
    learn,
    settings: sanitizeSettings(storedSettings),
  })

  // Neue Version der Studienkurse mit dem App-Update gekommen → im Hintergrund freischalten
  if (study && study.version !== STUDY_FILE.version) void refreshStudy(study.password)

  // Umgewandeltes gleich im neuen Format sichern
  if (converted) await persist(KEYS.courses, imported)
  if (migrate) {
    await persist(KEYS.learn, learn)
    await removeItem(KEYS.legacyProgress)
  } else if (moved.changed) {
    await persist(KEYS.learn, learn)
  }
}

// ---------------------------------------------------------------------------
// Ändern

async function persist(key: string, value: unknown) {
  await setItem(key, value)
  // Falls das Speichern gerade auf den Arbeitsspeicher umgeschaltet hat → anzeigen
  if (getStorageMode() !== state.storage) setState({})
}

function updateLearn(change: (learn: LearnState) => LearnState) {
  const learn = change(state.learn)
  setState({ learn })
  return persist(KEYS.learn, learn)
}

function addToDay(learn: LearnState, now: number, patch: Partial<DayActivity>): LearnState['days'] {
  const key = dayKey(now)
  const day = learn.days[key] ?? { tiles: 0, reviews: 0, ms: 0 }
  return {
    ...learn.days,
    [key]: {
      tiles: day.tiles + (patch.tiles ?? 0),
      reviews: day.reviews + (patch.reviews ?? 0),
      ms: day.ms + (patch.ms ?? 0),
    },
  }
}

/** Kachel begonnen (zählt als „gerade am Lernen“) */
export function startTile(courseId: string, tileId: string) {
  const current = state.learn.tiles[courseId]?.[tileId]
  if (current) return Promise.resolve()
  return updateLearn((learn) => ({
    ...learn,
    lastCourseId: courseId,
    tiles: { ...learn.tiles, [courseId]: { ...learn.tiles[courseId], [tileId]: { status: 'learning', startedAt: Date.now() } } },
  }))
}

/**
 * Kachel abgeschlossen. `firstTry` enthält je Frage, ob sie beim ersten
 * Versuch richtig war – daraus entsteht der Start-Gedächtnisstand.
 */
export function finishTile(courseId: string, tileId: string, firstTry: Record<string, boolean>, ms: number) {
  const now = Date.now()
  return updateLearn((learn) => {
    const cards = { ...learn.cards }
    const results = Object.entries(firstTry)
    for (const [key, correct] of results) {
      if (!cards[key]) cards[key] = newCard(correct, now)
    }
    const correct = results.filter(([, ok]) => ok).length
    const previous = learn.tiles[courseId]?.[tileId]
    return {
      ...learn,
      cards,
      lastCourseId: courseId,
      tiles: {
        ...learn.tiles,
        [courseId]: {
          ...learn.tiles[courseId],
          [tileId]: {
            status: 'done',
            startedAt: previous?.startedAt ?? now,
            completedAt: now,
            firstTry: { correct, total: results.length },
          },
        },
      },
      days: addToDay(learn, now, { tiles: 1, ms }),
      courseMs: { ...learn.courseMs, [courseId]: (learn.courseMs[courseId] ?? 0) + ms },
      answers: { total: learn.answers.total + results.length, correct: learn.answers.correct + correct },
    }
  })
}

export interface ReviewResult {
  key: string
  courseId: string
  correct: boolean
  /** Ratewahrscheinlichkeit der Frage (siehe guessChance) */
  guess?: number
  /** Die Kachel der Frage ist gelernt → fehlt ihr Gedächtnis-Stand, wird er angelegt */
  learned?: boolean
  /** gezeigte Variante (0 = Hauptfrage), damit beim nächsten Mal die nächste kommt */
  variant?: number
}

/**
 * Ergebnis einer Wiederholungsrunde oder Prüfung (nur erste Versuche zählen).
 * - `complete`: Runde zu Ende gebracht → zählt als Lerntag. Abgebrochene Runden
 *   speichern ihre Antworten trotzdem.
 * - `examOf`: Kurs, dessen Prüfung das war → Ergebnis wird am Kurs vermerkt.
 */
export function finishReview(results: ReviewResult[], ms: number, options: { complete?: boolean; examOf?: string } = {}) {
  const { complete = true, examOf } = options
  if (results.length === 0) return Promise.resolve()
  const now = Date.now()
  return updateLearn((learn) => {
    const cards = { ...learn.cards }
    for (const { key, correct, guess, learned, variant } of results) {
      if (cards[key]) cards[key] = reviewCard(cards[key], correct, now, guess)
      else if (learned) cards[key] = newCard(correct, now)
      if (cards[key] && variant !== undefined) cards[key] = { ...cards[key], v: variant }
    }
    // Lernzeit gleichmäßig auf die beteiligten Kurse verteilen
    const courseMs = { ...learn.courseMs }
    const share = results.length > 0 ? ms / results.length : 0
    for (const { courseId } of results) courseMs[courseId] = (courseMs[courseId] ?? 0) + share
    const correct = results.filter((r) => r.correct).length
    return {
      ...learn,
      cards,
      courseMs,
      days: addToDay(learn, now, { reviews: complete ? 1 : 0, ms }),
      answers: { total: learn.answers.total + results.length, correct: learn.answers.correct + correct },
      exams: examOf && complete ? { ...learn.exams, [examOf]: { at: now, correct, total: results.length } } : learn.exams,
    }
  })
}

/** Prüfungstermin eines Kurses setzen („JJJJ-MM-TT“) oder löschen (null) */
export function setExamDate(courseId: string, date: string | null) {
  return updateLearn((learn) => {
    const examDates = { ...learn.examDates }
    if (date) examDates[courseId] = date
    else delete examDates[courseId]
    return { ...learn, examDates }
  })
}

/** Lesezeit ohne Fragen (zählt zur Lernzeit, gibt aber keinen Stempel) */
export function addReadingTime(courseId: string, ms: number) {
  if (ms <= 0) return Promise.resolve()
  const now = Date.now()
  return updateLearn((learn) => ({
    ...learn,
    days: addToDay(learn, now, { ms }),
    courseMs: { ...learn.courseMs, [courseId]: (learn.courseMs[courseId] ?? 0) + ms },
  }))
}

function withoutCards(cards: LearnState['cards'], prefix: string): LearnState['cards'] {
  return Object.fromEntries(Object.entries(cards).filter(([key]) => !key.startsWith(prefix)))
}

/** Kachel zurücksetzen: wieder „neu“, Gedächtnis-Stand ihrer Fragen gelöscht */
export function resetTile(courseId: string, tileId: string) {
  return updateLearn((learn) => {
    const tiles = { ...learn.tiles[courseId] }
    delete tiles[tileId]
    return {
      ...learn,
      tiles: { ...learn.tiles, [courseId]: tiles },
      cards: withoutCards(learn.cards, `${courseId}::${tileId}::`),
    }
  })
}

/** Gesamten Lernfortschritt zurücksetzen – Lerntage, Lernzeit und Prüfungstermine bleiben */
export function resetProgress() {
  return updateLearn((learn) => ({ ...learn, tiles: {}, cards: {}, exams: {}, levels: {} }))
}

/** Schwierigkeit eines Kurses wählen (1 = Grundlagen, 2 = Anwenden, 3 = Experte) */
export function setCourseLevel(courseId: string, level: Level) {
  return updateLearn((learn) => {
    const levels = { ...learn.levels }
    if (level > 1) levels[courseId] = level
    else delete levels[courseId]
    return { ...learn, levels }
  })
}

/** Kurs pausieren oder fortsetzen. Der Lernstand bleibt; auch „Fortschritt zurücksetzen“ hebt die Pause nicht auf. */
export function setCoursePaused(courseId: string, paused: boolean) {
  return updateLearn((learn) => {
    const rest = (learn.paused ?? []).filter((id) => id !== courseId)
    return { ...learn, paused: paused ? [...rest, courseId] : rest }
  })
}

/** Kurse hinzufügen; ein Kurs mit gleicher ID ersetzt den vorhandenen an seiner Stelle */
export async function importCourses(courses: Course[]) {
  const imported = [...state.importedCourses]
  for (const course of courses) {
    const index = imported.findIndex((c) => c.id === course.id)
    if (index >= 0) imported[index] = course
    else imported.push(course)
  }
  setState({ importedCourses: imported })
  await persist(KEYS.courses, imported)
}

/** Importierten Kurs samt Lernstand entfernen */
export async function deleteCourse(courseId: string) {
  const importedCourses = state.importedCourses.filter((c) => c.id !== courseId)
  setState({ importedCourses })
  await persist(KEYS.courses, importedCourses)
  await updateLearn((learn) => {
    const tiles = { ...learn.tiles }
    delete tiles[courseId]
    const courseMs = { ...learn.courseMs }
    delete courseMs[courseId]
    const examDates = { ...learn.examDates }
    delete examDates[courseId]
    const exams = { ...learn.exams }
    delete exams[courseId]
    const levels = { ...learn.levels }
    delete levels[courseId]
    const paused = (learn.paused ?? []).filter((id) => id !== courseId)
    return { ...learn, tiles, courseMs, examDates, exams, levels, paused, cards: withoutCards(learn.cards, `${courseId}::`) }
  })
}

/** Sicherung einspielen: ersetzt importierte Kurse, Lernstand und Einstellungen */
export async function restoreBackup(data: { courses: Course[]; learn: LearnState; settings: Settings }) {
  // Eine ältere Sicherung kennt umgezogene Kacheln noch unter dem alten Kurs
  const learn = applyTileMoves(data.learn, MOVED_TILES).learn
  // Alte importierte Fassungen der Studienkurse sollen die freigeschalteten nicht verdecken
  const courses = withoutStudyIds(data.courses, state.studyCourses)
  setState({ importedCourses: courses, learn, settings: data.settings })
  await persist(KEYS.courses, courses)
  await persist(KEYS.learn, learn)
  await persist(KEYS.settings, data.settings)
}

export function isBuiltinCourse(courseId: string): boolean {
  return BUILTIN_COURSES.some((c) => c.id === courseId)
}

export function isStudyCourse(courseId: string): boolean {
  return state.studyCourses.some((c) => c.id === courseId)
}

// ---------------------------------------------------------------------------
// Studienkurse (verschlüsselt in der App, freigeschaltet mit Passwort)

interface StoredStudy {
  version: string
  password: string
  courses: Course[]
}

function readStudy(stored: unknown): StoredStudy | null {
  if (!isRecord(stored) || typeof stored.password !== 'string' || typeof stored.version !== 'string') return null
  return { version: stored.version, password: stored.password, courses: loadCourses(stored.courses).courses }
}

function withoutStudyIds(courses: Course[], study: Course[]): Course[] {
  const ids = new Set(study.map((c) => c.id))
  return courses.filter((c) => !ids.has(c.id))
}

/** Gibt es in dieser App-Version verschlüsselte Studienkurse? */
export const hasStudyFile = STUDY_FILE.version !== ''

export type StudyOutcome = { ok: true; courses: Course[] } | { ok: false; message: string }

/** Kursdatei laden und entschlüsseln */
async function loadStudy(password: string): Promise<StudyOutcome> {
  let bytes: Uint8Array<ArrayBuffer>
  try {
    // ?v=…: jede Version hat eine eigene Adresse, der Browser liefert also nie eine alte aus
    const response = await fetch(`./${STUDY_FILE.path}?v=${STUDY_FILE.version}`)
    if (!response.ok) throw new Error(String(response.status))
    bytes = new Uint8Array(await response.arrayBuffer())
  } catch {
    return { ok: false, message: 'Die Kursdatei konnte nicht geladen werden. Bist du mit dem Internet verbunden?' }
  }
  try {
    const outcome = parseCourses(await openText(bytes, password))
    if (!outcome.ok) return { ok: false, message: 'Die Kursdatei ist fehlerhaft. Bitte die App aktualisieren.' }
    return { ok: true, courses: outcome.courses }
  } catch (error) {
    if (error instanceof VaultError && error.reason === 'password') return { ok: false, message: 'Das Passwort stimmt nicht.' }
    return { ok: false, message: 'Die Kursdatei konnte nicht entschlüsselt werden.' }
  }
}

async function applyStudy(password: string, courses: Course[]) {
  // Importierte Fassungen derselben Kurse räumen (der Lernstand hängt an der ID und bleibt)
  const importedCourses = withoutStudyIds(state.importedCourses, courses)
  const removed = importedCourses.length !== state.importedCourses.length
  setState({ studyCourses: courses, studyUnlocked: true, importedCourses })
  const stored: StoredStudy = { version: STUDY_FILE.version, password: normalizePassword(password), courses }
  await persist(KEYS.study, stored)
  if (removed) await persist(KEYS.courses, importedCourses)
}

/** Studienkurse mit dem Passwort freischalten; das Passwort bleibt für Updates auf dem Gerät */
export async function unlockStudy(password: string): Promise<StudyOutcome> {
  if (!hasStudyFile) return { ok: false, message: 'In dieser App-Version gibt es keine Studienkurse.' }
  const outcome = await loadStudy(password)
  if (outcome.ok) await applyStudy(password, outcome.courses)
  return outcome
}

/** Nach einem App-Update: neue Fassung mit dem gespeicherten Passwort holen (offline: beim nächsten Start) */
async function refreshStudy(password: string) {
  if (!hasStudyFile) return
  const outcome = await loadStudy(password)
  if (outcome.ok) await applyStudy(password, outcome.courses)
  else console.warn('Topos: Studienkurse nicht aktualisiert:', outcome.message)
}

/** Studienkurse auf diesem Gerät sperren; der Lernstand bleibt für ein späteres Freischalten */
export async function lockStudy() {
  setState({ studyCourses: [], studyUnlocked: false })
  await removeItem(KEYS.study)
}

export async function updateSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch }
  setState({ settings })
  await persist(KEYS.settings, settings)
}

// ---------------------------------------------------------------------------
// Lesen in React

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getAppState(): AppState {
  return state
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getAppState)
}
