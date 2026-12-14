import { X } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router'
import { useMe } from '@/entities/session'
import { PhotoFoodScreen } from '@/features/log-food'
import { routes } from '@/shared/config'
import { todayIso } from '@/shared/lib'
import { Card, PageHeader, PageState } from '@/shared/ui'

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** Еда по фото — отдельным экраном, в Pro (пока включает админ). */
export function PhotoFoodPage() {
  const { data: me, isPending } = useMe()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const today = todayIso()
  const raw = params.get('date')
  const date = raw && ISO_DAY.test(raw) && raw <= today ? raw : today
  const back = date === today ? routes.food : routes.foodDay(date)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ to: back, label: 'Питание', icon: X }}
        label="по фото · Pro"
        title="Еда"
      />
      {isPending ? (
        <PageState />
      ) : me?.pro ? (
        <PhotoFoodScreen
          date={date}
          onDone={() => navigate(back, { replace: true })}
        />
      ) : (
        <Card className="gap-1">
          <span className="font-bold">Доступно в Pro</span>
          <span className="text-sm text-muted-foreground">
            Еда и разбор продукта по фото пока включаются вручную. Напиши
            тренеру или в поддержку, если хочешь попробовать.
          </span>
        </Card>
      )}
    </div>
  )
}
