import { ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { routes } from '@/shared/config'
import { Button } from '@/shared/ui'
import { useAcceptPrivacy } from '../model/use-accept-privacy'

/**
 * Экран вместо приложения, пока не принята политика: у старых аккаунтов и у
 * тех, кого завёл тренер (при регистрации галочка ставится сразу).
 */
export function PrivacyConsent({
  coach,
  onLogout,
  loggingOut,
}: {
  /** Тренер: он видит чужие данные — пункты про его ответственность. */
  coach?: boolean
  onLogout: () => void
  loggingOut?: boolean
}) {
  const accept = useAcceptPrivacy()
  return (
    <main className="rise mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <span className="grid size-14 place-items-center rounded-full bg-accent text-ink">
        <ShieldCheck className="size-7" />
      </span>
      <div className="flex flex-col gap-3">
        <h1 className="display text-5xl text-accent">Твои данные</h1>
        <p className="text-[15px] text-stage-muted">
          Прежде чем продолжить — коротко о том, что мы храним.
        </p>
      </div>
      <ul className="flex list-disc flex-col gap-1.5 rounded-md bg-block p-4 pl-8 text-[15px]">
        {coach ? (
          <>
            <li>
              ты видишь тренировки, питание и самочувствие своих клиентов — это
              данные о здоровье, их нельзя передавать дальше;
            </li>
            <li>
              твои заметки о здоровье клиента и его дневник уходят на разбор ИИ,
              когда ты его запускаешь;
            </li>
            <li>клиент может отвязаться или удалить аккаунт в любой момент.</li>
          </>
        ) : (
          <>
            <li>тренировки, самочувствие и боль, питание и вес тела;</li>
            <li>
              твой тренер (если он есть) видит их и может отправить на разбор
              ИИ;
            </li>
            <li>данные не продаём и не показываем рекламу;</li>
            <li>аккаунт можно удалить в профиле — со всеми данными сразу.</li>
          </>
        )}
      </ul>
      <Link
        to={routes.privacy}
        className="self-start font-bold underline decoration-2 underline-offset-4"
      >
        Политика конфиденциальности целиком
      </Link>
      {accept.isError && (
        <p className="font-semibold">
          Не получилось сохранить. Попробуй ещё раз.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => accept.mutate()} disabled={accept.isPending}>
          Принимаю
        </Button>
        <Button variant="ghost" disabled={loggingOut} onClick={onLogout}>
          Выйти
        </Button>
      </div>
    </main>
  )
}
