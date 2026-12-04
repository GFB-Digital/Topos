import { useEffect, useRef, type PointerEvent, type WheelEvent } from 'react'
import { createPortal } from 'react-dom'
import type { ImageRef } from '../../lib/types.ts'
import { useKeydown } from '../../lib/useKeydown.ts'
import { clampZoom, NO_ZOOM, toggleZoom, zoomAround, type Zoom } from '../../lib/zoom.ts'
import { Icon } from '../Icon.tsx'

/** Zwei Antipper innerhalb dieser Zeit (ms) und dieses Abstands (px) = Doppeltippen */
const DOUBLE_TAP = { ms: 300, px: 30 }
/** Bis zu diesem Weg (px) gilt eine Berührung als Antippen */
const TAP_MOVE = 10

interface Point {
  x: number
  y: number
}

/**
 * Bild bildschirmfüllend: zwei Finger zoomen, ein Finger verschiebt (wenn
 * vergrößert), Doppeltippen vergrößert, Mausrad zoomt. Schließen mit dem
 * X, Escape oder Antippen neben das Bild.
 */
export function ImageViewer({ image, onClose }: { image: ImageRef; onClose: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const zoom = useRef<Zoom>(NO_ZOOM)
  const pointers = useRef(new Map<number, Point>())
  /** Zustand bei Beginn der aktuellen Geste */
  const gesture = useRef<{ zoom: Zoom; mid: Point; dist: number; moved: number; onImage: boolean } | null>(null)
  const lastTap = useRef<{ t: number; p: Point } | null>(null)

  useKeydown((event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }
  })

  // Seite dahinter festhalten, Fokus auf „Schließen“, danach zurück
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [])

  /** Punkt relativ zur Bildschirmmitte */
  const local = (p: Point): Point => {
    const rect = rootRef.current!.getBoundingClientRect()
    return { x: p.x - rect.left - rect.width / 2, y: p.y - rect.top - rect.height / 2 }
  }

  const apply = (next: Zoom, animate = false) => {
    const img = imgRef.current
    const root = rootRef.current
    if (!img || !root) return
    const clamped = clampZoom(
      next,
      { width: img.offsetWidth, height: img.offsetHeight },
      { width: root.clientWidth, height: root.clientHeight },
    )
    zoom.current = clamped
    img.style.transition = animate ? 'transform 0.22s ease' : 'none'
    img.style.transform = `translate(${clamped.x}px, ${clamped.y}px) scale(${clamped.s})`
  }

  const midAndDist = () => {
    const [a, b] = [...pointers.current.values()]
    if (!b) return { mid: a, dist: 0 }
    return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dist: Math.hypot(a.x - b.x, a.y - b.y) }
  }

  /** Neue Geste beginnen (auch wenn ein zweiter Finger dazukommt oder einer geht) */
  const begin = (onImage: boolean, moved = 0) => {
    const { mid, dist } = midAndDist()
    gesture.current = { zoom: zoom.current, mid: local(mid), dist, moved, onImage }
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation()
    if ((event.target as Element).closest('.image-viewer-close')) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Zeiger schon weg
    }
    const onImage = event.target === imgRef.current
    begin(gesture.current?.onImage || onImage, gesture.current?.moved ?? 0)
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation()
    if (!pointers.current.has(event.pointerId) || !gesture.current) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const g = gesture.current
    const { mid, dist } = midAndDist()
    const now = local(mid)
    g.moved = Math.max(g.moved, Math.hypot(now.x - g.mid.x, now.y - g.mid.y))
    if (pointers.current.size >= 2 && g.dist > 0) {
      apply(zoomAround(g.zoom, g.zoom.s * (dist / g.dist), g.mid, now))
    } else if (g.zoom.s > 1) {
      apply({ ...g.zoom, x: g.zoom.x + now.x - g.mid.x, y: g.zoom.y + now.y - g.mid.y })
    }
  }

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation()
    if (!pointers.current.delete(event.pointerId)) return
    const g = gesture.current
    if (pointers.current.size > 0) {
      begin(g?.onImage ?? false, TAP_MOVE + 1) // restliche Finger machen weiter, kein Antippen mehr
      return
    }
    gesture.current = null
    if (!g || g.moved > TAP_MOVE || event.type === 'pointercancel') return

    // Antippen
    const p = { x: event.clientX, y: event.clientY }
    const last = lastTap.current
    if (last && event.timeStamp - last.t < DOUBLE_TAP.ms && Math.hypot(p.x - last.p.x, p.y - last.p.y) < DOUBLE_TAP.px) {
      lastTap.current = null
      apply(toggleZoom(zoom.current, local(p)), true)
      return
    }
    lastTap.current = { t: event.timeStamp, p }
    // Neben das Bild getippt (und nicht vergrößert) → schließen
    if (!g.onImage && zoom.current.s <= 1.05) onClose()
  }

  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    const factor = Math.exp(-event.deltaY * 0.002)
    const at = local({ x: event.clientX, y: event.clientY })
    apply(zoomAround(zoom.current, zoom.current.s * factor, at))
  }

  return createPortal(
    <div
      ref={rootRef}
      className="image-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={image.alt ? `Bild: ${image.alt}` : 'Bild'}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onClick={(event) => event.stopPropagation()}
    >
      <img ref={imgRef} className="image-viewer-img" src={image.src} alt={image.alt ?? ''} draggable={false} />
      <button ref={closeRef} type="button" className="round-btn round-btn--glass image-viewer-close" aria-label="Schließen" onClick={onClose}>
        <Icon name="close" />
      </button>
      {image.credit && <p className="image-viewer-credit">{image.credit}</p>}
    </div>,
    document.body,
  )
}
