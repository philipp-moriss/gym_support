import { useParams } from 'react-router'

export const routes = {
  today: '/',
  plan: '/plan',
  planExercises: '/plan/exercises',
  planSchedule: '/plan/schedule',
  planCycle: '/plan/cycle',
  planRules: '/plan/rules',
  profile: '/profile',
  journal: '/profile/journal',
  awards: '/profile/awards',
  weight: '/profile/weight',
  food: '/food',
  foodHistory: '/food/history',
  foodAwards: '/food/awards',
  /** Свои блюда и продукты: только у клиента, тренеру не нужно. */
  foodMine: '/food/mine',
  /** Разбор продукта по фото (Pro). */
  foodCheck: '/food/check',
  /** Еда по фото (Pro): разбор и добавление в дневник за день. */
  foodPhoto: (date: string) => `/food/photo?date=${date}`,
  foodPhotoPath: '/food/photo',
  /** «Питание» сразу с мастером цели (анкета параметров). */
  foodSetup: '/food?setup=1',
  /** Только анкета для расхода: своя норма БЖУ остаётся как есть. */
  foodSetupProfile: '/food?setup=profile',
  foodDay: (date: string) => `/food?date=${date}`,
  login: '/login',
  /** Политика конфиденциальности: открыта без входа. */
  privacy: '/privacy',
  coach: '/coach',
  coachProfile: '/coach/profile',
  coachClient: (id: string) => `/coach/c/${id}`,
} as const

/** Шаблоны адресов кабинета тренера для роутера. */
export const coachPaths = {
  client: '/coach/c/:clientId',
  plan: '/coach/c/:clientId/plan',
  planExercises: '/coach/c/:clientId/plan/exercises',
  planSchedule: '/coach/c/:clientId/plan/schedule',
  planCycle: '/coach/c/:clientId/plan/cycle',
  planRules: '/coach/c/:clientId/plan/rules',
  journal: '/coach/c/:clientId/journal',
  food: '/coach/c/:clientId/food',
  foodHistory: '/coach/c/:clientId/food/history',
  foodAwards: '/coach/c/:clientId/food/awards',
} as const

/**
 * Адреса «Плана», «Дневника» и «Питания» для текущей страницы: свои у клиента, а у
 * тренера — внутри открытого клиента (`/coach/c/:clientId/...`). Одни и те же
 * страницы плана служат обоим.
 */
export function useScopedRoutes() {
  const { clientId } = useParams()
  if (!clientId)
    return {
      clientId: null,
      plan: routes.plan,
      planExercises: routes.planExercises,
      planSchedule: routes.planSchedule,
      planCycle: routes.planCycle,
      planRules: routes.planRules,
      journal: routes.journal,
      journalBack: { to: routes.profile, label: 'Профиль' },
      food: routes.food,
      foodHistory: routes.foodHistory,
      foodAwards: routes.foodAwards,
      foodDay: routes.foodDay,
      /** Питание тренер только смотрит. */
      readOnly: false,
      /** Куда вернуться с «Плана»: у клиента это корень раздела. */
      planBack: undefined,
    }
  const base = routes.coachClient(clientId)
  return {
    clientId,
    plan: `${base}/plan`,
    planExercises: `${base}/plan/exercises`,
    planSchedule: `${base}/plan/schedule`,
    planCycle: `${base}/plan/cycle`,
    planRules: `${base}/plan/rules`,
    journal: `${base}/journal`,
    journalBack: { to: base, label: 'Клиент' },
    food: `${base}/food`,
    foodHistory: `${base}/food/history`,
    foodAwards: `${base}/food/awards`,
    foodDay: (date: string) => `${base}/food?date=${date}`,
    readOnly: true,
    planBack: { to: base, label: 'Клиент' },
  }
}
