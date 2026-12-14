import { NotebookPen, Scale, Smartphone, Trophy } from 'lucide-react'
import { useState } from 'react'
import { useEntries, volume } from '@/entities/entry'
import { useWeights } from '@/entities/food'
import { InstallCard } from '@/features/install-app'
import { MealTimesCard } from '@/features/log-food'
import { MyCoachCard } from '@/features/link-coach'
import { routes } from '@/shared/config'
import { num, plural, startScreen, tonnage } from '@/shared/lib'
import { Card, Chip, MenuLink, PageHeader, PageState } from '@/shared/ui'
import { AccountActions, AccountCard } from '@/widgets/account-card'

/** «Профиль»: аккаунт, дневник и награды, установка на телефон. */
export function ProfilePage() {
  const journal = useEntries()
  const { data: weights = [] } = useWeights()
  const lastWeight = weights.at(-1)
  if (journal.isError && !journal.data)
    return <PageState error onRetry={() => void journal.refetch()} />
  if (!journal.data) return <PageState />
  const { entries } = journal
  const workouts = new Set(entries.map((e) => e.date)).size
  const total = entries.reduce((s, e) => s + volume(e), 0)
  return (
    <div className="flex flex-col gap-6">
      <PageHeader label="Аккаунт и история" title="Профиль" />
      <div className="flex flex-col gap-2">
        <AccountCard />
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Тренировок" value={num(workouts)} />
          <Stat label="Поднято всего" value={tonnage(total)} />
        </div>
      </div>
      <MyCoachCard />
      <nav className="flex flex-col gap-2" aria-label="Профиль">
        <MenuLink
          to={routes.journal}
          icon={NotebookPen}
          color="var(--bubblegum-pink)"
          title="Дневник"
          hint={
            entries.length
              ? `${entries.length} ${plural(entries.length, ['запись', 'записи', 'записей'])} · выгрузка и загрузка Excel`
              : 'Пока пусто · загрузка из Excel'
          }
        />
        <MenuLink
          to={routes.weight}
          icon={Scale}
          color="var(--sky)"
          title="Вес"
          hint={
            lastWeight
              ? `${lastWeight.kg.toLocaleString('ru-RU')} кг · график и история`
              : 'Записывай раз в неделю — увидишь тренд'
          }
        />
        <MenuLink
          to={routes.awards}
          icon={Trophy}
          color="var(--hi-vis-yellow)"
          title="Награды"
          hint="Сколько поднял, коллекция, значки, рекорды"
        />
      </nav>
      <section className="flex flex-col gap-2">
        <span className="mono-label px-1 text-stage-muted">Настройки</span>
        <StartScreenCard />
        <MealTimesCard />
        <InstallCard />
      </section>
      <AccountActions />
    </div>
  )
}

/** Что открывать при запуске: настройка этого телефона. */
function StartScreenCard() {
  const [value, setValue] = useState(startScreen.get)
  const pick = (v: typeof value) => {
    startScreen.set(v)
    setValue(v)
  }
  return (
    <Card className="gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-lilac text-ink">
          <Smartphone className="size-[18px]" />
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="font-bold">Открывать при запуске</span>
          <span className="text-sm text-muted-foreground">
            Какой экран показать первым на этом телефоне
          </span>
        </div>
      </div>
      <div className="flex gap-2" role="radiogroup" aria-label="Первый экран">
        {(
          [
            ['workout', 'Тренировку'],
            ['food', 'Питание'],
          ] as const
        ).map(([key, label]) => (
          <Chip
            key={key}
            role="radio"
            aria-checked={value === key}
            active={value === key}
            className="flex-1"
            onClick={() => pick(key)}
          >
            {label}
          </Chip>
        ))}
      </div>
    </Card>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-md bg-block p-3 sm:p-4">
      <span className="mono-label text-stage-muted">{label}</span>
      <span className="display truncate text-3xl">{value}</span>
    </div>
  )
}
