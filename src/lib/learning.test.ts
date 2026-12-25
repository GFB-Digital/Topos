// Tests für Lerntage, Sitzungsablauf und „Schlau lernen“. Aufruf: npm test

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { SAMPLE_COURSE } from '../content/sample-course.ts'
import {
  addedQuestions,
  advancedQuestions,
  cardKey,
  hasAdvanced,
  isPaused,
  tileQuestions,
} from './model.ts'
import {
  advance,
  answer,
  back,
  canGoBack,
  canGoForward,
  firstTryStats,
  isFinished,
  isRevisit,
  lookupQuestion,
  pendingRetries,
  reviewItems,
  startSession,
  tileItems,
} from './session.ts'
import {
  atRiskCards,
  daysUntilExam,
  dueCards,
  dueForecast,
  examPlan,
  examPlanText,
  groupByCourse,
  hardCards,
  learnedCards,
  newAdvancedCount,
  pickForExam,
  pickForReview,
  pickForTile,
  planSmartSession,
} from './smart.ts'
import { DAY, newCard } from './srs.ts'
import { addDays, currentStreak, dayKey, hasStamp, monthGrid, totalStamps, weekKeys } from './streak.ts'
import { EMPTY_LEARN, isQuestion, type Course, type LearnState } from './types.ts'
import { newAdvanced, UNLOCK, unlockedLevel } from './mastery.ts'

const T0 = new Date(2026, 10, 12, 9).getTime() // Do, 12.11.2026
const fixed = () => 0.42

describe('Lerntage', () => {
  const day = { tiles: 1, reviews: 0, ms: 1000 }

  it('bildet Tages-Schlüssel in Ortszeit und rechnet mit Tagen', () => {
    assert.equal(dayKey(T0), '2026-11-12')
    assert.equal(addDays('2026-11-30', 1), '2026-12-01')
    assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  })

  it('zählt Stempel und die aktuelle Serie', () => {
    const days = {
      '2026-11-09': day,
      '2026-11-10': day,
      '2026-11-11': day,
      '2026-11-05': day,
      '2026-11-06': { tiles: 0, reviews: 0, ms: 500 }, // nur gelesen → kein Stempel
    }
    assert.equal(hasStamp(days['2026-11-06']), false)
    assert.equal(totalStamps(days), 4)
    // Heute noch nichts gelernt → Serie von gestern zählt weiter
    assert.equal(currentStreak(days, '2026-11-12'), 3)
    assert.equal(currentStreak({ ...days, '2026-11-12': day }, '2026-11-12'), 4)
    assert.equal(currentStreak(days, '2026-11-14'), 0)
  })

  it('liefert die Woche ab Montag und das Monatsblatt', () => {
    assert.deepEqual(weekKeys('2026-11-12'), [
      '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15',
    ])
    const grid = monthGrid(2026, 10) // November 2026 beginnt an einem Sonntag
    assert.equal(grid.length % 7, 0)
    assert.equal(grid.slice(0, 6).every((c) => c === null), true)
    assert.equal(grid[6], '2026-11-01')
    assert.equal(grid.filter(Boolean).length, 30)
  })
})

