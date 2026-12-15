// Eingaben der Fragetypen mit Entwurf (siehe lib/answers.ts): Zahl eintippen, mehrere
// richtige, Paare verbinden, Schätzen, Bild antippen. Die Fragekarte hält den Entwurf,
// zeigt „Prüfen“ und wertet aus; hier steht nur die Bedienung.

import { useRef, useState, type PointerEvent } from 'react'
import {
  estimateAccept,
  estimatePosition,
  estimateValue,
  formatNumber,
  matchPlace,
  matchSelect,
  numberCorrect,
  parseNumber,
  toggleSign,
  withUnit,
  type Draft,
} from '../../lib/answers.ts'
import { stripMarkup } from '../../lib/model.ts'
import type { EstimateStep, HotspotStep, MatchStep, MultiStep, NumberStep } from '../../lib/types.ts'
import { Icon } from '../Icon.tsx'
import { InlineText, RichText } from '../RichText.tsx'

type Of<K extends Draft['kind']> = Extract<Draft, { kind: K }>

interface InputProps<S, K extends Draft['kind']> {
  step: S
  draft: Of<K>
  onChange: (draft: Of<K>) => void
  /** beantwortet? Dann nur noch ansehen */
  answered: boolean
  /** Enter im Eingabefeld */
  onSubmit?: () => void
}

// ---------------------------------------------------------------------------

export function NumberInput({ step, draft, onChange, answered, onSubmit }: InputProps<NumberStep, 'number'>) {
  const value = parseNumber(draft.text)
  const state = !answered ? 'idle' : value !== null && numberCorrect(step, value) ? 'correct' : 'wrong'
  return (
    <form
      className="q-number"
      data-state={state}
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit?.()
      }}
    >
      <input
        className="q-number-input"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="done"
        aria-label={step.unit ? `Ergebnis in ${step.unit}` : 'Ergebnis'}
        placeholder="Ergebnis"
        value={draft.text}
        readOnly={answered}
        onChange={(event) => onChange({ kind: 'number', text: event.target.value })}
      />
      {!answered && (
        // Die Zahlentastatur des iPhones hat kein Minus: Vorzeichen per Knopf wechseln
        <button
          type="button"
          className="q-number-sign"
          aria-label="Vorzeichen wechseln"
          onClick={() => onChange({ kind: 'number', text: toggleSign(draft.text) })}
        >
          ±
        </button>
      )}
      {step.unit && <span className="q-number-unit">{step.unit}</span>}
      {state === 'correct' && <Icon name="check" size={20} />}
      {state === 'wrong' && <Icon name="close" size={20} />}
    </form>
  )
}

// ---------------------------------------------------------------------------

