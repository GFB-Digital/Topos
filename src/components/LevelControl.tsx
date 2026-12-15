import { LEVEL_NAMES } from '../lib/model.ts'
import { setCourseLevel } from '../lib/store.ts'
import type { Level } from '../lib/types.ts'
import { SegmentedControl } from './SegmentedControl.tsx'

type LevelValue = '1' | '2' | '3'

const OPTIONS = ([1, 2, 3] as const).map((level) => ({ value: String(level) as LevelValue, label: LEVEL_NAMES[level] }))

/** Leiste „Grundlagen | Anwenden | Experte“ für einen Kurs (Wahl wird im Lernstand gespeichert) */
export function LevelControl({ courseId, courseTitle, level }: { courseId: string; courseTitle: string; level: Level }) {
  return (
    <SegmentedControl
      label={`Schwierigkeit der Fragen bei „Wissen stärken“: ${courseTitle}`}
      value={String(level) as LevelValue}
      options={OPTIONS}
      onChange={(value) => void setCourseLevel(courseId, Number(value) as Level)}
      fill
    />
  )
}