describe('Sitzungsablauf', () => {
  const tile = SAMPLE_COURSE.tiles[0]

  it('ordnet Einleitung, Seiten, Fragen und Rückblick', () => {
    const items = tileItems(SAMPLE_COURSE.id, tile, 'learn')
    assert.equal(items[0].kind, 'intro')
    assert.equal(items[items.length - 1].kind, 'recap')
    assert.equal(items.filter((i) => i.kind === 'page').length, 3)
    assert.equal(items.filter((i) => i.kind === 'question').length, tile.steps.filter(isQuestion).length)
  })

  it('lässt beim Nur-Lesen die Fragen weg', () => {
    const items = tileItems(SAMPLE_COURSE.id, tile, 'read')
    assert.equal(items.some((i) => i.kind === 'question'), false)
  })

  it('hängt falsch beantwortete Fragen hinten an – so lange, bis sie sitzen', () => {
    const refs = tileQuestions(tile).slice(0, 2).map(({ index }) => ({ courseId: SAMPLE_COURSE.id, tileId: tile.id, step: index }))
    let s = startSession(reviewItems(refs))
    const key = (i: number) => lookupQuestion([SAMPLE_COURSE], s.items[i] as never)!.key

    s = answer(s, key(0), false) // erste Frage falsch
    assert.equal(s.items.length, 3)
    assert.equal(pendingRetries(s), 1)
    s = advance(s)
    s = answer(s, key(1), true)
    s = advance(s)
    // Wiederholung der ersten Frage – wieder falsch
    s = answer(s, key(2), false)
    assert.equal(s.items.length, 4)
    s = advance(s)
    s = answer(s, key(3), true)
    s = advance(s)
    assert.equal(isFinished(s), true)
    // Gewertet wird nur der erste Versuch
    assert.deepEqual(firstTryStats(s), { correct: 1, total: 2 })
  })

  it('blättert zurück und wieder vor, ohne Antworten oder Wiederholungen zu verändern', () => {
    let s = startSession(tileItems(SAMPLE_COURSE.id, tile, 'learn'))
    assert.equal(canGoBack(s), false) // am Anfang geht es nicht zurück
    s = advance(advance(advance(s)))
    assert.equal(s.index, 3)
    s = back(back(s))
    assert.equal(s.index, 1)
    assert.equal(s.furthest, 3)
    assert.equal(isRevisit(s), true)
    assert.equal(canGoForward(s), true)
    s = advance(advance(s))
    assert.equal(isRevisit(s), false)
    assert.equal(canGoForward(s), false)
    assert.equal(s.furthest, 3)
    // Nach dem Ende geht es nicht mehr zurück
    while (!isFinished(s)) s = advance(s)
    assert.equal(canGoBack(s), false)
    assert.equal(back(s).index, s.index)
  })

  it('zählt offene Wiederholungen ab dem weitesten Schritt, auch nach dem Zurückblättern', () => {
    const refs = tileQuestions(tile).slice(0, 3).map(({ index }) => ({ courseId: SAMPLE_COURSE.id, tileId: tile.id, step: index }))
    let s = startSession(reviewItems(refs))
    const key = lookupQuestion([SAMPLE_COURSE], s.items[0] as never)!.key
    s = advance(answer(s, key, false))
    assert.equal(pendingRetries(s), 1)
    s = back(s)
    assert.equal(pendingRetries(s), 1)
  })
})

describe('Wiederholung kursweise', () => {
  it('ordnet Fragen nach Kursen und behält die Reihenfolge innerhalb eines Kurses', () => {
    const courses = [{ id: 'a' }, { id: 'b' }, { id: 'c' }] as never[]
    const refs = [
      { courseId: 'c', n: 1 },
      { courseId: 'a', n: 2 },
      { courseId: 'c', n: 3 },
      { courseId: 'b', n: 4 },
      { courseId: 'a', n: 5 },
      { courseId: 'x', n: 6 }, // unbekannter Kurs → ans Ende
    ]
    assert.deepEqual(groupByCourse(refs, courses).map((r) => r.n), [2, 5, 4, 1, 3, 6])
  })
})