export function MultiOptions({ step, draft, onChange, answered, order }: InputProps<MultiStep, 'multi'> & { order: number[] }) {
  const toggle = (option: number) => {
    if (answered) return
    const chosen = draft.chosen.includes(option) ? draft.chosen.filter((c) => c !== option) : [...draft.chosen, option]
    onChange({ kind: 'multi', chosen })
  }
  return (
    <div className="q-options" role="group" aria-label="Antworten, mehrere können richtig sein">
      {order.map((option, i) => {
        const chosen = draft.chosen.includes(option)
        const right = step.answers.includes(option)
        const state = !answered ? (chosen ? 'chosen' : 'idle') : right ? (chosen ? 'correct' : 'missed') : chosen ? 'wrong' : 'dimmed'
        return (
          <button
            key={option}
            type="button"
            className="q-option q-option--multi"
            data-state={state}
            aria-pressed={chosen}
            disabled={answered}
            onClick={() => toggle(option)}
          >
            <span className="q-option-key" aria-hidden="true">
              {i + 1}
            </span>
            <span className="q-option-label">
              <RichText text={step.options[option]} />
            </span>
            <span className="q-check" aria-hidden="true">
              {(chosen || state === 'missed') && <Icon name="check" size={16} />}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Tastatur: Ziffer schaltet die Antwort an dieser Stelle um */
export function toggleMulti(draft: Of<'multi'>, option: number): Of<'multi'> {
  const chosen = draft.chosen.includes(option) ? draft.chosen.filter((c) => c !== option) : [...draft.chosen, option]
  return { kind: 'multi', chosen }
}

// ---------------------------------------------------------------------------

export function MatchPairs({ step, draft, onChange, answered, order }: InputProps<MatchStep, 'match'> & { order: number[] }) {
  const free = order.filter((pair) => !draft.assign.includes(pair))
  return (
    <>
      <ol className="q-match" aria-label="Paare">
        {step.pairs.map((pair, left) => {
          const placed = draft.assign[left]
          const active = !answered && left === draft.active
          const state = !answered ? (placed >= 0 ? 'idle' : active ? 'active' : 'empty') : placed === left ? 'correct' : 'wrong'
          return (
            <li key={left}>
              <button
                type="button"
                className="q-match-row"
                data-state={state}
                disabled={answered}
                aria-label={
                  placed >= 0
                    ? `${stripMarkup(pair.left)}: ${stripMarkup(step.pairs[placed].right)}, wieder lösen`
                    : `${stripMarkup(pair.left)}: noch frei${active ? ', als Nächstes' : ''}`
                }
                onClick={() => onChange(matchSelect(draft, left))}
              >
                <span className="q-match-left">
                  <InlineText text={pair.left} />
                </span>
                <span className="q-match-right">
                  {placed >= 0 ? <InlineText text={step.pairs[placed].right} /> : active ? '?' : ''}
                </span>
                {state === 'correct' && <Icon name="check" size={18} />}
                {state === 'wrong' && <Icon name="close" size={18} />}
              </button>
            </li>
          )
        })}
      </ol>
      {!answered && free.length > 0 && (
        <div className="q-options q-options--chips">
          {free.map((pair) => (
            <button key={pair} type="button" className="q-option" onClick={() => onChange(matchPlace(draft, pair))}>
              <span className="q-option-label">
                <RichText text={step.pairs[pair].right} />
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------

const RANGE_STEPS = 1000

export function EstimateSlider({ step, draft, onChange, answered }: InputProps<EstimateStep, 'estimate'>) {
  const value = estimateValue(step, draft.position)
  const [from, to] = estimateAccept(step)
  const at = (v: number) => `${(estimatePosition(step, v) * 100).toFixed(2)}%`
  return (
    <div className="q-estimate" data-state={answered ? 'answered' : draft.moved ? 'moved' : 'idle'}>
      <output className="q-estimate-value" aria-live="polite">
        {draft.moved || answered ? withUnit(value, step.unit) : 'Schieb den Regler'}
      </output>
      <div className="q-estimate-track">
        {answered && (
          <>
            <span className="q-estimate-accept" style={{ left: at(from), width: `calc(${at(to)} - ${at(from)})` }} />
            <span className="q-estimate-answer" style={{ left: at(step.answer) }} />
          </>
        )}
        <input
          type="range"
          className="q-estimate-range"
          min={0}
          max={RANGE_STEPS}
          step={1}
          value={Math.round(draft.position * RANGE_STEPS)}
          disabled={answered}
          aria-valuetext={withUnit(value, step.unit)}
          aria-label="Dein Schätzwert"
          onChange={(event) => onChange({ kind: 'estimate', position: Number(event.target.value) / RANGE_STEPS, moved: true })}
        />
      </div>
      <div className="q-estimate-scale" aria-hidden="true">
        <span>{withUnit(step.min, step.unit)}</span>
        <span>{withUnit(step.max, step.unit)}</span>
      </div>
      {answered && (
        <p className="q-estimate-note">
          Richtig gilt {formatNumber(from)} bis {withUnit(to, step.unit)}, am besten {withUnit(step.answer, step.unit)}.
        </p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------

export function HotspotImage({ step, draft, onChange, answered }: InputProps<HotspotStep, 'hotspot'>) {
  const imgRef = useRef<HTMLImageElement>(null)
  const [loadedRatio, setLoadedRatio] = useState(1)
  const tap = (event: PointerEvent<HTMLDivElement>) => {
    const img = imgRef.current
    if (answered || !img) return
    const rect = img.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const x = ((event.clientX - rect.left) / rect.width) * 100
    const y = ((event.clientY - rect.top) / rect.height) * 100
    if (x < 0 || x > 100 || y < 0 || y > 100) return
    onChange({ kind: 'hotspot', point: { x, y, ratio: rect.height / rect.width } })
  }
  const point = draft.point
  // Kreis um die richtige Stelle: Radius in Prozent der Breite, also in der Höhe umrechnen
  const ratio = point?.ratio ?? loadedRatio
  return (
    <figure className="q-hotspot">
      <div className="q-hotspot-frame" onPointerUp={tap} data-answered={answered}>
        <img
          ref={imgRef}
          src={step.image.src}
          alt={step.image.alt ?? ''}
          draggable={false}
          onLoad={(event) => {
            const img = event.currentTarget
            if (img.naturalWidth > 0) setLoadedRatio(img.naturalHeight / img.naturalWidth)
          }}
        />
        {answered && (
          <span
            className="q-hotspot-area"
            style={{
              left: `${step.area.x - step.area.r}%`,
              top: `${step.area.y - step.area.r / ratio}%`,
              width: `${2 * step.area.r}%`,
              height: `${(2 * step.area.r) / ratio}%`,
            }}
          />
        )}
        {point && <span className="q-hotspot-point" style={{ left: `${point.x}%`, top: `${point.y}%` }} />}
      </div>
      {step.image.credit && <figcaption className="q-hotspot-credit">{step.image.credit}</figcaption>}
    </figure>
  )
}
