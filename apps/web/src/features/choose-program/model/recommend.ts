import type { ProgramTemplate } from '@/entities/program'

export type Focus = 'strength' | 'back' | 'fit' | 'kettlebell'
export type Days = 2 | 3 | 4
export type Level = 'new' | 'some' | 'pro'

export interface Answers {
  focus: Focus | null
  days: Days | null
  level: Level | null
}

export const FOCUSES: { key: Focus; label: string; hint: string }[] = [
  {
    key: 'strength',
    label: 'Сила и мышцы',
    hint: 'Хочу становиться сильнее и подкачаться',
  },
  {
    key: 'back',
    label: 'Беречь спину',
    hint: 'Болит спина, грыжа или протрузии — без осевой нагрузки',
  },
  { key: 'fit', label: 'Просто быть в форме', hint: 'Здоровье и тонус' },
  {
    key: 'kettlebell',
    label: 'Только гиря',
    hint: 'Дома или на улице, без зала',
  },
]

export const DAYS: { key: Days; label: string; hint: string }[] = [
  { key: 2, label: '2 раза', hint: 'Мало времени' },
  { key: 3, label: '3 раза', hint: 'Самый частый вариант' },
  { key: 4, label: '4 и больше', hint: 'Готов ходить часто' },
]

export const LEVELS: { key: Level; label: string; hint: string }[] = [
  { key: 'new', label: 'Только начинаю', hint: 'Или был большой перерыв' },
  { key: 'some', label: 'До года', hint: 'Знаю базовые упражнения' },
  { key: 'pro', label: 'Больше года', hint: 'Тренируюсь регулярно' },
]

export interface Recommendation {
  template: Exclude<ProgramTemplate, 'empty'>
  why: string
}

/**
 * Ответы → шаблон. Спина — всегда «Для спины», гиря — «Гиря». Сплит верх/низ — только
 * если 4+ раза в неделю и не новичок; иначе «Всё тело»: каждая мышца
 * несколько раз в неделю при 2–3 тренировках.
 */
export function recommend(a: Answers): Recommendation | null {
  if (a.focus === 'back')
    return {
      template: 'back',
      why: 'Без осевой нагрузки и с правилами безопасности: веса растут, только когда спина в порядке.',
    }
  if (a.focus === 'kettlebell')
    return {
      template: 'kettlebell',
      why: 'Одна гиря закрывает всё тело: махи для ягодиц и выносливости, присед, жим и тяга — на силу.',
    }
  if (!a.focus || !a.days || !a.level) return null
  if (a.days >= 4 && a.level !== 'new')
    return {
      template: 'upper-lower',
      why: 'Четыре тренировки в неделю и опыт есть — сплит даёт каждой группе мышц две нагрузки и отдых между ними.',
    }
  return {
    template: 'full-body',
    why:
      a.days >= 4
        ? 'Для старта 4 дня многовато: начни с трёх на всё тело, через пару месяцев перейдёшь на сплит.'
        : 'При 2–3 тренировках в неделю каждая мышца работает каждый раз — так прогресс быстрее.',
  }
}