describe('Auswahl für Wiederholung und „Schlau lernen“', () => {
  const courses = [SAMPLE_COURSE]
  const [t1, t2] = SAMPLE_COURSE.tiles

  function learnedTile(learn: LearnState, tileIndex: number, at: number): LearnState {
    const tile = SAMPLE_COURSE.tiles[tileIndex]
    const cards = { ...learn.cards }
    for (const { step } of tileQuestions(tile)) cards[cardKey(SAMPLE_COURSE.id, tile.id, step)] = newCard(true, at)
    return {
      ...learn,
      cards,
      tiles: {
        ...learn.tiles,
        [SAMPLE_COURSE.id]: { ...learn.tiles[SAMPLE_COURSE.id], [tile.id]: { status: 'done', startedAt: at, completedAt: at } },
      },
      lastCourseId: SAMPLE_COURSE.id,
    }
  }

  it('startet ohne Fortschritt mit der ersten Kachel', () => {
    const plan = planSmartSession(courses, EMPTY_LEARN, T0, 10, fixed)
    assert.equal(plan.kind, 'tile')
    assert.equal(plan.kind === 'tile' && plan.tile.id, t1.id)
  })

  it('setzt eine angefangene Kachel fort', () => {
    const learn: LearnState = { ...EMPTY_LEARN, tiles: { [SAMPLE_COURSE.id]: { [t2.id]: { status: 'learning', startedAt: T0 } } } }
    const plan = planSmartSession(courses, learn, T0, 10, fixed)
    assert.equal(plan.kind === 'tile' && plan.reason, 'continue')
    assert.equal(plan.kind === 'tile' && plan.tile.id, t2.id)
  })

  it('nimmt nach einer gelernten Kachel die nächste', () => {
    const plan = planSmartSession(courses, learnedTile(EMPTY_LEARN, 0, T0), T0 + DAY, 10, fixed)
    assert.equal(plan.kind === 'tile' && plan.tile.id, t2.id)
  })

  it('wiederholt zuerst gefährdete Fragen', () => {
    const learn = learnedTile(EMPTY_LEARN, 0, T0)
    assert.equal(atRiskCards(courses, learn, T0 + DAY).length, 0)
    const later = T0 + 5 * DAY
    assert.equal(atRiskCards(courses, learn, later).length, tileQuestions(t1).length)
    const plan = planSmartSession(courses, learn, later, 3, fixed)
    assert.equal(plan.kind === 'review' && plan.reason, 'due')
    assert.equal(plan.kind === 'review' && plan.refs.length, 3)
  })

  it('lässt „Wissen stärken“ auch ohne Fälliges zu', () => {
    let learn = EMPTY_LEARN
    SAMPLE_COURSE.tiles.forEach((_, i) => (learn = learnedTile(learn, i, T0)))
    assert.equal(pickForReview(courses, learn, T0 + 60_000, 5).length, 5)
    const plan = planSmartSession(courses, learn, T0 + 60_000, 5, fixed)
    assert.equal(plan.kind === 'review' && plan.reason, 'strengthen')
  })

  it('wählt die am stärksten gefährdeten Fragen', () => {
    let learn = learnedTile(EMPTY_LEARN, 0, T0 - 10 * DAY) // lange her
    learn = learnedTile(learn, 1, T0) // frisch gelernt
    const picked = pickForReview(courses, learn, T0, 3, undefined, fixed)
    assert.ok(picked.every((ref) => ref.tileId === t1.id))
  })

  it('nimmt nur die fälligen Fragen, solange etwas fällig ist', () => {
    let learn = learnedTile(EMPTY_LEARN, 0, T0 - 10 * DAY) // fällig
    learn = learnedTile(learn, 1, T0) // frisch gelernt, nicht fällig
    const due = pickForReview(courses, learn, T0, 50, SAMPLE_COURSE.id)
    assert.equal(due.length, tileQuestions(t1).length)
    assert.ok(due.every((ref) => ref.tileId === t1.id))
    // mehr fällige als eine Runde: trotzdem nur fällige
    assert.ok(pickForReview(courses, learn, T0, 2, SAMPLE_COURSE.id).every((ref) => ref.tileId === t1.id))
    // nichts mehr fällig: normal stärken mit allen gelernten Fragen
    const fresh = learnedTile(learnedTile(EMPTY_LEARN, 0, T0), 1, T0)
    assert.equal(
      pickForReview(courses, fresh, T0 + 60_000, 50, SAMPLE_COURSE.id).length,
      tileQuestions(t1).length + tileQuestions(t2).length,
    )
  })

  it('fragt ergänzte Fragen erst nach dem erneuten Lernen ab', () => {
    const learn = learnedTile(EMPTY_LEARN, 0, T0)
    const [firstKey] = Object.keys(learn.cards)
    const { [firstKey]: _removed, ...cards } = learn.cards
    const changed = { ...learn, cards }
    // Die Frage ohne Stand fehlt in der Wiederholung, die Kachel gilt als ergänzt
    assert.equal(learnedCards(courses, changed).length, tileQuestions(t1).length - 1)
    assert.equal(learnedCards(courses, changed).some((ref) => ref.key === firstKey), false)
    assert.equal(addedQuestions(changed, SAMPLE_COURSE.id, t1), 1)
    assert.equal(addedQuestions(learn, SAMPLE_COURSE.id, t1), 0)
    assert.equal(addedQuestions(EMPTY_LEARN, SAMPLE_COURSE.id, t1), 0)
    // „Schlau lernen“ schlägt die ergänzte Kachel vor neuen Kacheln vor
    const plan = planSmartSession(courses, changed, T0 + 60_000, 10, fixed)
    assert.equal(plan.kind === 'tile' && plan.reason, 'added')
    assert.equal(plan.kind === 'tile' && plan.tile.id, t1.id)
  })

  it('nimmt beim erneuten Lernen alle Fragen der Kachel mit', () => {
    const items = tileItems(SAMPLE_COURSE.id, t1, 'relearn')
    assert.equal(items.filter((i) => i.kind === 'question').length, tileQuestions(t1).length)
  })

  it('sammelt schwierige Fragen: mehrfach falsch, die häufigsten Fehler zuerst', () => {
    const learn = learnedTile(EMPTY_LEARN, 0, T0)
    const keys = Object.keys(learn.cards)
    const cards = {
      ...learn.cards,
      [keys[0]]: { ...learn.cards[keys[0]], lapses: 2 },
      [keys[1]]: { ...learn.cards[keys[1]], lapses: 5 },
      [keys[2]]: { ...learn.cards[keys[2]], lapses: 1 },
    }
    const hard = hardCards(courses, { ...learn, cards })
    assert.deepEqual(hard.map((ref) => ref.key), [keys[1], keys[0]])
  })

  it('sagt voraus, wie viele Wiederholungen anstehen', () => {
    // 09:00 Uhr gelernt, erste Wiederholung nach 3 Tagen
    const learn = learnedTile(EMPTY_LEARN, 0, T0)
    const count = tileQuestions(t1).length
    assert.deepEqual(dueForecast(courses, learn, T0), { today: 0, tomorrow: 0, week: count })
    assert.deepEqual(dueForecast(courses, learn, T0 + 2 * DAY), { today: 0, tomorrow: count, week: count })
    assert.deepEqual(dueForecast(courses, learn, T0 + 3 * DAY), { today: count, tomorrow: 0, week: count })
  })
})

