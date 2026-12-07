import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { trackWindow } from '../../lib/progressbar.ts'
import type { SessionItem } from '../../lib/session.ts'
import { Icon } from '../Icon.tsx'

/**
 * Leiste oben: ein Punkt pro Seite, ein Schild pro Frage, Ringe für
 * Einleitung und Rückblick. Angehängte Wiederholungen erscheinen hinten.
 * Mit `colorOf` (Wiederholung über mehrere Kurse) hat jedes Schild die Farbe
 * seines Kurses – so sieht man, wie viele Fragen welches Kurses noch kommen.
 * Passen nicht alle Zeichen hinein, zeigt die Leiste einen Ausschnitt, der
 * mit dem aktuellen Schritt mitwandert; die Zeichen werden nie gestaucht.
 */
export function SessionProgress({
  items,
  index,
  furthest,
  retries,
  colorOf,
}: {
  items: SessionItem[]
  index: number
  /** weitester erreichter Schritt (nach dem Zurückblättern sind die Schritte dazwischen schon erledigt) */
  furthest: number
  retries: number
  colorOf?: (courseId: string) => string
}) {
  const viewRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState(0)
  // Erst nach der ersten Messung gleitet die Reihe, sonst rutscht sie beim Öffnen herein
  const [ready, setReady] = useState(false)

  useLayoutEffect(() => {
    const el = viewRef.current
    if (!el) return
    const measure = () => {
      const style = getComputedStyle(el)
      setView(el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (ready || view <= 0) return
    const frame = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(frame)
  }, [ready, view])

  const win = trackWindow(items.length, index, view)

  return (
    <div className="session-progress">
      <div
        className={colorOf ? 'session-track session-track--courses' : 'session-track'}
        role="progressbar"
        aria-label="Fortschritt"
        aria-valuemin={0}
        aria-valuemax={items.length}
        aria-valuenow={Math.min(furthest, items.length)}
      >
        <div
          ref={viewRef}
          className="session-track-view"
          style={{ '--fade-l': win.hiddenLeft ? '18px' : '0px', '--fade-r': win.hiddenRight ? '18px' : '0px' } as CSSProperties}
        >
          <div
            className={ready ? 'session-track-row session-track-row--ready' : 'session-track-row'}
            style={{ transform: `translateX(${-win.offset}px)` }}
          >
            {items.map((item, i) => {
              const shape =
                item.kind === 'question' ? (item.retry ? 'retry' : 'question') : item.kind === 'page' ? 'page' : 'ring'
              const state = i === index ? 'current' : i < Math.max(index, furthest) ? 'done' : 'todo'
              const style = colorOf ? ({ '--marker': colorOf(item.courseId) } as CSSProperties) : undefined
              return <span key={i} className={`marker marker--${shape} marker--${state}`} style={style} />
            })}
          </div>
        </div>
      </div>
      {retries > 0 && (
        <span className="retry-chip" title="Fragen, die noch einmal kommen">
          <Icon name="shieldFilled" size={14} />
          {retries}
        </span>
      )}
    </div>
  )
}
