import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { Icon } from '../components/Icon.tsx'
import { LessonFooter } from '../components/lesson/LessonFooter.tsx'
import { PageView } from '../components/session/PageView.tsx'
import { QuestionCard, type QuestionSnapshot } from '../components/session/QuestionCard.tsx'
import { RereadView } from '../components/session/RereadView.tsx'
import { RevealCard } from '../components/session/RevealCard.tsx'
import { SessionProgress } from '../components/session/SessionProgress.tsx'
import { IconButton } from '../components/TopBar.tsx'
import { courseColor } from '../lib/colors.ts'
import { cardKey, formatStudyTime, guessChance, nextTile, sourcePage, tilePages, tileQuestions, tileStatus } from '../lib/model.ts'
import type { Navigation } from '../lib/navigation.ts'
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
  type QuestionRef,
  type TileMode,
} from '../lib/session.ts'
import { formatDue } from '../lib/srs.ts'
import { dueCards, EXAM, groupByCourse, hardCards, pickForExam, pickForReview, pickForTile, planSmartSession } from '../lib/smart.ts'
import { addReadingTime, finishReview, finishTile, getAppState, startTile, useAppState, type ReviewResult } from '../lib/store.ts'
import { currentStreak, dayKey, hasStamp } from '../lib/streak.ts'
import { isQuestion, type Course, type ReadingMode, type Tile } from '../lib/types.ts'
import { useSwipe } from '../lib/useSwipe.ts'
import { presentedStep, withPresentation } from '../lib/variants.ts'

export type SessionSpec =
  | { kind: 'tile'; course: Course; tile: Tile; mode: TileMode }
  | {
      kind: 'review'
      refs: QuestionRef[]
      title: string
      round: number
      courseId?: string
      /** Runde nur über eine Kachel */
      tileId?: string
      hard?: boolean
      /** Runde aus nur fälligen Fragen */
      due?: boolean
    }
  /** Prüfung: jede Frage einmal, Rückmeldung erst am Ende */
  | { kind: 'exam'; course: Course; refs: QuestionRef[]; round: number }

/** Antworten einer Runde für den Speicher aufbereiten (Ratewahrscheinlichkeit, Kachel gelernt?) */
function toResults(firstTry: Record<string, boolean>, refs: QuestionRef[]): ReviewResult[] {
  const { courses, learn } = getAppState()
  const results: ReviewResult[] = []
  for (const ref of refs) {
    const found = lookupQuestion(courses, ref)
    if (!found || !(found.key in firstTry)) continue
    results.push({
      key: found.key,
      courseId: ref.courseId,
      correct: firstTry[found.key],
      guess: guessChance(presentedStep(found.step, ref)),
      variant: ref.variant,
      learned: tileStatus(learn, ref.courseId, ref.tileId) === 'done',
    })
  }
  return results
}

/** Pausen über 3 Minuten zählen nicht als Lernzeit */
const MAX_STEP_MS = 180_000