describe('Prüfung', () => {
  const courses = [SAMPLE_COURSE]
  const [t1] = SAMPLE_COURSE.tiles
  const day = (offset: number) => dayKey(T0 + offset * DAY)

  function learnedAll(at: number): LearnState {
    const cards: LearnState['cards'] = {}
    const tiles: LearnState['tiles'][string] = {}
    for (const tile of SAMPLE_COURSE.tiles) {
      for (const { step } of tileQuestions(tile)) cards[cardKey(SAMPLE_COURSE.id, tile.id, step)] = newCard(true, at)
      tiles[tile.id] = { status: 'done', startedAt: at, completedAt: at }
    }
    return { ...EMPTY_LEARN, cards, tiles: { [SAMPLE_COURSE.id]: tiles } }
  }

  it('zählt die Tage bis zum Termin', () => {
    assert.equal(daysUntilExam(day(0), T0), 0)
    assert.equal(daysUntilExam(day(12), T0), 12)
    assert.equal(daysUntilExam(day(-2), T0), -2)
    assert.equal(daysUntilExam(undefined, T0), null)
    assert.equal(daysUntilExam('bald', T0), null)
  })

  it('rechnet das Tagespensum so, dass vor der Prüfung Zeit zum Wiederholen bleibt', () => {
    const plan = (offset: number, learn: LearnState = EMPTY_LEARN) =>
      examPlan(SAMPLE_COURSE, { ...learn, examDates: { [SAMPLE_COURSE.id]: day(offset) } }, T0)
    assert.equal(examPlan(SAMPLE_COURSE, EMPTY_LEARN, T0), null)
    // 3 Kacheln, 9 Tage, 3 Tage Reserve → 6 Lerntage → 1 pro Tag
    assert.deepEqual(plan(9), { days: 9, remaining: 3, perDay: 1 })
    // nur noch 4 Tage → 1 Lerntag → alle 3 heute
    assert.deepEqual(plan(4), { days: 4, remaining: 3, perDay: 3 })
    assert.deepEqual(plan(5, learnedAll(T0)), { days: 5, remaining: 0, perDay: 0 })
    assert.match(examPlanText(plan(9)!), /in 9 Tagen · noch 3 Kacheln, am besten 1 pro Tag/)
    assert.match(examPlanText(plan(5, learnedAll(T0))!), /alles gelernt/)
    assert.match(examPlanText(plan(-1)!), /vorbei/)
  })

  it('holt in der Woche vor der Prüfung jede Frage noch einmal', () => {
    // Fest gelernt (lange Abstände) und vor 10 Tagen zuletzt wiederholt → nicht gefährdet
    const learn = learnedAll(T0 - 10 * DAY)
    for (const key of Object.keys(learn.cards)) learn.cards[key] = { ...learn.cards[key], s: 200, due: T0 + 190 * DAY }
    assert.equal(dueCards(courses, learn, T0).length, 0)
    // Prüfung in 5 Tagen → alle offen; Prüfung in 20 Tagen → noch nicht
    const soon = { ...learn, examDates: { [SAMPLE_COURSE.id]: day(5) } }
    assert.equal(dueCards(courses, soon, T0).length, Object.keys(learn.cards).length)
    assert.equal(dueCards(courses, { ...learn, examDates: { [SAMPLE_COURSE.id]: day(20) } }, T0).length, 0)
    assert.equal(planSmartSession(courses, soon, T0, 5, fixed).kind, 'review')
    // In dieser Woche schon wiederholt → nicht noch einmal
    const key = Object.keys(soon.cards)[0]
    const done = { ...soon, cards: { ...soon.cards, [key]: { ...soon.cards[key], last: T0 - DAY } } }
    assert.equal(dueCards(courses, done, T0).length, Object.keys(learn.cards).length - 1)
  })

  it('lernt im Kurs mit der nächsten Prüfung zuerst weiter', () => {
    const other = { ...SAMPLE_COURSE, id: 'anderer-kurs', title: 'Anderer Kurs' }
    const learn: LearnState = { ...EMPTY_LEARN, lastCourseId: SAMPLE_COURSE.id, examDates: { [other.id]: day(10) } }
    const plan = planSmartSession([SAMPLE_COURSE, other], learn, T0, 10, fixed)
    assert.equal(plan.kind === 'tile' && plan.course.id, other.id)
  })

  it('mischt Prüfungsfragen aus allen Kacheln', () => {
    const all = SAMPLE_COURSE.tiles.reduce((sum, tile) => sum + tileQuestions(tile).length, 0)
    const small = pickForExam(SAMPLE_COURSE, 3, fixed)
    assert.equal(small.length, 3)
    assert.equal(new Set(small.map((ref) => ref.tileId)).size, 3) // jede Kachel einmal
    const full = pickForExam(SAMPLE_COURSE, 100, fixed)
    assert.equal(full.length, all)
    assert.equal(new Set(full.map((ref) => `${ref.tileId}/${ref.step}`)).size, all)
  })

  it('fragt in der Prüfung jede Frage nur einmal, auch nach einem Fehler', () => {
    const refs = tileQuestions(t1).slice(0, 2).map(({ index }) => ({ courseId: SAMPLE_COURSE.id, tileId: t1.id, step: index }))
    let s = startSession(reviewItems(refs))
    const key = lookupQuestion(courses, s.items[0] as never)!.key
    s = answer(s, key, false, false)
    assert.equal(s.items.length, 2)
    assert.equal(pendingRetries(s), 0)
    assert.deepEqual(firstTryStats(s), { correct: 0, total: 1 })
  })
})

