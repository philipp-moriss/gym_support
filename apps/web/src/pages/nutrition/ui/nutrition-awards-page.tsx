import { useFoodStats, useNutritionGoal, useWeights } from '@/entities/food'
import { routes } from '@/shared/config'
import { PageState } from '@/shared/ui'
import { FoodAwards } from '@/widgets/food-awards'

/** Дефицит и жир по анкете, серии и значки по всей истории питания. */
export function NutritionAwardsPage() {
  const stats = useFoodStats()
  const goal = useNutritionGoal()
  const weights = useWeights()
  if (stats.isError && !stats.data)
    return <PageState error onRetry={() => void stats.refetch()} />
  if (!stats.data) return <PageState />
  return (
    <FoodAwards
      stats={stats.data}
      goal={goal.data ?? null}
      weights={weights.data ?? []}
      setupTo={routes.foodSetup}
      back={{ to: routes.food, label: 'Питание' }}
    />
  )
}