export function SessionScreen({ spec, nav }: { spec: SessionSpec; nav: Navigation }) {
  const app = useAppState()
  // Wiederholung und Prüfung: einmal festlegen, welche Variante kommt und ob als Karteikarte
  // Erneut lernen: alle Fragen der Kachel, gewertet wie eine Wiederholung (Hauptfragen)
  const [refs] = useState<QuestionRef[]>(() =>
    spec.kind === 'tile'
      ? spec.mode === 'relearn'
        ? tileQuestions(spec.tile).map(({ index }) => ({ courseId: spec.course.id, tileId: spec.tile.id, step: index }))
        : []
      : withPresentation(spec.refs, app.courses, app.learn, spec.kind === 'review'),
  )
  const [session, setSession] = useState(() =>
    startSession(spec.kind === 'tile' ? tileItems(spec.course.id, spec.tile, spec.mode) : reviewItems(refs)),
  )
  const [mode, setMode] = useState<ReadingMode>(app.settings.readingMode)
  const [confirmClose, setConfirmClose] = useState(false)
  // Für die Zusammenfassung: Gab es heute schon einen Lerntag-Stempel?
  const [hadStampToday] = useState(() => hasStamp(app.learn.days[dayKey()]))
  const activeMs = useRef(0)
  const lastTick = useRef(Date.now())
  const saved = useRef(false)

  const tick = () => {
    const now = Date.now()
    activeMs.current += Math.min(now - lastTick.current, MAX_STEP_MS)
    lastTick.current = now
  }

  const finished = isFinished(session)
  const sessionRef = useRef(session)
  sessionRef.current = session

  // Kachel als „gerade am Lernen“ markieren
  useEffect(() => {
    if (spec.kind === 'tile' && spec.mode === 'learn') void startTile(spec.course.id, spec.tile.id)
  }, [spec])

  // Ergebnis einmalig speichern, sobald alles durch ist
  useEffect(() => {
    if (!finished || saved.current) return
    saved.current = true
    tick()
    const ms = activeMs.current
    if (spec.kind === 'tile' && spec.mode !== 'relearn') {
      if (spec.mode === 'learn') void finishTile(spec.course.id, spec.tile.id, session.firstTry, ms)
      else void addReadingTime(spec.course.id, ms)
    } else {
      void finishReview(toResults(session.firstTry, refs), ms, {
        examOf: spec.kind === 'exam' ? spec.course.id : undefined,
      })
    }
  }, [finished, spec, refs, session.firstTry])

  // Runde vorzeitig verlassen (Schließen oder Zurück-Taste): Was schon beantwortet
  // ist, zählt trotzdem für die Wiederholung – nur der Lerntag-Stempel entfällt.
  useEffect(
    () => () => {
      if (saved.current) return
      if (spec.kind === 'tile' && spec.mode !== 'relearn') {
        // Abgebrochene Kachel: kein Abschluss, aber die Lernzeit zählt (nur einmal)
        tick()
        if (activeMs.current >= 1000) void addReadingTime(spec.course.id, activeMs.current)
        activeMs.current = 0
        return
      }
      const results = toResults(sessionRef.current.firstTry, refs)
      if (results.length === 0) return
      saved.current = true
      void finishReview(results, activeMs.current, { complete: false })
    },
    [spec, refs],
  )

  // Neuer Schritt beginnt oben
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [session.index])

  /** Beantwortete Fragen je Schritt – damit sie beim Zurückblättern genauso wieder erscheinen */
  const snapshots = useRef(new Map<number, QuestionSnapshot>())
  /** Richtung des letzten Wechsels (für die Einblende-Bewegung) */
  const [direction, setDirection] = useState<'next' | 'back' | 'forward'>('next')

  const item = session.items[session.index]
  const itemCourse = item ? app.courses.find((c) => c.id === item.courseId) : undefined
  const itemTile = itemCourse?.tiles.find((t) => t.id === item?.tileId)

  /** „Nachlesen“ offen: zu welchem Schritt der Sitzung und welche Seite der Kachel */
  const [reread, setReread] = useState<{ index: number; page: number } | null>(null)
  const rereading = reread !== null && reread.index === session.index
  const closeReread = () => {
    setReread(null)
    window.scrollTo(0, 0)
  }

  const goNext = () => {
    tick()
    setDirection('next')
    setSession((s) => advance(s))
  }

  // Zurückblättern: nicht in Prüfungen, und beantwortete Fragen bleiben gewertet
  const browsable = spec.kind !== 'exam'
  const backAllowed = browsable && canGoBack(session)
  const forwardAllowed = browsable && canGoForward(session)
  const goBack = () => {
    if (!backAllowed) return
    tick()
    setDirection('back')
    setSession((s) => back(s))
  }
  const goForward = () => {
    if (!forwardAllowed) return
    tick()
    setDirection('forward')
    setSession((s) => advance(s))
  }
  // Beim Nachlesen blättert Wischen durch die Seiten der Kachel, nicht durch die Sitzung
  const rereadPages = rereading && itemTile ? tilePages(itemTile).length : 0
  const swipe = useSwipe<HTMLElement>(
    rereading && reread
      ? {
          canBack: reread.page > 0,
          canForward: reread.page < rereadPages - 1,
          onBack: () => setReread({ ...reread, page: reread.page - 1 }),
          onForward: () => setReread({ ...reread, page: reread.page + 1 }),
        }
      : { canBack: backAllowed, canForward: forwardAllowed, onBack: goBack, onForward: goForward },
  )

  const requestClose = () => {
    if (session.furthest > 0 && !finished) setConfirmClose(true)
    else nav.back()
  }

  const color = courseColor(itemCourse ?? (spec.kind === 'review' ? { id: 'leenli' } : spec.course))

  // Seitenzählung je Kachel („Seite 2 / 3“)
  const pageNumbers = useMemo(() => {
    const map = new Map<string, { page: number; pages: number }>()
    if (spec.kind === 'tile') {
      const pages = spec.tile.steps.map((s, i) => ({ s, i })).filter(({ s }) => !isQuestion(s))
      pages.forEach(({ i }, n) => map.set(`${spec.tile.id}:${i}`, { page: n + 1, pages: pages.length }))
    }
    return map
  }, [spec])

  let content: ReactNode = null
  if (spec.kind !== 'tile' && spec.refs.length === 0) {
    content = (
      <Empty
        text={
          spec.kind === 'exam'
            ? 'Dieser Kurs hat noch keine Fragen, die sich prüfen lassen.'
            : spec.hard
              ? 'Keine schwierigen Fragen. Bisher lag keine Frage mehrfach daneben.'
              : 'Noch nichts zu wiederholen. Lerne zuerst eine Kachel, danach kannst du dein Wissen hier stärken.'
        }
        onDone={nav.back}
      />
    )
  } else if (finished) {
    content = <Summary spec={spec} session={session} hadStampToday={hadStampToday} nav={nav} />
  } else if (item && itemCourse && itemTile) {
    if (item.kind === 'intro' || item.kind === 'recap') {
      content = (
        <RevealCard
          key={session.index}
          eyebrow={itemCourse.title}
          title={itemTile.title}
          heading={item.kind === 'intro' ? 'Du lernst …' : 'Rückblick'}
          entries={(item.kind === 'intro' ? itemTile.intro : itemTile.recap) ?? []}
          open={isRevisit(session)}
          onNext={goNext}
        />
      )
    } else if (item.kind === 'page') {
      const step = itemTile.steps[item.step]
      const numbers = pageNumbers.get(`${itemTile.id}:${item.step}`) ?? { page: 1, pages: 1 }
      content =
        step && step.type === 'text' ? (
          <PageView
            key={session.index}
            step={step}
            courseTitle={itemCourse.title}
            tileTitle={itemTile.title}
            page={numbers.page}
            pages={numbers.pages}
            mode={mode}
            onModeChange={setMode}
            onNext={goNext}
          />
        ) : null
    } else {
      const found = lookupQuestion(app.courses, item)
      const page = sourcePage(itemTile, item.step)
      content = !found ? null : rereading && reread ? (
        <RereadView
          courseTitle={itemCourse.title}
          tile={itemTile}
          page={reread.page}
          onPage={(next) => setReread({ ...reread, page: next })}
          onClose={closeReread}
        />
      ) : (
        <QuestionCard
          key={session.index}
          step={presentedStep(found.step, item)}
          context={
            spec.kind === 'review'
              ? `${itemCourse.title} · ${itemTile.title}`
              : spec.kind === 'exam'
                ? `Frage ${session.index + 1} von ${session.items.length}`
                : itemTile.title
          }
          retry={item.retry}
          remaining={session.items.length - session.index - 1}
          exam={spec.kind === 'exam'}
          saved={snapshots.current.get(session.index)}
          onAnswer={(correct, snapshot) => {
            snapshots.current.set(session.index, snapshot)
            setSession((s) => answer(s, found.key, correct, spec.kind !== 'exam'))
          }}
          onNext={goNext}
          onReread={
            spec.kind !== 'exam' && page !== undefined
              ? () => {
                  setReread({ index: session.index, page })
                  window.scrollTo(0, 0)
                }
              : undefined
          }
        />
      )
    }
  }

  const courseColorOf = (courseId: string) => courseColor(app.courses.find((c) => c.id === courseId) ?? { id: courseId })

  // Sollte ein Schritt fehlen (Kurs inzwischen geändert), einfach weiter
  useEffect(() => {
    if (!finished && content === null) setSession((s) => advance(s))
  })

  return (
    <div className="lesson session" style={{ '--course': color } as CSSProperties}>
      <header className="topbar lesson-topbar">
        <div className="topbar-inner">
          <IconButton icon="close" label="Sitzung schließen" onClick={requestClose} />
          {browsable && !finished &&
            (rereading ? (
              <IconButton icon="back" label="Zurück zur Frage" onClick={closeReread} />
            ) : (
              <IconButton icon="back" label="Vorheriger Schritt" onClick={goBack} disabled={!backAllowed} />
            ))}
          <SessionProgress
            items={session.items}
            index={session.index}
            furthest={session.furthest}
            retries={pendingRetries(session)}
            colorOf={spec.kind === 'review' ? courseColorOf : undefined}
          />
        </div>
      </header>

      <main
        ref={swipe.ref}
        {...swipe.handlers}
        className="lesson-main session-swipe"
        data-direction={direction}
        aria-label={spec.kind === 'tile' ? spec.tile.title : spec.kind === 'exam' ? 'Prüfung' : spec.title}
      >
        {content}
      </main>

      <ConfirmDialog
        open={confirmClose}
        title="Sitzung beenden?"
        message={
          <p>
            {spec.kind === 'tile'
              ? spec.mode === 'learn'
                ? 'Die Kachel bleibt angefangen. Beim nächsten Mal beginnt sie von vorn.'
                : spec.mode === 'relearn'
                  ? 'Deine bisherigen Antworten zählen für die Wiederholung. Die Kachel bleibt gelernt.'
                  : 'Du kannst die Kachel jederzeit wieder öffnen.'
              : spec.kind === 'exam'
                ? 'Die Prüfung wird dann nicht gewertet. Deine bisherigen Antworten zählen trotzdem für die Wiederholung.'
                : 'Deine bisherigen Antworten bleiben gespeichert.'}
          </p>
        }
        confirmLabel="Beenden"
        cancelLabel="Weiterlernen"
        onConfirm={() => {
          setConfirmClose(false)
          nav.back()
        }}
        onCancel={() => setConfirmClose(false)}
      />
    </div>
  )
}