describe('Schwierigkeitsstufen', () => {
  // Die Schwierigkeit wächst je Kachel mit dem Können: Anwenden ab „Gefestigt“, Experte ab UNLOCK.expert
  const course: Course = {
    ...SAMPLE_COURSE,
    id: 'stufen-test',
    tiles: SAMPLE_COURSE.tiles.map((tile, i) => ({
      ...tile,
      advanced: [
        { type: 'truefalse', statement: `Anwenden ${i}`, answer: true, level: 2 },
        { type: 'truefalse', statement: `Experte ${i}`, answer: false, level: 3 },
      ],
    })),
  }
  const courses = [course]
  const T = T0 + 60_000
  /** Stabilität in Tagen: 3 = frisch gelernt, 15 = gefestigt, 60 = reif für Experte */
  const FRESH = 3
  const SOLID = 15
  const EXPERT = 60

  /** Kacheln bis `count` gelernt; `s` gibt je Kachel die Stabilität ihrer Grundfragen */
  function learned(count = course.tiles.length, s: number | ((i: number) => number) = FRESH): LearnState {
    const cards: LearnState['cards'] = {}
    const tiles: LearnState['tiles'][string] = {}
    course.tiles.slice(0, count).forEach((tile, i) => {
      tiles[tile.id] = { status: 'done', startedAt: T0, completedAt: T0 }
      const stability = typeof s === 'function' ? s(i) : s
      for (const { step } of tileQuestions(tile)) cards[cardKey(course.id, tile.id, step)] = { ...newCard(true, T0), s: stability }
    })
    return { ...EMPTY_LEARN, cards, tiles: { [course.id]: tiles } }
  }
  const isAdvanced = (ref: { tileId: string; step: number }) =>
    ref.step >= course.tiles.find((tile) => tile.id === ref.tileId)!.steps.length

  it('ordnet die Stabilitäten der Tests den richtigen Stufen zu', () => {
    assert.ok(hasAdvanced(course))
    assert.equal(hasAdvanced(SAMPLE_COURSE), false)
    assert.ok(UNLOCK.apply < UNLOCK.expert)
    const tile = course.tiles[0]
    assert.equal(unlockedLevel(course, tile, learned(1, FRESH)), 1)
    assert.equal(unlockedLevel(course, tile, learned(1, SOLID)), 2)
    assert.equal(unlockedLevel(course, tile, learned(1, EXPERT)), 3)
    // nicht gelernt: nichts frei
    assert.equal(unlockedLevel(course, course.tiles[2], learned(1, EXPERT)), 1)
  })

  it('bringt frisch gelernten Kacheln keine schwereren Fragen', () => {
    assert.equal(newAdvanced(course, learned()).length, 0)
    assert.ok(!pickForReview(courses, learned(), T, 50).some(isAdvanced))
  })

  it('schaltet „Anwenden“ je Kachel frei, auch wenn der Kurs noch nicht fertig ist', () => {
    // nur Kachel 1 gefestigt, Kachel 2 frisch, Kachel 3 noch gar nicht gelernt
    const learn = learned(2, (i) => (i === 0 ? SOLID : FRESH))
    const fresh = newAdvanced(course, learn)
    assert.deepEqual(fresh.map(({ tile, step }) => [tile.id, step.level]), [[course.tiles[0].id, 2]])
    assert.equal(newAdvancedCount(courses, learn, course.id), 1)
    assert.ok(pickForReview(courses, learn, T, 6, undefined, fixed).filter(isAdvanced).length === 1)
  })

  it('mischt neue schwere Fragen ein, etwa ein Drittel der Runde, die einfachen bleiben', () => {
    const learn = learned(course.tiles.length, SOLID)
    const round = pickForReview(courses, learn, T, 6, undefined, fixed)
    assert.equal(round.length, 6)
    const fresh = round.filter(isAdvanced)
    assert.equal(fresh.length, 2)
    for (const ref of fresh) assert.equal(lookupQuestion(courses, ref)!.step.level, 2)
  })

  it('nimmt bei gut sitzenden Kacheln auch „Experte“, zuerst die neuen der Stufe 2', () => {
    const learn = learned(course.tiles.length, EXPERT)
    assert.equal(newAdvanced(course, learn).length, 2 * course.tiles.length)
    const fresh = pickForReview(courses, learn, T, 9, undefined, fixed).filter(isAdvanced)
    assert.deepEqual(fresh.map((ref) => lookupQuestion(courses, ref)!.step.level), [2, 2, 2])
  })

  it('bringt in einer fälligen Runde keine neuen Fragen', () => {
    const learn = learned(course.tiles.length, EXPERT)
    const later = T0 + 100 * DAY
    assert.ok(dueCards(courses, learn, later).length > 0)
    assert.ok(!pickForReview(courses, learn, later, 50).some(isAdvanced))
  })

  it('behält beantwortete schwere Fragen, bremst nach Fehlern aber neue', () => {
    const tile = course.tiles[0]
    const [{ step, index }] = advancedQuestions(tile)
    const key = cardKey(course.id, tile.id, step)
    const base = learned(course.tiles.length, SOLID)
    const learn = { ...base, cards: { ...base.cards, [key]: newCard(true, T0) } }
    assert.ok(learnedCards(courses, learn).some((ref) => ref.key === key))
    assert.equal(newAdvanced(course, learn).length, course.tiles.length - 1)
    // Kachel 1 sitzt nach Fehlern nur noch schwach: keine neuen schweren dort, die beantwortete bleibt
    const weak = { ...learn, cards: { ...learn.cards } }
    for (const { step: basic } of tileQuestions(tile)) weak.cards[cardKey(course.id, tile.id, basic)] = { ...newCard(false, T0), s: 0.5 }
    assert.equal(unlockedLevel(course, tile, weak), 1)
    assert.ok(learnedCards(courses, weak).some((ref) => ref.key === key))
    assert.ok(!newAdvanced(course, weak).some((entry) => entry.tile.id === tile.id))
    // neue Kachel im Kurs bremst nichts
    const grown = { ...course, tiles: [...course.tiles, { id: 'neu', title: 'Neu', steps: [{ type: 'text' as const, text: 'Neu.' }] }] }
    assert.equal(newAdvanced(grown, learn).length, course.tiles.length - 1)
    // die Sitzung findet die Frage über ihre Nummer hinter den Schritten
    assert.equal(index, tile.steps.length)
    assert.equal(lookupQuestion(courses, { courseId: course.id, tileId: tile.id, step: index })!.key, key)
  })

  it('ändert nichts am Lernen der Kachel und meldet nichts als „Neu ergänzt“', () => {
    const tile = course.tiles[0]
    const items = tileItems(course.id, tile, 'learn').filter((item) => item.kind === 'question')
    assert.equal(items.length, tileQuestions(tile).length)
    assert.equal(addedQuestions(learned(), course.id, tile), 0)
  })

  it('nimmt die freigeschalteten schweren Fragen in die Prüfung', () => {
    const basic = course.tiles.reduce((sum, tile) => sum + tileQuestions(tile).length, 0)
    assert.equal(pickForExam(course, 100, fixed).length, basic)
    assert.equal(pickForExam(course, 100, fixed, learned()).length, basic)
    assert.equal(pickForExam(course, 100, fixed, learned(course.tiles.length, SOLID)).length, basic + course.tiles.length)
    assert.equal(pickForExam(course, 100, fixed, learned(course.tiles.length, EXPERT)).length, basic + 2 * course.tiles.length)
  })

  it('stärkt eine einzelne Kachel: alle ihre Fragen, dazu neue freigeschaltete schwere', () => {
    const tile = course.tiles[1]
    const basic = tileQuestions(tile).length
    const only = (refs: { tileId: string }[]) => refs.every((ref) => ref.tileId === tile.id)
    const plain = pickForTile(course, tile, learned(), fixed)
    assert.equal(plain.length, basic)
    assert.ok(only(plain) && !plain.some(isAdvanced))
    const expert = pickForTile(course, tile, learned(course.tiles.length, EXPERT), fixed)
    assert.equal(expert.length, basic + 2)
    assert.ok(only(expert))
    assert.deepEqual(expert.slice(basic).map((ref) => lookupQuestion(courses, ref)!.step.level), [2, 3])
    assert.equal(pickForTile(course, course.tiles[2], learned(2), fixed).length, 0)
  })
})

