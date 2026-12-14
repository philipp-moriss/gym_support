import { X } from 'lucide-react'
import { ProductCheckCard } from '@/features/check-product'
import { useMe } from '@/entities/session'
import { routes } from '@/shared/config'
import { Card, PageHeader, PageState } from '@/shared/ui'

/** Разбор продукта по фото — в Pro (пока включает админ). */
export function ProductCheckPage() {
  const { data: me, isPending } = useMe()
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ to: routes.food, label: 'Питание', icon: X }}
        label="по фото · Pro"
        title="Продукт"
      />
      {isPending ? (
        <PageState />
      ) : me?.pro ? (
        <ProductCheckCard />
      ) : (
        <Card className="gap-1">
          <span className="font-bold">Доступно в Pro</span>
          <span className="text-sm text-muted-foreground">
            Разбор продукта и еда по фото пока включаются вручную. Напиши
            тренеру или в поддержку, если хочешь попробовать.
          </span>
        </Card>
      )}
    </div>
  )
}
