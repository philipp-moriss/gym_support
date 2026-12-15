import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useState } from 'react'
import {
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router'
import { activitiesKey } from '@/entities/activity'
import { dayNotesKey, entriesKey, pendingEntries } from '@/entities/entry'
import { nutritionKey, pendingFood } from '@/entities/food'
import {
  programKey,
  programsKey,
  programsQuery,
  todayProgramId,
  useViewedProgram,
  viewedProgram,
  type Program,
} from '@/entities/program'
import { useMe } from '@/entities/session'
import { PrivacyConsent } from '@/features/accept-privacy'
import { useLogout } from '@/features/logout'
import { actingAs, programScope, session } from '@/shared/api'
import { routes } from '@/shared/config'
import { startScreen, todayIso } from '@/shared/lib'
import { PageState } from '@/shared/ui'

/** Пускает дальше только вошедшего; иначе — на экран входа. */
export function RequireAuth() {
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const hasSession = session.hasSession()
  const { data: me, isError, refetch } = useMe()
  const logout = useLogout()
  // Запуск приложения на «Сегодня», а в настройках выбрано питание — один раз
  // переводим туда; дальше вкладка «Сегодня» открывается как обычно.
  const [startAtFood, setStartAtFood] = useState(
    () => location.pathname === routes.today && startScreen.get() === 'food',
  )
  if (startAtFood && location.pathname !== routes.today) setStartAtFood(false)

  // Очередь записей без сети — своя у каждого аккаунта; открытая в «Плане»
  // программа — тоже.
  useLayoutEffect(() => {
    pendingEntries.setOwner(me?.id ?? null)
    pendingFood.setOwner(me?.id ?? null)
    viewedProgram.set(null)
  }, [me?.id])

  // «me» в кэше с прошлой версии — без отметки о политике: спрашиваем сервер.
  const unknownPrivacy = !!me && me.privacyAccepted === undefined
  useEffect(() => {
    if (unknownPrivacy) void refetch()
  }, [unknownPrivacy, refetch])

  // Сессия умерла посреди работы: чистим кэш и идём на вход.
  useEffect(
    () =>
      session.onExpired(() => {
        queryClient.clear()
        navigate(routes.login, {
          replace: true,
          state: { from: location.pathname },
        })
      }),
    [navigate, queryClient, location.pathname],
  )

  // Без сети «me» не обновится, но сохранённый на телефоне — годится.
  if (!hasSession || (isError && !me))
    return (
      <Navigate to={routes.login} replace state={{ from: location.pathname }} />
    )
  if (!me) return <PageState />
  if (me.privacyAccepted === false)
    return (
      <PrivacyConsent
        coach={me.role === 'coach'}
        loggingOut={logout.isPending}
        onLogout={() =>
          logout.mutate(undefined, {
            onSettled: () => navigate(routes.login, { replace: true }),
          })
        }
      />
    )
  // У тренера своего журнала нет — только кабинет; клиенту кабинет не нужен.
  const inCoach = location.pathname.startsWith(routes.coach)
  if (me.role === 'coach' && !inCoach)
    return <Navigate to={routes.coach} replace />
  if (me.role !== 'coach' && inCoach)
    return <Navigate to={routes.today} replace />
  if (startAtFood && me.role !== 'coach')
    return <Navigate to={routes.food} replace />
  return <Outlet />
}

/**
 * Тренер открыл клиента: программа, дневник и питание дальше грузятся от его имени.
 * Кэш прежнего клиента выбрасываем, чтобы не мелькнули чужие данные; детей
 * рисуем только после переключения.
 */
export function CoachClientScope() {
  const { clientId = '' } = useParams()
  const queryClient = useQueryClient()
  const [active, setActive] = useState<string | null>(null)

  useLayoutEffect(() => {
    const drop = () => {
      queryClient.removeQueries({ queryKey: programKey })
      queryClient.removeQueries({ queryKey: entriesKey })
      queryClient.removeQueries({ queryKey: dayNotesKey })
      queryClient.removeQueries({ queryKey: activitiesKey })
      queryClient.removeQueries({ queryKey: nutritionKey })
      queryClient.removeQueries({ queryKey: programsKey })
      viewedProgram.set(null)
    }
    drop()
    actingAs.set(clientId)
    // Дети должны смонтироваться уже после переключения: их запросы стартуют в их эффектах.
    // oxlint-disable-next-line react/set-state-in-effect
    setActive(clientId)
    return () => {
      actingAs.set(null)
      drop()
    }
  }, [clientId, queryClient])

  if (active !== clientId) return <PageState />
  return <Outlet />
}

/**
 * Какую программу показывают «План» (открытая в переключателе) и «Сегодня»
 * (программа на сегодня). Пока область не та, кэш программы выбрасываем и
 * детей не рисуем — чужая программа не мелькнёт. Вне обёртки область пустая:
 * остальные экраны видят активную.
 */
export function ProgramScope({ mode }: { mode: 'plan' | 'today' }) {
  const queryClient = useQueryClient()
  const viewed = useViewedProgram()
  const programs = useQuery(programsQuery())
  // Открытую в «Плане» удалили (например, тренер) — назад к активной.
  const viewedGone =
    !!viewed &&
    !!programs.data &&
    !programs.data.programs.some((p) => p.id === viewed)
  // Список не пришёл (ошибка или нет сети) — «Сегодня» по активной.
  const wanted: string | null | undefined =
    mode === 'plan'
      ? viewedGone
        ? null
        : viewed
      : programs.data
        ? todayProgramId(programs.data, todayIso())
        : programs.isError || programs.isPaused
          ? null
          : undefined
  const [scoped, setScoped] = useState<string | null | undefined>(undefined)

  useLayoutEffect(() => {
    if (viewedGone) viewedProgram.set(null)
  }, [viewedGone])

  useLayoutEffect(() => {
    if (wanted === undefined) return
    // Кэш с прошлого запуска мог остаться от другой программы.
    const ref = queryClient.getQueryData<Program>(programKey)?.program
    const stale = ref && (wanted ? ref.id !== wanted : !ref.active)
    if (programScope.get() !== wanted || stale) {
      programScope.set(wanted)
      queryClient.removeQueries({ queryKey: programKey })
    }
    // Дети должны смонтироваться уже после переключения: их запросы стартуют в их эффектах.
    // oxlint-disable-next-line react/set-state-in-effect
    setScoped(wanted)
  }, [wanted, queryClient])

  // Ушли со страницы — остальные экраны снова видят активную.
  useLayoutEffect(
    () => () => {
      if (programScope.get() === null) return
      programScope.set(null)
      queryClient.removeQueries({ queryKey: programKey })
    },
    [queryClient],
  )

  if (wanted === undefined || scoped !== wanted) return <PageState />
  return <Outlet />
}
