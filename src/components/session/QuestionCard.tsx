import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { draftCorrect, draftReady, initialDraft, matchPlace, type Draft } from '../../lib/answers.ts'
import { CLOZE_GAP } from '../../lib/importer.ts'
import {
  correctLabel,
  correctValue,
  orderCorrect,
  questionChoices,
  questionText,
  shuffledIndices,
  sortCorrect,
  stripMarkup,
  type Choice,
} from '../../lib/model.ts'
import type { QuestionStep } from '../../lib/types.ts'
import { isOnButton, useKeydown } from '../../lib/useKeydown.ts'
import { Icon } from '../Icon.tsx'
import { InlineText, RichText } from '../RichText.tsx'
import { sideBySide } from '../../lib/pyramid.ts'
import { Levels, type LevelView } from './Levels.tsx'
import { EstimateSlider, HotspotImage, MatchPairs, MultiOptions, NumberInput, toggleMulti } from './AnswerInputs.tsx'
import { CaseStudy } from './CaseStudy.tsx'
import { Figure } from './PageView.tsx'

interface Result {
  correct: boolean
  /** gewählte Antwort; null = „Weiß ich nicht“ */
  selected: number | null
}

/** Alles, was nötig ist, um eine beantwortete Frage beim Zurückblättern genauso wieder zu zeigen */
export interface QuestionSnapshot {
  order: number[]
  result: Result
  revealed: boolean
  picked: number[]
  /** Zuordnen: Gruppe je Eintrag (-1 = noch nicht einsortiert) */
  placement?: number[]
  /** Zahl, mehrere richtige, Paare, Schätzen, Bild: die Eingabe */
  draft?: Draft | null
  /** Fallstudie: die Teilfragen */
  parts?: CaseSnapshot
}

/** Fallstudie: Stand und Ergebnis je Teilfrage */
export interface CaseSnapshot {
  parts: (QuestionSnapshot | undefined)[]
  correct: boolean[]
}

const KIND_LABEL: Record<QuestionStep['type'], string> = {
  choice: 'Frage',
  binary: 'Entweder oder',
  truefalse: 'Stimmt das?',
  cloze: 'Lückentext',
  recall: 'Karteikarte',
  order: 'Reihenfolge',
  sort: 'Zuordnen',
  number: 'Zahl eingeben',
  multi: 'Mehrere richtig',
  match: 'Paare verbinden',
  estimate: 'Schätzen',
  hotspot: 'Bild antippen',
  case: 'Fallstudie',
}

/** Erste Anzeige: Antworten mischen (bei Reihenfolge und Paaren nie schon richtig) */
function initialOrder(step: QuestionStep): number[] {
  switch (step.type) {
    case 'order':
      return scrambled(step.items.length)
    case 'match':
      return scrambled(step.pairs.length)
    case 'sort':
      return shuffledIndices(step.items.length)
    case 'choice':
    case 'binary':
    case 'cloze':
    case 'multi':
      return shuffledIndices(step.options.length)
    default:
      return []
  }
}

/** Wischweg (px), ab dem bei Entweder-oder eine Antwort gewählt ist */
const SWIPE = 50

/** Zufällige Reihenfolge, die nicht schon die richtige ist (sonst wäre die Aufgabe gelöst) */
function scrambled(count: number): number[] {
  for (let attempt = 0; attempt < 8; attempt++) {
    const order = shuffledIndices(count)
    if (order.some((value, i) => value !== i)) return order
  }
  return Array.from({ length: count }, (_, i) => (i + 1) % count)
}

