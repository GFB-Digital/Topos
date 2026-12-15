// Fallstudie: Ausgangslage oben, darunter die Teilfragen a), b), c) nacheinander.
// Jede Teilfrage ist eine eingebettete Fragekarte mit eigener Rückmeldung; die
// Fallstudie gilt als richtig, wenn alle Teile beim ersten Versuch stimmen.

import { useState } from 'react'
import { partLetter } from '../../lib/model.ts'
import type { CaseStep } from '../../lib/types.ts'
import { RichText } from '../RichText.tsx'
import { QuestionCard, type CaseSnapshot, type QuestionSnapshot } from './QuestionCard.tsx'

export function CaseStudy({
  step,
  exam,
  saved,
  onDone,
}: {
  step: CaseStep
  exam: boolean
  saved?: CaseSnapshot
  onDone: (correct: boolean, snapshot: CaseSnapshot) => void
}) {
  const count = step.parts.length
  const [parts, setParts] = useState<(QuestionSnapshot | undefined)[]>(saved?.parts ?? [])
  const [correct, setCorrect] = useState<boolean[]>(saved?.correct ?? [])
  const [current, setCurrent] = useState(saved ? count - 1 : 0)

  return (
    <div className="q-case">
      {step.title && <h2 className="q-title">{step.title}</h2>}
      <div className="q-case-text">
        <RichText text={step.text} />
      </div>
      {step.image && (
        <figure className="q-case-figure">
          <img src={step.image.src} alt={step.image.alt ?? ''} />
          {step.image.credit && <figcaption>{step.image.credit}</figcaption>}
        </figure>
      )}
      {step.parts.slice(0, current + 1).map((part, i) => (
        <QuestionCard
          key={i}
          embedded
          partLabel={`Teil ${partLetter(i)}) von ${count}`}
          nextLabel={i < count - 1 ? `Weiter zu Teil ${partLetter(i + 1)})` : undefined}
          step={part}
          context=""
          retry={false}
          exam={exam}
          saved={parts[i]}
          onAnswer={(right, snapshot) => {
            const nextParts = [...parts]
            nextParts[i] = snapshot
            const nextCorrect = [...correct]
            nextCorrect[i] = right
            setParts(nextParts)
            setCorrect(nextCorrect)
            if (i === count - 1) {
              const all = nextCorrect.length === count && nextCorrect.every(Boolean)
              onDone(all, { parts: nextParts, correct: nextCorrect })
            }
          }}
          onNext={() => setCurrent((c) => Math.min(count - 1, Math.max(c, i + 1)))}
        />
      ))}
    </div>
  )
}