function Empty({ text, onDone }: { text: string; onDone: () => void }) {
  return (
    <>
      <div className="lesson-content summary step-enter">
        <p className="summary-text">{text}</p>
      </div>
      <LessonFooter>
        <button type="button" className="btn btn-primary" onClick={onDone}>
          Zurück
        </button>
      </LessonFooter>
    </>
  )
}

function Summary({
  spec,
  session,
  hadStampToday,
  nav,
}: {
  spec: SessionSpec
  session: ReturnType<typeof startSession>
  hadStampToday: boolean
  nav: Navigation
}) {
  const { learn, courses } = useAppState()
  const { correct, total } = firstTryStats(session)
  const today = dayKey()
  const stampNow = hasStamp(learn.days[today])
  const streak = currentStreak(learn.days, today)
  const todayMs = learn.days[today]?.ms ?? 0
  const now = Date.now()

  let title: string
  let subtitle: string | null = null
  let nextReview: string | null = null
  let upNext: string | null = null
  let primary: { label: string; onClick: () => void }
  let secondary: { label: string; onClick: () => void } | null = null
  /** Prüfung: Ergebnis je Kachel, schwächste zuerst */
  let breakdown: { title: string; correct: number; total: number }[] = []

  if (spec.kind === 'exam') {
    title = 'Prüfung beendet'
    subtitle = spec.course.title
    const perTile = new Map<string, { title: string; correct: number; total: number }>()
    for (const ref of spec.refs) {
      const found = lookupQuestion(courses, ref)
      if (!found || !(found.key in session.firstTry)) continue
      const entry = perTile.get(ref.tileId) ?? { title: found.tile.title, correct: 0, total: 0 }
      entry.total++
      if (session.firstTry[found.key]) entry.correct++
      perTile.set(ref.tileId, entry)
    }
    breakdown = [...perTile.values()].sort((a, b) => a.correct / a.total - b.correct / b.total)
    primary = { label: 'Fertig', onClick: nav.back }
    secondary = {
      label: 'Neue Prüfung',
      onClick: () => nav.replace({ name: 'exam', courseId: spec.course.id, round: spec.round + 1 }),
    }
  } else if (spec.kind === 'tile') {
    const course = courses.find((c) => c.id === spec.course.id) ?? spec.course
    if (spec.mode === 'read') {
      title = 'Gelesen'
      subtitle = spec.tile.title
    } else if (spec.mode === 'relearn') {
      title = 'Erneut gelernt'
      subtitle = spec.tile.title
      const dues = tileQuestions(spec.tile)
        .map(({ step }) => learn.cards[cardKey(course.id, spec.tile.id, step)]?.due)
        .filter((due): due is number => due !== undefined)
      if (dues.length > 0) nextReview = `Nächste Wiederholung ${formatDue(Math.min(...dues), now)}`
    } else {
      title = 'Kachel geschafft!'
      subtitle = spec.tile.title
      const dues = tileQuestions(spec.tile)
        .map(({ step }) => learn.cards[cardKey(course.id, spec.tile.id, step)]?.due)
        .filter((due): due is number => due !== undefined)
      if (dues.length > 0) nextReview = `Erste Wiederholung ${formatDue(Math.min(...dues), now)}`
    }
    const next = spec.mode === 'learn' ? nextTile(course, learn) : undefined
    if (next) {
      upNext = `Als Nächstes: ${next.title}`
      primary = {
        label: 'Nächste Kachel',
        onClick: () => nav.replace({ name: 'tile', courseId: course.id, tileId: next.id, mode: 'learn' }),
      }
      secondary = { label: 'Zur Übersicht', onClick: nav.back }
    } else {
      primary = { label: 'Zur Übersicht', onClick: nav.back }
    }
  } else {
    title = 'Wissen gestärkt!'
    subtitle = spec.title
    primary = { label: 'Fertig', onClick: nav.back }
    // Fällige Runde: Sind noch Fragen fällig, holt der Knopf die nächsten; sonst geht es normal weiter
    const stillDue = spec.hard || spec.tileId ? 0 : dueCards(courses, learn, now, spec.courseId).length
    if (spec.due && stillDue === 0) upNext = 'Alle fälligen Fragen erledigt.'
    secondary = {
      label: stillDue > 0 ? `Nächste fällige (${stillDue})` : spec.due ? 'Weiter stärken' : 'Noch eine Runde',
      onClick: () => nav.replace({ name: 'review', courseId: spec.courseId, tileId: spec.tileId, round: spec.round + 1, hard: spec.hard }),
    }
  }

  const color = courseColor(spec.kind === 'review' ? { id: 'leenli', color: 'indigo' } : spec.course)
  const percent = total > 0 ? Math.round((correct / total) * 100) : 0

  return (
    <>
      <div className="lesson-content summary step-enter">
        <span className="summary-hex" style={{ '--course': color } as CSSProperties} aria-hidden="true">
          <Icon name={spec.kind === 'tile' ? 'check' : 'shield'} size={40} />
        </span>
        <h2 className="summary-title">{title}</h2>
        {subtitle && <p className="eyebrow">{subtitle}</p>}

        {total > 0 && (
          <p className="summary-score">
            <span className="summary-number">{correct}</span> von {total}{' '}
            {spec.kind === 'exam' ? `richtig (${percent} %)` : spec.kind === 'review' ? 'sofort gewusst' : 'auf Anhieb richtig'}
          </p>
        )}
        {breakdown.length > 0 && (
          <ul className="exam-breakdown" aria-label="Ergebnis je Kachel">
            {breakdown.map((entry) => (
              <li key={entry.title} className={entry.correct < entry.total ? 'exam-row exam-row--weak' : 'exam-row'}>
                <span>{entry.title}</span>
                <strong>
                  {entry.correct} / {entry.total}
                </strong>
              </li>
            ))}
          </ul>
        )}
        {spec.kind === 'exam' && breakdown.some((entry) => entry.correct < entry.total) && (
          <p className="summary-text">Kacheln mit Fehlern stehen oben. Im Kursblatt kannst du sie nochmal lesen.</p>
        )}
        {nextReview && <p className="summary-text">{nextReview}</p>}
        {upNext && <p className="summary-text">{upNext}</p>}

        {stampNow && (
          <p className="summary-stamp">
            <Icon name="hexFilled" size={18} />
            {!hadStampToday ? `Neuer Lerntag! Serie: ${streak} ${streak === 1 ? 'Tag' : 'Tage'}` : `Serie: ${streak} ${streak === 1 ? 'Tag' : 'Tage'}`}
          </p>
        )}
        {todayMs > 0 && <p className="summary-text summary-today">Heute gelernt: {formatStudyTime(todayMs)}</p>}
      </div>

      <LessonFooter>
        {secondary && (
          <button type="button" className="btn btn-secondary" onClick={secondary.onClick}>
            {secondary.label}
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={primary.onClick}>
          {primary.label}
        </button>
      </LessonFooter>
    </>
  )
}

/** „Wissen stärken“: wählt die Fragen der Runde einmal beim Öffnen */
export function ReviewSession({
  courseId,
  tileId,
  round,
  hard = false,
  nav,
}: {
  courseId?: string
  /** nur die Fragen dieser Kachel */
  tileId?: string
  round: number
  /** nur Fragen, die schon mehrfach falsch waren */
  hard?: boolean
  nav: Navigation
}) {
  const [spec] = useState<SessionSpec>(() => {
    const { courses, learn, settings } = getAppState()
    const now = Date.now()
    const tileCourse = tileId ? courses.find((c) => c.id === courseId) : undefined
    const tile = tileCourse?.tiles.find((t) => t.id === tileId)
    if (tileCourse && tile) {
      const refs = pickForTile(tileCourse, tile, learn)
      return { kind: 'review', refs, title: `Wissen stärken: ${tile.title}`, round, courseId, tileId }
    }
    const due = !hard && dueCards(courses, learn, now, courseId).length > 0
    const refs = hard
      ? groupByCourse(hardCards(courses, learn, courseId).slice(0, settings.reviewBatch), courses)
      : pickForReview(courses, learn, now, settings.reviewBatch, courseId)
    const course = courseId ? courses.find((c) => c.id === courseId) : undefined
    const what = hard ? 'Schwierige Fragen' : due ? 'Fällige Wiederholungen' : 'Wissen stärken'
    return { kind: 'review', refs, title: course ? `${what}: ${course.title}` : what, round, courseId, hard, due }
  })
  return <SessionScreen spec={spec} nav={nav} />
}

/** Prüfung über einen Kurs: wählt die Fragen einmal beim Öffnen */
export function ExamSession({ course, round, nav }: { course: Course; round: number; nav: Navigation }) {
  const [spec] = useState<SessionSpec>(() => ({ kind: 'exam', course, refs: pickForExam(course, EXAM.size, Math.random, getAppState().learn), round }))
  return <SessionScreen spec={spec} nav={nav} />
}

/** „Schlau lernen“: entscheidet einmal beim Öffnen, was gerade am sinnvollsten ist */
export function SmartSession({ nav }: { nav: Navigation }) {
  const [plan] = useState(() => {
    const { courses, learn, settings } = getAppState()
    return planSmartSession(courses, learn, Date.now(), settings.reviewBatch)
  })
  if (plan.kind === 'tile') {
    const mode = plan.reason === 'added' ? 'relearn' : 'learn'
    return <SessionScreen spec={{ kind: 'tile', course: plan.course, tile: plan.tile, mode }} nav={nav} />
  }
  if (plan.kind === 'review') {
    const title = plan.reason === 'due' ? 'Fällige Wiederholungen' : 'Wissen stärken'
    return <SessionScreen spec={{ kind: 'review', refs: plan.refs, title, round: 1, due: plan.reason === 'due' }} nav={nav} />
  }
  return <SessionScreen spec={{ kind: 'review', refs: [], title: 'Schlau lernen', round: 1 }} nav={nav} />
}
