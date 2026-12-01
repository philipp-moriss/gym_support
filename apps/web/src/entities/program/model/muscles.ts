import type { Muscle } from './types'

export type MuscleGroup = 'upper' | 'lower' | 'core' | 'stretch' | 'cardio'

/**
 * Цвет — по группе мышц: одна группа, один цвет. Ярко-жёлтый — акцент
 * интерфейса, фиолетовый — сцена; для мышц их не берём.
 */
export const muscleGroups: Record<
  MuscleGroup,
  { label: string; color: string }
> = {
  upper: { label: 'Верх тела', color: 'var(--bubblegum-pink)' },
  lower: { label: 'Низ тела', color: 'var(--matcha-cream)' },
  core: { label: 'Кор и осанка', color: 'var(--buttery-yellow)' },
  stretch: { label: 'Растяжка', color: 'var(--sky)' },
  cardio: { label: 'Кардио', color: 'var(--lilac)' },
}

const m = (label: string, group: MuscleGroup) => ({
  label,
  group,
  color: muscleGroups[group].color,
})

/** Порядок ключей — порядок чипов в формах и каталоге. Ключи не переименовывать. */
export const muscles: Record<
  Muscle,
  { label: string; group: MuscleGroup; color: string }
> = {
  chest: m('Грудь', 'upper'),
  back: m('Спина', 'upper'),
  shoulders: m('Плечи', 'upper'),
  arms: m('Руки', 'upper'),
  legs: m('Ноги', 'lower'),
  glutes: m('Ягодицы', 'lower'),
  core: m('Кор', 'core'),
  posture: m('Осанка', 'core'),
  mobility: m('Растяжка', 'stretch'),
  cardio: m('Кардио', 'cardio'),
}
