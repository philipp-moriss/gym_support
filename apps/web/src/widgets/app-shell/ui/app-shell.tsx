import { Apple, CalendarCheck, ClipboardList, UserRound } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { PendingFoodBadge } from '@/features/log-food'
import { PendingBadge } from '@/features/log-entry'
import { RestTimerBar } from '@/features/rest-timer'
import { routes } from '@/shared/config'
import { cn, haptic, useNavHidden } from '@/shared/lib'
import { HapticOverlay } from '@/shared/ui'

const tabs = [
  { to: routes.today, label: 'Сегодня', icon: CalendarCheck, end: true },
  { to: routes.plan, label: 'План', icon: ClipboardList, end: false },
  { to: routes.food, label: 'Питание', icon: Apple, end: false },
  { to: routes.profile, label: 'Профиль', icon: UserRound, end: false },
]

/**
 * Страница и плавающее меню-«пилюля» снизу: «Сегодня», «План», «Питание»,
 * «Профиль». На узком экране подпись только у открытой вкладки.
 */
export function AppShell() {
  const { pathname } = useLocation()
  const navHidden = useNavHidden()
  return (
    <>
      <main
        key={pathname}
        className="rise mx-auto flex w-full max-w-2xl flex-col px-4 pt-8 pb-48 sm:pt-12"
      >
        <Outlet />
      </main>

      <nav
        aria-hidden={navHidden || undefined}
        inert={navHidden}
        className={cn(
          'fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-4 pb-[max(16px,env(safe-area-inset-bottom))] transition-[translate,opacity] duration-200',
          navHidden && 'pointer-events-none translate-y-[150%] opacity-0',
        )}
      >
        <PendingBadge />
        <PendingFoodBadge />
        <RestTimerBar />
        <div className="flex gap-1 rounded-full bg-ink p-1.5">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              onClick={() => {
                haptic()
                window.scrollTo({ top: 0 })
              }}
              className={({ isActive }) =>
                cn(
                  'relative flex h-12 items-center gap-2 rounded-full px-4 text-sm font-bold transition-[background-color,color] duration-300 sm:px-5',
                  isActive
                    ? 'bg-accent text-accent-foreground'
                    : 'text-bone-white/70 hover:text-bone-white',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <t.icon className="size-5" />
                  <span className={cn(!isActive && 'sr-only sm:not-sr-only')}>
                    {t.label}
                  </span>
                  <HapticOverlay />
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  )
}
