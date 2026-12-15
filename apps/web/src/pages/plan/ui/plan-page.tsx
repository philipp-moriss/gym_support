import { CalendarDays, RefreshCw, ShieldCheck } from 'lucide-react'
import { CYCLE_WEEKS, programWeek } from '@/entities/program'
import { ProgramSwitcher, useActivateProgram } from '@/features/choose-program'
import { useScopedRoutes } from '@/shared/config'
import { fromIso, plural, todayIso } from '@/shared/lib'
import { Button, Card, MenuLink, PageHeader, PageState } from '@/shared/ui'
import { ProgramOverview } from '@/widgets/program-overview'
import { usePlanData } from '../model/use-plan-data'

/** «План»: свои упражнения (с неделями цикла, если есть план по неделям); настройки — на отдельных страницах. */
export function PlanPage() {
  const { program, entries, ready, error, retry } = usePlanData()
  const routes = useScopedRoutes()
  // Переключатель и при ошибке: всегда можно уйти к другой программе.
  if (error)
    return (
      <div className="flex flex-col gap-6">
        <ProgramSwitcher mode="plan" />
        <PageState error onRetry={retry} />
      </div>
    )
  if (!ready || !program) return <PageState />
  const { settings } = program
  const week = programWeek(settings, todayIso())
  const gymDays = settings.schedule.filter((d) => d.gym === 'yes').length
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        label={`Неделя ${week} из ${CYCLE_WEEKS}`}
        title="План"
        back={routes.planBack}
      />
      <ProgramSwitcher mode="plan" />
      {program.program && !program.program.active && (
        <InactiveBanner id={program.program.id} />
      )}
      <ProgramOverview program={program} entries={entries} />
      <nav className="flex flex-col gap-2" aria-label="Настройки плана">
        <MenuLink
          to={routes.planSchedule}
          icon={CalendarDays}
          color="var(--matcha-cream)"
          title="Дни тренировок"
          hint={`${gymDays} ${plural(gymDays, ['тренировка', 'тренировки', 'тренировок'])} в неделю`}
        />
        <MenuLink
          to={routes.planCycle}
          icon={RefreshCw}
          color="var(--hi-vis-yellow)"
          title="Неделя и сброс"
          hint={`Старт ${fromIso(settings.startDate).toLocaleDateString('ru-RU')} · повтор недели, сброс`}
        />
        <MenuLink
          to={routes.planRules}
          icon={ShieldCheck}
          color="var(--sky)"
          title="Правила безопасности"
          hint={
            settings.rules.length
              ? `${settings.rules.length} ${plural(settings.rules.length, ['правило', 'правила', 'правил'])}`
              : 'Пока нет'
          }
        />
      </nav>
    </div>
  )
}

/** Открыта не активная программа: «Сегодня» её не показывает. */
function InactiveBanner({ id }: { id: string }) {
  const activate = useActivateProgram()
  return (
    <Card className="gap-2">
      <span className="mono-label text-muted-foreground">Не активная</span>
      <p className="text-[15px]">
        «Сегодня» показывает активную программу (или выбранную на сегодня). Эту
        можно править и сделать активной.
      </p>
      {activate.isError && (
        <span className="text-sm text-destructive">
          {activate.error.message}
        </span>
      )}
      <Button
        variant="ink"
        haptic
        disabled={activate.isPending}
        onClick={() => activate.mutate(id)}
        className="self-start"
      >
        Сделать активной
      </Button>
    </Card>
  )
}
