// Rechnung für die Großansicht eines Bildes (ImageViewer.tsx): zoomen um einen
// Punkt und Verschieben begrenzen. Reine Funktionen → zoom.test.ts.
//
// Das Bild steht in der Mitte des Bildschirms und wird mit
// `translate(x, y) scale(s)` um seine Mitte verändert. Ein Punkt q auf dem Bild
// (gemessen ab der Bildmitte, bei Maßstab 1) liegt auf dem Bildschirm bei
// Mitte + (x, y) + s · q.

export interface Zoom {
  s: number
  x: number
  y: number
}

export const ZOOM = { min: 1, max: 6, double: 2.5 } as const

export const NO_ZOOM: Zoom = { s: 1, x: 0, y: 0 }

/**
 * Neuer Maßstab `s`, wobei der Bildpunkt unter `from` danach unter `to` liegt
 * (beide Punkte relativ zur Bildschirmmitte). Beim Zoomen mit zwei Fingern
 * ist `from` die Mitte zwischen den Fingern zu Beginn, `to` die jetzige.
 */
export function zoomAround(start: Zoom, s: number, from: { x: number; y: number }, to = from): Zoom {
  const scale = Math.min(ZOOM.max, Math.max(ZOOM.min, s))
  const qx = (from.x - start.x) / start.s
  const qy = (from.y - start.y) / start.s
  return { s: scale, x: to.x - scale * qx, y: to.y - scale * qy }
}

/**
 * Verschieben begrenzen: Ein vergrößertes Bild lässt sich nur so weit ziehen,
 * dass sein Rand den Bildschirmrand erreicht. Ist es kleiner als der
 * Bildschirm, bleibt es mittig.
 */
export function clampZoom(zoom: Zoom, image: { width: number; height: number }, view: { width: number; height: number }): Zoom {
  const maxX = Math.max(0, (image.width * zoom.s - view.width) / 2)
  const maxY = Math.max(0, (image.height * zoom.s - view.height) / 2)
  const clamp = (value: number, max: number) => Math.min(max, Math.max(-max, value)) || 0
  return { s: zoom.s, x: clamp(zoom.x, maxX), y: clamp(zoom.y, maxY) }
}

/** Doppeltippen: vergrößert auf den angetippten Punkt, ein zweites Mal zurück auf ganz */
export function toggleZoom(zoom: Zoom, at: { x: number; y: number }): Zoom {
  return zoom.s > 1.05 ? NO_ZOOM : zoomAround(zoom, ZOOM.double, at)
}