describe('Kurs pausieren', () => {
  // Kurs A ganz gelernt, Kurs B zur Hälfte gelernt; beide mit Gedächtnis-Stand von T0
  const a: Course = { ...SAMPLE_COURSE, id: 'kurs-a' }
  const b: Course = { ...SAMPLE_COURSE, id: 'kurs-b' }
  const courses = [a, b]
  function learned(paused: string[] = []): LearnState {
    const cards: LearnState['cards'] = {}
    const tiles: LearnState['tiles'] = { [a.id]: {}, [b.id]: {} }
    for (const [course, count] of [[a, a.tiles.length], [b, 1]] as const) {
      for (const tile of course.tiles.slice(0, count)) {
        tiles[course.id][tile.id] = { status: 'done', startedAt: T0, completedAt: T0 }
        for (const { step } of tileQuestions(tile)) cards[cardKey(course.id, tile.id, step)] = newCard(true, T0)
      }
    }
    return { ...EMPTY_LEARN, cards, tiles, paused }
  }
  const later = T0 + 30 * DAY
  const onlyA = (refs: { courseId: string }[]) => refs.length > 0 && refs.every((ref) => ref.courseId === a.id)

  it('nimmt einen pausierten Kurs aus „Wissen stärken“, aber nicht aus seinem eigenen Kursblatt', () => {
    const learn = learned([b.id])
    assert.ok(isPaused(learn, b.id) && !isPaused(learn, a.id))
    assert.ok(dueCards(courses, learned(), later).some((ref) => ref.courseId === b.id))
    assert.ok(onlyA(dueCards(courses, learn, later)))
    assert.ok(onlyA(pickForReview(courses, learn, later, 50)))
    assert.ok(onlyA(pickForReview(courses, learn, T0 + 60_000, 50)))
    // ausdrücklich gewählt: der pausierte Kurs ist da
    assert.ok(dueCards(courses, learn, later, b.id).length > 0)
    assert.ok(pickForReview(courses, learn, later, 50, b.id).every((ref) => ref.courseId === b.id))
  })

  it('schlägt in „Schlau lernen“ keine Kachel und keine Wiederholung aus einem pausierten Kurs vor', () => {
    // Nichts fällig, A fertig, B hat neue Kacheln: ohne Pause kommt B dran, mit Pause nur A zum Stärken
    const free = planSmartSession(courses, learned(), T0 + 60_000, 10, fixed)
    assert.ok(free.kind === 'tile' && free.course.id === b.id)
    const plan = planSmartSession(courses, learned([b.id]), T0 + 60_000, 10, fixed)
    assert.ok(plan.kind === 'review' && onlyA(plan.refs))
    // fällig: nur A
    const due = planSmartSession(courses, learned([b.id]), later, 50, fixed)
    assert.ok(due.kind === 'review' && due.reason === 'due' && onlyA(due.refs))
    // alles pausiert: nichts zu tun
    assert.equal(planSmartSession(courses, learned([a.id, b.id]), later, 10, fixed).kind, 'empty')
  })
})
