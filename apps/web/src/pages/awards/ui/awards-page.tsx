import { Apple } from 'lucide-react'
import { useEntries } from '@/entities/entry'
import { routes } from '@/shared/config'
import { MenuLink, PageState } from '@/shared/ui'
import { Achievements } from '@/widgets/achievements'

export function AwardsPage() {
  const journal = useEntries()
  if (journal.isError && !journal.data)
    return <PageState error onRetry={() => void journal.refetch()} />
  if (!journal.data) return <PageState />
  return (
    <div className="flex flex-col gap-6">
      <Achievements
        entries={journal.entries}
        back={{ to: routes.profile, label: 'Профиль' }}
      />
      <MenuLink
        to={routes.foodAwards}
        icon={Apple}
        title="Дефицит и жир"
        hint="Сколько дней подряд в дефиците и ≈ сколько жира ушло"
        color="var(--matcha-cream)"
      />
    </div>
  )
}
