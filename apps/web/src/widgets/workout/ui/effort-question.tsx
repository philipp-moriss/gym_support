import { EFFORT_ANSWERS } from '@/entities/entry'
import { Button, HapticOverlay } from '@/shared/ui'

/** После последнего подхода: одно касание вместо слайдера. Ответ сохраняет запись. */
export function EffortQuestion({
  onAnswer,
}: {
  onAnswer: (effort: number) => void
}) {
  return (
    <div className="fade-in flex flex-col gap-3">
      <span className="mono-label text-muted-foreground">Как далось?</span>
      <div className="grid grid-cols-2 gap-2">
        {EFFORT_ANSWERS.map((a) => (
          <Button
            key={a.effort}
            variant="outline"
            className="relative"
            onClick={() => onAnswer(a.effort)}
          >
            {a.label}
            <HapticOverlay />
          </Button>
        ))}
      </div>
    </div>
  )
}
