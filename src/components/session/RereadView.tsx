import { useEffect } from 'react'
import { tilePages } from '../../lib/model.ts'
import type { Tile } from '../../lib/types.ts'
import { isOnButton, useKeydown } from '../../lib/useKeydown.ts'
import { LessonFooter } from '../lesson/LessonFooter.tsx'
import { IconButton } from '../TopBar.tsx'
import { PageArticle } from './PageView.tsx'

/**
 * „Nachlesen“ aus einer beantworteten Frage: die Seiten der Kachel, beginnend
 * bei der Seite, die den Inhalt der Frage erklärt. Immer im normalen Lesemodus.
 * `page` ist die Stelle in `tilePages(tile)`.
 */
export function RereadView({
  courseTitle,
  tile,
  page,
  onPage,
  onClose,
}: {
  courseTitle: string
  tile: Tile
  page: number
  onPage: (page: number) => void
  onClose: () => void
}) {
  const pages = tilePages(tile)
  const step = tile.steps[pages[page]]
  const hasPrev = page > 0
  const hasNext = page < pages.length - 1

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page])

  useKeydown((event) => {
    if (event.key === 'Escape' || (event.key === 'Enter' && !isOnButton(event))) {
      event.preventDefault()
      onClose()
    } else if (event.key === 'ArrowLeft' && hasPrev) {
      onPage(page - 1)
    } else if (event.key === 'ArrowRight' && hasNext) {
      onPage(page + 1)
    }
  })

  if (!step || step.type !== 'text') return null

  return (
    <>
      <div key={page} className="lesson-content step-enter">
        <div className="session-card page-card">
          <header className="page-head">
            <span className="page-course">{courseTitle}</span>
            <span className="page-tile">{tile.title}</span>
            <span className="reread-pager">
              {pages.length > 1 && (
                <IconButton icon="back" label="Vorherige Seite" onClick={() => onPage(page - 1)} disabled={!hasPrev} />
              )}
              <span className="page-count">
                Nachlesen · Seite {page + 1} / {pages.length}
              </span>
              {pages.length > 1 && (
                <IconButton icon="chevron" label="Nächste Seite" onClick={() => onPage(page + 1)} disabled={!hasNext} />
              )}
            </span>
          </header>
          <PageArticle step={step} />
        </div>
      </div>
      <LessonFooter>
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Zurück zur Frage
        </button>
      </LessonFooter>
    </>
  )
}
