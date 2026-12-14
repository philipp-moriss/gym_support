import { MyFoods } from '@/features/log-food'
import { routes } from '@/shared/config'
import { PageHeader } from '@/shared/ui'

/** «Моё»: свои блюда и продукты — посмотреть, поправить, удалить. */
export function MyFoodsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ to: routes.food, label: 'Питание' }}
        label="блюда и продукты"
        title="Моё"
      />
      <MyFoods />
    </div>
  )
}