export function QuestionCard({
  step,
  context,
  retry,
  exam = false,
  saved,
  remaining = 0,
  onAnswer,
  onNext,
  onReread,
  embedded = false,
  partLabel,
  nextLabel,
}: {
  step: QuestionStep
  /** z. B. Kachel-Titel, unten auf der Karte */
  context: string
  retry: boolean
  /** Schritte, die nach dieser Karte noch kommen (Stapel dahinter und „noch …“ oben) */
  remaining?: number
  /** Prüfung: keine Rückmeldung, nach der Antwort geht es sofort weiter */
  exam?: boolean
  /** schon beantwortet (beim Zurückblättern): nur ansehen, nicht neu antworten */
  saved?: QuestionSnapshot
  onAnswer: (correct: boolean, snapshot: QuestionSnapshot) => void
  onNext: () => void
  /** nach dem Antworten: die Seite öffnen, auf der der Inhalt steht (nicht in Prüfungen) */
  onReread?: () => void
  /** Teilfrage einer Fallstudie: ohne Kartenrahmen, ohne Wiederholungshinweis */
  embedded?: boolean
  /** Teilfrage: „Teil a) von 3“ statt der Fragenart */
  partLabel?: string
  /** Teilfrage: Text des Weiter-Knopfs; ohne Angabe (letzter Teil) kein Knopf */
  nextLabel?: string
}) {
  // Antworten einmal pro Anzeige mischen
  const [order] = useState(() => saved?.order ?? initialOrder(step))
  const [result, setResult] = useState<Result | null>(saved?.result ?? null)
  /** Karteikarte: Antwort aufgedeckt */
  const [revealed, setRevealed] = useState(saved?.revealed ?? false)
  /** Reihenfolge: bisher gewählte Einträge (Nummern aus `items`) */
  const [picked, setPicked] = useState<number[]>(saved?.picked ?? [])
  /** Zuordnen: Gruppe je Eintrag; `picked` hält dazu die Reihenfolge des Einsortierens */
  const [placement, setPlacement] = useState<number[]>(
    () => saved?.placement ?? (step.type === 'sort' ? step.items.map(() => -1) : []),
  )
  /** Zahl, mehrere richtige, Paare, Schätzen, Bild: die bisherige Eingabe */
  const [draft, setDraft] = useState<Draft | null>(() => saved?.draft ?? initialDraft(step))
  /** Fallstudie: Ergebnis der Teilfragen */
  const [caseSnap, setCaseSnap] = useState<CaseSnapshot | undefined>(saved?.parts)
  const feedbackRef = useRef<HTMLDivElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const swipeStart = useRef<number | null>(null)
  /** Beim Zurückblättern nicht ans Kartenende springen */
  const restored = useRef(saved !== undefined)

  const finish = (next: Result, revealedNow = revealed, partsNow = caseSnap) => {
    if (result) return
    setResult(next)
    onAnswer(next.correct, { order, result: next, revealed: revealedNow, picked, placement, draft, parts: partsNow })
    if (exam) onNext()
  }

  useEffect(() => {
    if (!result || (embedded && !nextLabel)) return
    if (restored.current) {
      restored.current = false
      return
    }
    actionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    nextRef.current?.focus({ preventScroll: true })
  }, [result])

  // ---- Fragen mit vorgegebenen Antworten ----
  const optionStep =
    step.type === 'choice' || step.type === 'binary' || step.type === 'cloze' || step.type === 'truefalse' ? step : null
  const choices = optionStep ? questionChoices(optionStep, order) : []
  const correct = optionStep ? correctValue(optionStep) : -1
  const decide = (selected: number | null) => finish({ selected, correct: selected !== null && selected === correct })

  // ---- Karteikarte ----
  const reveal = () => {
    if (!result) setRevealed(true)
  }

  // ---- Reihenfolge ----
  const orderDone = step.type === 'order' && picked.length === step.items.length
  const pick = (item: number) => {
    if (!result && !picked.includes(item)) setPicked([...picked, item])
  }
  const unpick = (item: number) => {
    if (!result) setPicked(picked.filter((p) => p !== item))
  }
  const checkOrder = () => step.type === 'order' && finish({ selected: 1, correct: orderCorrect(step, picked) })

  // ---- Zuordnen ----
  /** nächste Karte vom Stapel */
  const current = step.type === 'sort' ? order.find((item) => placement[item] === -1) : undefined
  const sortDone = step.type === 'sort' && current === undefined
  const place = (group: number) => {
    if (result || current === undefined) return
    setPlacement(placement.map((g, i) => (i === current ? group : g)))
    setPicked([...picked, current])
  }
  const takeBack = (item: number) => {
    if (result) return
    setPlacement(placement.map((g, i) => (i === item ? -1 : g)))
    setPicked(picked.filter((p) => p !== item))
  }
  const checkSort = () => step.type === 'sort' && finish({ selected: 1, correct: sortCorrect(step, placement) })

  // ---- Zahl, mehrere richtige, Paare, Schätzen, Bild ----
  const ready = draftReady(step, draft)
  const checkDraft = () => {
    if (ready) finish({ selected: 1, correct: draftCorrect(step, draft) })
  }

  // ---- Fallstudie ----
  const caseDone = (correct: boolean, snapshot: CaseSnapshot) => {
    setCaseSnap(snapshot)
    finish({ selected: 1, correct }, revealed, snapshot)
  }

  const giveUp = () => {
    setRevealed(true)
    finish({ selected: null, correct: false }, true)
  }

  useKeydown((event) => {
    if (result) {
      if (event.key === 'Enter' && !isOnButton(event)) {
        event.preventDefault()
        onNext()
      }
      return
    }
    if (step.type === 'case' || step.type === 'number') {
      // Fallstudie: die Teilfragen reagieren selbst; Zahl: Enter im Eingabefeld prüft
      return
    } else if (draft) {
      if (draft.kind === 'multi' && /^[1-9]$/.test(event.key)) {
        const option = order[Number(event.key) - 1]
        if (option !== undefined) setDraft(toggleMulti(draft, option))
      } else if (draft.kind === 'match' && /^[1-9]$/.test(event.key)) {
        const free = order.filter((pair) => !draft.assign.includes(pair))
        const pair = free[Number(event.key) - 1]
        if (pair !== undefined) setDraft(matchPlace(draft, pair))
      } else if (event.key === 'Enter' && ready && !isOnButton(event)) {
        event.preventDefault()
        checkDraft()
      }
    } else if (step.type === 'recall') {
      if (!revealed && (event.key === 'Enter' || event.key === ' ') && !isOnButton(event)) {
        event.preventDefault()
        reveal()
      } else if (revealed && (event.key === '1' || event.key === '2')) {
        finish({ selected: 1, correct: event.key === '1' })
      }
    } else if (step.type === 'order') {
      if (/^[1-9]$/.test(event.key)) {
        const item = order.filter((i) => !picked.includes(i))[Number(event.key) - 1]
        if (item !== undefined) pick(item)
      } else if (event.key === 'Backspace' && picked.length > 0) {
        unpick(picked[picked.length - 1])
      } else if (event.key === 'Enter' && orderDone && !isOnButton(event)) {
        event.preventDefault()
        checkOrder()
      }
    } else if (step.type === 'sort') {
      if (/^[1-9]$/.test(event.key) && Number(event.key) <= step.groups.length) {
        place(Number(event.key) - 1)
      } else if (event.key === 'Backspace' && picked.length > 0) {
        takeBack(picked[picked.length - 1])
      } else if (event.key === 'Enter' && sortDone && !isOnButton(event)) {
        event.preventDefault()
        checkSort()
      }
    } else if (step.type === 'binary' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault()
      decide(choices[event.key === 'ArrowUp' ? 0 : 1].value)
    } else if (/^[1-9]$/.test(event.key)) {
      const choice = choices[Number(event.key) - 1]
      if (choice) decide(choice.value)
    }
  })

  const stateOf = (choice: Choice) =>
    !result
      ? 'idle'
      : choice.value === correct
        ? 'correct'
        : choice.value === result.selected
          ? 'wrong'
          : 'dimmed'

  /** `key`: Ziffer der Taste (1, 2, …), dieselbe wie auf der Tastatur */
  const option = (choice: Choice, extra = '', key?: number) => {
    const state = stateOf(choice)
    return (
      <button
        key={choice.value}
        type="button"
        className={`q-option ${extra}`}
        data-state={state}
        disabled={result !== null}
        onClick={() => decide(choice.value)}
      >
        {key !== undefined && (
          <span className="q-option-key" aria-hidden="true">
            {key}
          </span>
        )}
        <span className="q-option-label"><RichText text={choice.label} /></span>
        {state === 'correct' && <Icon name="check" size={20} />}
        {state === 'wrong' && <Icon name="close" size={20} />}
      </button>
    )
  }

  // Entweder-oder: nach oben bzw. unten wischen
  const onPointerDown = (event: PointerEvent) => {
    if (step.type === 'binary' && !result) swipeStart.current = event.clientY
  }
  const onPointerUp = (event: PointerEvent) => {
    if (swipeStart.current === null) return
    const dy = event.clientY - swipeStart.current
    swipeStart.current = null
    if (Math.abs(dy) >= SWIPE) decide(choices[dy < 0 ? 0 : 1].value)
  }

  let body: ReactNode
  if (step.type === 'recall') {
    body = (
      <>
        <h2 className="q-title"><RichText text={step.question} /></h2>
        {!revealed ? (
          <>
            <p className="q-hint">
              {step.answerImage
                ? 'Skizziere oder schreib die Antwort erst auf Papier. Dann decke sie auf und vergleiche.'
                : 'Sag dir die Antwort erst selbst, am besten laut. Dann decke sie auf.'}
            </p>
            <button type="button" className="q-reveal" onClick={reveal}>
              Antwort zeigen
            </button>
          </>
        ) : (
          <>
            <div className="q-answer">
              <span className="q-answer-label">Antwort</span>
              <p>
                <RichText text={step.answer} />
              </p>
              {step.answerImage && <Figure image={step.answerImage} />}
            </div>
            {!result && (
              <div className="q-options q-options--row">
                <button type="button" className="q-option" onClick={() => finish({ selected: 1, correct: true })}>
                  <span className="q-option-label">Gewusst</span>
                </button>
                <button type="button" className="q-option" onClick={() => finish({ selected: 1, correct: false })}>
                  <span className="q-option-label">Nicht gewusst</span>
                </button>
              </div>
            )}
          </>
        )}
      </>
    )
  } else if (step.type === 'order') {
    const rest = order.filter((item) => !picked.includes(item))
    const items = step.items
    const levels: LevelView[] = items.map((_, position) => {
      const item = picked[position]
      return {
        label: item === undefined ? '' : <InlineText text={items[item]} />,
        state: item === undefined ? 'empty' : !result ? 'idle' : item === position ? 'correct' : 'wrong',
        ariaLabel:
          item === undefined
            ? `Stufe ${position + 1} von unten, noch frei`
            : `Stufe ${position + 1}: ${stripMarkup(items[item])}, wieder entfernen`,
        onTap: item === undefined || result ? undefined : () => unpick(item),
      }
    })
    body = (
      <>
        <h2 className="q-title"><RichText text={step.question} /></h2>
        {step.shape === 'pyramid' ? (
          <Levels shape="pyramid" levels={levels} />
        ) : (
        <ol className="q-order" aria-label="Deine Reihenfolge">
          {step.items.map((_, position) => {
            const item = picked[position]
            const state = item === undefined ? 'empty' : !result ? 'idle' : item === position ? 'correct' : 'wrong'
            return (
              <li key={position}>
                <button
                  type="button"
                  className="q-order-slot"
                  data-state={state}
                  disabled={item === undefined || result !== null}
                  aria-label={item === undefined ? `Platz ${position + 1}, noch frei` : `${stripMarkup(step.items[item])}, wieder entfernen`}
                  onClick={() => item !== undefined && unpick(item)}
                >
                  <span className="q-order-number">{position + 1}</span>
                  <span className="q-option-label">{item !== undefined && <RichText text={step.items[item]} />}</span>
                  {state === 'correct' && <Icon name="check" size={20} />}
                  {state === 'wrong' && <Icon name="close" size={20} />}
                </button>
              </li>
            )
          })}
        </ol>
        )}
        {rest.length > 0 && !result && (
          <div className="q-options q-options--chips">
            {rest.map((item) => (
              <button key={item} type="button" className="q-option" onClick={() => pick(item)}>
                <span className="q-option-label"><RichText text={step.items[item]} /></span>
              </button>
            ))}
          </div>
        )}
        {!result && (
          <p className="q-hint">
            {step.shape === 'pyramid'
              ? 'Tippe die Einträge an. Die Pyramide wächst von unten nach oben.'
              : 'Tippe die Einträge in der richtigen Reihenfolge an.'}
          </p>
        )}
      </>
    )
  } else if (step.type === 'sort') {
    const levels: LevelView[] = step.groups.map((group, g) => {
      const inside = picked.filter((item) => placement[item] === g)
      return {
        label: (
          <span className="q-level-group">
            <InlineText text={group} />
          </span>
        ),
        chips: inside.length > 0 && (
          <span className="q-level-chips">
            {inside.map((item) => {
              const state = !result ? 'idle' : step.items[item].group === g ? 'correct' : 'wrong'
              return (
                <button
                  key={item}
                  type="button"
                  className="q-chip"
                  data-state={state}
                  disabled={result !== null}
                  aria-label={`${stripMarkup(step.items[item].text)}, zurück auf den Stapel`}
                  onClick={() => takeBack(item)}
                >
                  <InlineText text={step.items[item].text} />
                  {state === 'correct' && <Icon name="check" size={14} />}
                  {state === 'wrong' && <Icon name="close" size={14} />}
                </button>
              )
            })}
          </span>
        ),
        state: 'idle',
        ariaLabel: current === undefined ? stripMarkup(group) : `Hierher einsortieren: ${stripMarkup(group)}`,
        onTap: current === undefined || result ? undefined : () => place(g),
      }
    })
    const left = order.filter((item) => placement[item] === -1).length
    body = (
      <>
        <h2 className="q-title"><RichText text={step.question} /></h2>
        <Levels shape={step.shape} columns={sideBySide(step)} levels={levels} />
        {!result && current !== undefined && (
          <div className="q-stack" data-more={left > 1 ? (left > 2 ? 2 : 1) : 0}>
            <div key={current} className="q-stack-card" aria-live="polite">
              <RichText text={step.items[current].text} />
            </div>
          </div>
        )}
        {!result && (
          <p className="q-hint">
            {current !== undefined
              ? step.shape === 'pyramid'
                ? 'Tippe die Stufe an, zu der die Karte gehört.'
                : 'Tippe die Gruppe an, zu der die Karte gehört.'
              : 'Alles einsortiert. Ein Kärtchen antippen legt es zurück.'}
          </p>
        )}
      </>
    )
  } else if (step.type === 'number' && draft?.kind === 'number') {
    body = (
      <>
        <h2 className="q-title"><RichText text={step.question} /></h2>
        <NumberInput step={step} draft={draft} onChange={setDraft} answered={result !== null} onSubmit={checkDraft} />
        {!result && <p className="q-hint">Komma oder Punkt als Dezimalzeichen. Enter oder „Prüfen“ wertet aus.</p>}
      </>
    )
  } else if (step.type === 'multi' && draft?.kind === 'multi') {
    body = (
      <>
        <h2 className="q-title"><RichText text={step.question} /></h2>
        {!result && <p className="q-hint">Mehrere Antworten können richtig sein. Wähle alle, die stimmen.</p>}
        <MultiOptions step={step} draft={draft} onChange={setDraft} answered={result !== null} order={order} />
      </>
    )
  } else if (step.type === 'match' && draft?.kind === 'match') {
    body = (
      <>
        <h2 className="q-title"><RichText text={step.question} /></h2>
        <MatchPairs step={step} draft={draft} onChange={setDraft} answered={result !== null} order={order} />
        {!result && (
          <p className="q-hint">
            Tippe das passende Kärtchen für die markierte Zeile an. Eine Zeile antippen wählt sie aus oder löst ihr Paar.
          </p>
        )}
      </>
    )
  } else if (step.type === 'estimate' && draft?.kind === 'estimate') {
    body = (
      <>
        <h2 className="q-title"><RichText text={step.question} /></h2>
        <EstimateSlider step={step} draft={draft} onChange={setDraft} answered={result !== null} />
      </>
    )
  } else if (step.type === 'hotspot' && draft?.kind === 'hotspot') {
    body = (
      <>
        <h2 className="q-title"><RichText text={step.question} /></h2>
        <HotspotImage step={step} draft={draft} onChange={setDraft} answered={result !== null} />
        {!result && <p className="q-hint">Tippe auf die Stelle im Bild. Du kannst neu tippen, bis du prüfst.</p>}
      </>
    )
  } else if (step.type === 'case') {
    body = <CaseStudy step={step} exam={exam} saved={saved?.parts} onDone={caseDone} />
  } else if (step.type === 'binary') {
    body = (
      <div className="q-binary" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
        {option(choices[0], 'q-option--wide')}
        <Icon name="arrowUp" size={28} />
        <h2 className="q-title"><RichText text={step.question} /></h2>
        <Icon name="arrowDown" size={28} />
        {option(choices[1], 'q-option--wide')}
      </div>
    )
  } else if (step.type === 'cloze') {
    const [before, after] = step.text.split(CLOZE_GAP)
    const filled = result ? <InlineText text={step.options[step.answer]} /> : null
    body = (
      <>
        <h2 className="q-title q-cloze">
          <InlineText text={before} />
          <span className={filled ? 'q-gap q-gap--filled' : 'q-gap'}>{filled ?? '\u2003\u2003\u2003'}</span>
          <InlineText text={after ?? ''} />
        </h2>
        <div className="q-options q-options--chips">{choices.map((choice, i) => option(choice, '', i + 1))}</div>
      </>
    )
  } else if (step.type === 'truefalse') {
    body = (
      <>
        <h2 className="q-title"><RichText text={step.statement} /></h2>
        <div className="q-options q-options--row">{choices.map((choice, i) => option(choice, '', i + 1))}</div>
      </>
    )
  } else if (step.type === 'choice') {
    body = (
      <>
        <h2 className="q-title"><RichText text={step.question} /></h2>
        <div className="q-options">{choices.map((choice, i) => option(choice, '', i + 1))}</div>
      </>
    )
  }

  const feedbackTitle = !result
    ? ''
    : result.correct
      ? step.type === 'recall'
        ? 'Gewusst!'
        : 'Richtig!'
      : result.selected === null || step.type === 'recall'
        ? 'Kein Problem, jetzt weißt du es.'
        : 'Nicht ganz.'

  const caseRight = caseSnap?.correct.filter(Boolean).length ?? 0
  const usesCheck = step.type === 'order' || step.type === 'sort' || draft !== null

  const content = (
    <>
        <div className="q-head">
          <span className="q-head-kind">
            <Icon name={retry ? 'shieldFilled' : 'shield'} size={16} />
            {partLabel ?? (retry ? 'Noch einmal' : KIND_LABEL[step.type])}
          </span>
          {remaining > 0 && <span className="q-head-left">noch {remaining}</span>}
        </div>

        {body}

        {result && !exam && (
          <div ref={feedbackRef} className="q-feedback" role="status">
            <p className="q-feedback-title">{feedbackTitle}</p>
            {step.type === 'case' && caseSnap && (
              <p className="q-feedback-solution">
                {caseRight} von {step.parts.length} Teilen richtig.
                {caseRight < step.parts.length && ' Gewertet wird die Fallstudie als Ganzes.'}
              </p>
            )}
            {!result.correct && step.type === 'match' && (
              <div className="q-feedback-solution">
                <p>Richtige Paare:</p>
                <ul className="q-solution-list q-solution-sort">
                  {step.pairs.map((pair, i) => (
                    <li key={i}>
                      <strong><InlineText text={pair.left} /></strong>
                      {' → '}
                      <InlineText text={pair.right} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!result.correct && step.type === 'hotspot' && (
              <p className="q-feedback-solution">Die richtige Stelle ist im Bild markiert.</p>
            )}
            {!result.correct && step.type === 'sort' && (
              <div className="q-feedback-solution">
                <p>So gehört es:</p>
                <ul className="q-solution-list q-solution-sort">
                  {(step.shape === 'pyramid' ? [...step.groups.keys()].reverse() : [...step.groups.keys()]).map((g) => (
                    <li key={g}>
                      <strong><InlineText text={step.groups[g]} /></strong>
                      {': '}
                      {step.items.filter((item) => item.group === g).map((item, k) => (
                        <span key={k}>
                          {k > 0 && ', '}
                          <InlineText text={item.text} />
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!result.correct && step.type === 'order' && (
              <div className="q-feedback-solution">
                <p>{step.shape === 'pyramid' ? 'Richtig ist, von unten nach oben:' : 'Richtige Reihenfolge:'}</p>
                <ol className="q-solution-list">
                  {step.items.map((item, i) => (
                    <li key={i}>
                      <RichText text={item} />
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {!result.correct && (optionStep || step.type === 'number' || step.type === 'multi') && (
              <p className="q-feedback-solution">
                {step.type === 'truefalse' ? (
                  correctLabel(step)
                ) : (
                  <>
                    Richtig ist: „<RichText text={correctLabel(step)} />“
                  </>
                )}
              </p>
            )}
            {step.explanation && (
              <p>
                <RichText text={step.explanation} />
              </p>
            )}
            {!result.correct && !embedded && (
              <p className="q-feedback-again">
                <Icon name="shieldFilled" size={14} /> Diese Frage kommt am Ende noch einmal.
              </p>
            )}
          </div>
        )}

        <div ref={actionsRef} className="q-actions">
          {result && onReread && !exam ? (
            <button type="button" className="q-btn q-btn--light q-btn--reread" onClick={onReread}>
              <Icon name="book" size={18} />
              Nachlesen
            </button>
          ) : (
            step.type !== 'case' &&
            !(embedded && result) && (
              <button
                type="button"
                className="q-btn q-btn--light"
                disabled={result !== null || (step.type === 'recall' && revealed)}
                onClick={giveUp}
              >
                Weiß ich nicht
              </button>
            )
          )}
          {usesCheck && !result ? (
            <button
              type="button"
              className="q-btn q-btn--next"
              disabled={step.type === 'order' ? !orderDone : step.type === 'sort' ? !sortDone : !ready}
              onClick={step.type === 'order' ? checkOrder : step.type === 'sort' ? checkSort : checkDraft}
            >
              Prüfen
            </button>
          ) : (
            !exam &&
            (!embedded || nextLabel) && (
              <button ref={nextRef} type="button" className="q-btn q-btn--next" disabled={result === null} onClick={onNext}>
                {embedded ? nextLabel : 'Weiter'}
              </button>
            )
          )}
        </div>
    </>
  )

  // Teilfrage einer Fallstudie: ohne eigenen Kartenrahmen
  if (embedded) {
    return (
      <section className="q-part" aria-label={partLabel}>
        {content}
      </section>
    )
  }

  // Stapel: höchstens zwei Karten dahinter, auch wenn noch mehr kommen
  return (
    <div className="card-stack" data-more={Math.min(2, Math.max(0, remaining))}>
      <div className="session-card question-card step-enter" aria-label={stripMarkup(questionText(step))}>
        {content}

        <footer className="q-footer">
          <span className="q-footer-context">{context}</span>
        </footer>
      </div>
    </div>
  )
}
