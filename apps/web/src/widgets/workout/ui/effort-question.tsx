import { Button, HapticOverlay } from '@/shared/ui'
import { EFFORT_ANSWERS } from '../model/log-values'

/** После последнего подхода: одно касание вместо слайдера. Ответ сохраняет запись. */
export function EffortQuestion({
  onAnswer,
}: {
  onAnswer: (effort: number) => void
}) {
  return (
    <div className="pop-in flex flex-col gap-3">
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
