import { useState } from 'react'
import { pageBlocks } from '../../lib/model.ts'
import type { ImageRef, ReadingMode, TextStep } from '../../lib/types.ts'
import { isOnButton, useKeydown } from '../../lib/useKeydown.ts'
import { Icon } from '../Icon.tsx'
import { LessonFooter } from '../lesson/LessonFooter.tsx'
import { ImageViewer } from './ImageViewer.tsx'
import { InlineText } from '../RichText.tsx'
import { SegmentedControl } from '../SegmentedControl.tsx'
import { SpeedReader } from '../speed/SpeedReader.tsx'

const MODES: { value: ReadingMode; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'speed', label: 'Speed' },
]

/** Bild mit Quellenangabe; Antippen öffnet die Großansicht. Fehlt es (falscher Link, offline), erscheint ein Hinweis */
export function Figure({ image }: { image: ImageRef }) {
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  return (
    <figure className="page-figure">
      {failed ? (
        <button type="button" className="page-image-missing" onClick={() => { setFailed(false); setAttempt(attempt + 1) }}>
          Bild konnte nicht geladen werden. Antippen für neuen Versuch
        </button>
      ) : (
        <button type="button" className="page-image-btn" aria-label="Bild vergrößern" onClick={() => setZoomed(true)}>
          <img
            key={attempt}
            className="page-image"
            src={image.src}
            alt={image.alt ?? ''}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
          />
          <span className="page-image-hint" aria-hidden="true">
            <Icon name="expand" size={16} />
          </span>
        </button>
      )}
      {image.credit && <figcaption>{image.credit}</figcaption>}
      {zoomed && <ImageViewer image={image} onClose={() => setZoomed(false)} />}
    </figure>
  )
}

/** Inhalt einer Leseseite im normalen Modus (auch beim Nachlesen aus einer Frage) */
export function PageArticle({ step }: { step: TextStep }) {
  const blocks = pageBlocks(step.text)
  // Bild nach dem Absatz, der es nennt (Standard: nach dem ersten); zu große Angaben → nach dem letzten
  const imageAt = Math.min(Math.max(1, step.imageAfter ?? 1), blocks.length) - 1
  return (
    <article className="reading-text">
      {step.title && <h2 className="reading-title">{step.title}</h2>}
      {blocks.map((block, i) => (
        <div key={i}>
          {block.kind === 'code' ? (
            // tabIndex: breite Blöcke lassen sich auch per Tastatur seitlich scrollen
            <pre className="code-block" data-lang={block.lang || undefined} tabIndex={0}>
              <code>{block.code}</code>
            </pre>
          ) : (
            <p>
              <InlineText text={block.text} />
            </p>
          )}
          {i === imageAt && step.image && <Figure image={step.image} />}
        </div>
      ))}
    </article>
  )
}

export function PageView({
  step,
  courseTitle,
  tileTitle,
  page,
  pages,
  mode,
  onModeChange,
  onNext,
}: {
  step: TextStep
  courseTitle: string
  tileTitle: string
  page: number
  pages: number
  mode: ReadingMode
  onModeChange: (mode: ReadingMode) => void
  onNext: () => void
}) {
  const blocks = pageBlocks(step.text)
  // Code lässt sich nicht Wort für Wort lesen → Seiten mit Codeblock nur normal.
  // Der gewählte Modus bleibt für die nächsten Seiten erhalten.
  const hasCode = blocks.some((block) => block.kind === 'code')
  const shown: ReadingMode = hasCode ? 'normal' : mode

  // Im Speed-Modus übernimmt der Speed-Reader die Tastatur
  useKeydown(
    (event) => {
      if (event.key === 'Enter' && !isOnButton(event)) {
        event.preventDefault()
        onNext()
      }
    },
    shown === 'normal',
  )

  const head = (
    <header className="page-head">
      <span className="page-course">{courseTitle}</span>
      <span className="page-tile">{tileTitle}</span>
      <span className="page-count">
        Seite {page} / {pages}
      </span>
      {hasCode ? (
        <span className="page-mode-note">Seite mit Code · nur Normal</span>
      ) : (
        <SegmentedControl label="Lesemodus" value={mode} options={MODES} onChange={onModeChange} />
      )}
    </header>
  )

  if (shown === 'speed') {
    return (
      <SpeedReader
        header={
          <>
            {head}
            {step.title && <h2 className="reading-title reading-title--compact">{step.title}</h2>}
          </>
        }
        text={step.text}
        onNext={onNext}
      />
    )
  }

  return (
    <>
      <div className="lesson-content step-enter">
        <div className="session-card page-card">
          {head}
          <PageArticle step={step} />
        </div>
      </div>
      <LessonFooter>
        <button type="button" className="btn btn-primary" onClick={onNext}>
          Weiter
        </button>
      </LessonFooter>
    </>
  )
}
