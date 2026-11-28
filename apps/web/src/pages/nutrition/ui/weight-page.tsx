import { useMemo } from 'react'
import {
  deficitStats,
  useFoodStats,
  useNutritionGoal,
  useWeights,
} from '@/entities/food'
import { WeightCard } from '@/features/log-food'
import { routes } from '@/shared/config'
import { PageHeader, PageState } from '@/shared/ui'

/** «Вес» из профиля: записать, график, сверка с дефицитом, все взвешивания. */
export function WeightPage() {
  const weights = useWeights()
  const goal = useNutritionGoal()
  const stats = useFoodStats()
  const deficit = useMemo(
    () =>
      stats.data && goal.data?.profile && weights.data
        ? deficitStats(stats.data, goal.data.profile, weights.data)
        : null,
    [stats.data, goal.data, weights.data],
  )
  if (weights.isError && !weights.data)
    return <PageState error onRetry={() => void weights.refetch()} />
  if (!weights.data) return <PageState />
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        label="Раз в неделю достаточно"
        title="Вес"
        back={{ to: routes.profile, label: 'Профиль' }}
      />
      <WeightCard weights={weights.data} deficit={deficit} history />
    </div>
  )
}
