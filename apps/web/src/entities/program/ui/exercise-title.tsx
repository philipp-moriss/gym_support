import { useState, type ReactNode } from 'react'
import { cn } from '@/shared/lib'
import { hasTechnique } from '../model/technique'
import type { Exercise } from '../model/types'
import { ExerciseTechnique } from './exercise-technique'
import { TechniqueIcon } from './technique-icon'

/**
 * Название упражнения в списках «Плана». Есть фото, шаги или нюансы —
 * по тапу открывается шторка техники, рядом с названием глазик (есть фото) или «i».
 */
export function ExerciseTitle({
  ex,
  title,
  subtitle,
  className,
}: {
  ex: Exercise
  title: string
  subtitle: ReactNode
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const technique = hasTechnique(ex)
  const body = (
    <>
      <span className="flex min-w-0 items-center gap-1.5 font-semibold">
        <span className="truncate">{title}</span>
        {technique && (
          <TechniqueIcon
            technique={ex}
            className="size-3.5 shrink-0 text-muted-foreground"
          />
        )}
      </span>
      {subtitle}
    </>
  )
  const base = cn('flex min-w-0 flex-1 flex-col text-left', className)

  if (!technique) return <div className={base}>{body}</div>
  return (
    <>
      <button
        type="button"
        aria-label={`Как делать: ${ex.name}`}
        onClick={() => setOpen(true)}
        className={cn(base, 'cursor-pointer')}
      >
        {body}
      </button>
      {open && (
        <ExerciseTechnique technique={ex} onClose={() => setOpen(false)} />
      )}
    </>
  )
}
