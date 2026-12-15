import { Check, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import {
  todayProgramId,
  usePrograms,
  useViewedProgram,
  viewedProgram,
  type ProgramSummary,
} from '@/entities/program'
import { useMe } from '@/entities/session'
import { cn, haptic, plural, todayIso } from '@/shared/lib'
import { Button, Confirm, Input, Sheet } from '@/shared/ui'
import {
  useActivateProgram,
  useDeleteProgram,
  useRenameProgram,
  useSetTodayProgram,
} from '../model/use-programs'
import { NewProgram } from './new-program'

/**
 * Пилюля с названием программы и шит со списком. `plan` — открыть, сделать
 * активной, переименовать, удалить, новая из шаблона. `today` — по какой
 * программе тренировка сегодня (только сам клиент; при одной программе
 * пилюли нет).
 */
export function ProgramSwitcher({ mode }: { mode: 'plan' | 'today' }) {
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const { data } = usePrograms()
  const viewed = useViewedProgram()
  const setToday = useSetTodayProgram()
  const { data: me } = useMe()
  if (!data) return null
  if (mode === 'today' && data.programs.length < 2) return null
  const active = data.programs.find((p) => p.active)
  const todayId = todayProgramId(data, todayIso())
  // «На сегодня» выбирает только сам клиент, не тренер.
  const ownToday = !!me && me.role !== 'coach'
  const shownId = (mode === 'plan' ? viewed : todayId) ?? active?.id
  const shown = data.programs.find((p) => p.id === shownId) ?? active

  const close = () => {
    setOpen(false)
    setAdding(false)
    setToday.reset()
  }

  return (
    <>
      <Button
        variant="highlight"
        size="sm"
        className="max-w-full self-start"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          haptic()
          setOpen(true)
        }}
      >
        <span className="truncate">
          {mode === 'today' ? `По программе «${shown?.title}»` : shown?.title}
        </span>
        <ChevronDown />
      </Button>
      {open && (
        <Sheet label="Программы" onClose={close}>
          <div className="-mx-1 flex max-h-[68dvh] flex-col gap-3 overflow-y-auto px-1 py-1">
            <div className="flex flex-col gap-1">
              <h2 className="display text-2xl">
                {mode === 'today' ? 'Сегодня по программе' : 'Программы'}
              </h2>
              {mode === 'today' && (
                <span className="text-sm text-muted-foreground">
                  Только на сегодня — завтра снова по активной.
                </span>
              )}
            </div>
            {data.programs.map((p) =>
              mode === 'today' ? (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={p.id === shownId}
                  disabled={setToday.isPending}
                  onClick={() => {
                    haptic()
                    if (p.id === shownId) return close()
                    setToday.mutate(p.active ? null : p.id, {
                      onSuccess: close,
                    })
                  }}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-3 rounded-md border-2 p-3 text-left transition-[border-color,transform] active:scale-[0.98] disabled:opacity-50',
                    p.id === shownId
                      ? 'border-ink ring-4 ring-accent'
                      : 'border-input hover:border-ink',
                  )}
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-bold">{p.title}</span>
                    {p.active && (
                      <span className="text-sm text-muted-foreground">
                        активная
                      </span>
                    )}
                  </span>
                  {p.id === shownId && <Check className="size-4 shrink-0" />}
                </button>
              ) : (
                <ProgramRow
                  key={p.id}
                  program={p}
                  shown={p.id === shownId}
                  today={ownToday ? p.id === todayId : undefined}
                  onOpen={() => {
                    viewedProgram.set(p.active ? null : p.id)
                    close()
                  }}
                />
              ),
            )}
            {mode === 'today' && setToday.isError && (
              <span className="text-sm text-destructive">
                {setToday.error.message}
              </span>
            )}
            {mode === 'plan' &&
              (adding ? (
                <NewProgram
                  onDone={() => setAdding(false)}
                  onCancel={() => setAdding(false)}
                />
              ) : (
                <Button
                  variant="outline"
                  className="self-start"
                  onClick={() => setAdding(true)}
                >
                  Новая из шаблона
                </Button>
              ))}
          </div>
        </Sheet>
      )}
    </>
  )
}

/** Программа в списке «Плана»: активная — жёлтый контур и подпись. */
function ProgramRow({
  program,
  shown,
  today,
  onOpen,
}: {
  program: ProgramSummary
  shown: boolean
  /** Выбрана ли на сегодня; undefined — выбирать нельзя (тренер). */
  today?: boolean
  onOpen: () => void
}) {
  const [renaming, setRenaming] = useState(false)
  const [title, setTitle] = useState(program.title)
  const [deleting, setDeleting] = useState(false)
  const activate = useActivateProgram()
  const rename = useRenameProgram()
  const remove = useDeleteProgram()
  const setToday = useSetTodayProgram()
  const error = activate.error ?? rename.error ?? remove.error ?? setToday.error
  /** Новое действие — прежняя ошибка уже не про него. */
  const fresh = () => {
    activate.reset()
    rename.reset()
    remove.reset()
    setToday.reset()
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-md p-3',
        program.active ? 'border-[3px] border-accent' : 'bg-muted',
      )}
    >
      {renaming ? (
        <div className="flex gap-2">
          <Input
            value={title}
            maxLength={60}
            autoFocus
            aria-label="Название программы"
            onChange={(e) => setTitle(e.target.value)}
          />
          <Button
            variant="ink"
            disabled={rename.isPending || !title.trim()}
            onClick={() => {
              fresh()
              rename.mutate(
                { id: program.id, title: title.trim() },
                { onSuccess: () => setRenaming(false) },
              )
            }}
          >
            Сохранить
          </Button>
        </div>
      ) : (
        <div className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 font-bold break-words">{program.title}</span>
          <span className="mono-label shrink-0 text-muted-foreground">
            {program.active
              ? 'активная'
              : `${program.exercises} ${plural(program.exercises, ['упражнение', 'упражнения', 'упражнений'])}`}
          </span>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {!shown && (
          <Button size="sm" variant="outline" onClick={onOpen}>
            Открыть
          </Button>
        )}
        {!program.active && (
          <Button
            size="sm"
            variant="ink"
            haptic
            disabled={activate.isPending}
            onClick={() => {
              fresh()
              activate.mutate(program.id)
            }}
          >
            Сделать активной
          </Button>
        )}
        {!program.active && today !== undefined && (
          <Button
            size="sm"
            variant="outline"
            disabled={setToday.isPending}
            onClick={() => {
              fresh()
              setToday.mutate(today ? null : program.id)
            }}
          >
            {today ? 'Снять на сегодня' : 'На сегодня'}
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            fresh()
            setTitle(program.title)
            setRenaming((v) => !v)
          }}
        >
          {renaming ? 'Отмена' : 'Переименовать'}
        </Button>
        {!program.active && !deleting && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              fresh()
              setDeleting(true)
            }}
          >
            Удалить
          </Button>
        )}
      </div>
      {deleting && (
        <Confirm
          danger
          text={`Удалить «${program.title}» со всеми упражнениями? Записи дневника останутся.`}
          onCancel={() => setDeleting(false)}
        >
          <Button
            size="sm"
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => {
              fresh()
              remove.mutate(program.id)
            }}
          >
            Удалить
          </Button>
        </Confirm>
      )}
      {error && (
        <span className="text-sm text-destructive">{error.message}</span>
      )}
    </div>
  )
}
