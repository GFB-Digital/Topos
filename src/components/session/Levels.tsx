import type { CSSProperties, ReactNode } from 'react'
import { pyramidLevel } from '../../lib/pyramid.ts'
import type { QuestionShape } from '../../lib/types.ts'

export interface LevelView {
  /** Beschriftung (Gruppenname oder eingesetzter Eintrag) */
  label: ReactNode
  /** eingesetzte Kärtchen (nur beim Zuordnen) */
  chips?: ReactNode
  state: 'empty' | 'idle' | 'correct' | 'wrong'
  ariaLabel: string
  /** Antippen der Stufe; fehlt = nicht antippbar */
  onTap?: () => void
}

/**
 * Stufen für Reihenfolge und Zuordnen. Als Pyramide liegt Stufe 0 unten und die
 * Stufen werden nach oben schmaler; ohne Form sind es Fächer untereinander.
 */
export function Levels({ shape, columns = false, levels }: { shape?: QuestionShape; columns?: boolean; levels: LevelView[] }) {
  const pyramid = shape === 'pyramid'
  const className = pyramid ? 'q-levels q-levels--pyramid' : columns ? 'q-levels q-levels--columns' : 'q-levels'
  return (
    <div className={className}>
      {levels.map((level, i) => {
        let style: CSSProperties | undefined
        if (pyramid) {
          const { width, inset } = pyramidLevel(i, levels.length)
          style = { '--level-width': `${width}%`, '--level-inset': `${inset}%` } as CSSProperties
        }
        return (
          <div key={i} className="q-level" data-state={level.state} style={style}>
            <button
              type="button"
              className="q-level-hit"
              aria-label={level.ariaLabel}
              disabled={!level.onTap}
              onClick={level.onTap}
            />
            <div className="q-level-body">
              <span className="q-level-label">{level.label}</span>
              {level.chips}
            </div>
          </div>
        )
      })}
    </div>
  )
}
