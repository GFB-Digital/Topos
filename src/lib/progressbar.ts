/**
 * Fortschrittsleiste oben in der Sitzung: Passen nicht alle Zeichen hinein,
 * zeigt sie einen Ausschnitt, der mit dem aktuellen Schritt mitwandert.
 * Die Zeichen behalten dabei immer ihre Größe.
 */

/** Breite eines Zeichens und Abstand dazwischen (Pixel, wie in learning.css) */
export const MARKER = { width: 12, gap: 4 }

/** Der aktuelle Schritt steht etwa bei einem Drittel von links */
const ANCHOR = 0.35

export type TrackWindow = {
  /** so weit wird die Reihe nach links verschoben (Pixel) */
  offset: number
  /** links bzw. rechts sind Zeichen ausgeblendet */
  hiddenLeft: boolean
  hiddenRight: boolean
}

/**
 * @param count Anzahl der Zeichen
 * @param index aktueller Schritt (darf am Ende über das letzte Zeichen hinausgehen)
 * @param view sichtbare Breite (Pixel); 0 = noch nicht gemessen
 */
export function trackWindow(count: number, index: number, view: number): TrackWindow {
  const row = count > 0 ? count * MARKER.width + (count - 1) * MARKER.gap : 0
  const max = row - view
  if (view <= 0 || max <= 0) return { offset: 0, hiddenLeft: false, hiddenRight: false }
  const i = Math.min(Math.max(index, 0), count - 1)
  const center = i * (MARKER.width + MARKER.gap) + MARKER.width / 2
  const offset = Math.round(Math.min(Math.max(center - view * ANCHOR, 0), max))
  return { offset, hiddenLeft: offset > 0, hiddenRight: offset < max }
}
