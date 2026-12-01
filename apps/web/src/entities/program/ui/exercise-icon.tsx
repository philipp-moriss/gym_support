import {
  Dumbbell,
  Flower2,
  HeartPulse,
  PersonStanding,
  Timer,
} from 'lucide-react'
import type { Exercise } from '../model/types'

/** Иконка по типу упражнения: растяжка, кардио, на время, с весом, со своим весом. */
export function ExerciseIcon({
  ex,
  className,
}: {
  ex: Pick<Exercise, 'unit' | 'step' | 'muscle'>
  className?: string
}) {
  if (ex.muscle === 'mobility') return <Flower2 className={className} />
  if (ex.muscle === 'cardio') return <HeartPulse className={className} />
  if (ex.unit !== 'reps') return <Timer className={className} />
  if (ex.step > 0) return <Dumbbell className={className} />
  return <PersonStanding className={className} />
}
