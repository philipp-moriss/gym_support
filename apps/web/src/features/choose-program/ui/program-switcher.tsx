import {
  CalendarCheck,
  Check,
  ChevronDown,
  Dumbbell,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'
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
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          haptic()
          setOpen(true)
        }}
        className="flex w-full max-w-md cursor-pointer items-center gap-3 rounded-md bg-card p-3 text-left text-card-foreground transition-transform hover:-translate-y-0.5 active:scale-[0.99]"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-ink">
          <Dumbbell className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="mono-label text-muted-foreground">
            {mode === 'today' ? 'Сегодня по программе' : 'Программа'}
          </span>
          <span className="truncate text-[17px] leading-tight font-bold">
            {shown?.title}
          </span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground" />
      </button>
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

/** Цвет кружка: активная — жёлтый, на сегодня — небо, остальные — сирень. */
const tone = (active: boolean, today?: boolean) =>
  active ? 'var(--hi-vis-yellow)' : today ? 'var(--sky)' : 'var(--lilac)'

/**
 * Программа в списке «Плана»: кружок с иконкой, название и подпись (тап —
 * открыть), справа — переименовать и удалить, снизу — главные действия.
 * Активная — жёлтый контур.
 */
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
  const Icon = today && !program.active ? CalendarCheck : Dumbbell
  const hint = [
    `${program.exercises} ${plural(program.exercises, ['упражнение', 'упражнения', 'упражнений'])}`,
    program.active ? 'активная' : today ? 'на сегодня' : null,
    // Активная и так открыта по умолчанию — подпись только для чужой.
    shown && !program.active ? 'открыта' : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const save = () => {
    fresh()
    rename.mutate(
      { id: program.id, title: title.trim() },
      { onSuccess: () => setRenaming(false) },
    )
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-md p-3',
        program.active ? 'bg-card ring-[3px] ring-accent' : 'bg-muted',
      )}
    >
      <div className="flex items-center gap-2">
        {renaming ? (
          <form
            className="flex min-w-0 flex-1 gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (title.trim() && !rename.isPending) save()
            }}
          >
            <Input
              value={title}
              maxLength={60}
              autoFocus
              aria-label="Название программы"
              onChange={(e) => setTitle(e.target.value)}
            />
            <Button
              type="submit"
              variant="ink"
              disabled={rename.isPending || !title.trim()}
            >
              Сохранить
            </Button>
          </form>
        ) : (
          <button
            type="button"
            disabled={shown}
            onClick={() => {
              haptic()
              onOpen()
            }}
            className="-m-1 flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md p-1 text-left transition-transform active:scale-[0.99] disabled:cursor-default disabled:active:scale-100"
          >
            <span
              className="grid size-11 shrink-0 place-items-center rounded-full text-ink"
              style={{ background: tone(program.active, today) }}
            >
              <Icon className="size-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[17px] leading-tight font-bold break-words">
                {program.title}
              </span>
              <span className="text-sm text-muted-foreground">{hint}</span>
            </span>
          </button>
        )}
        <Button
          size="icon"
          variant="ghost"
          className="size-9"
          aria-label={renaming ? 'Отменить переименование' : 'Переименовать'}
          onClick={() => {
            fresh()
            setTitle(program.title)
            setRenaming((v) => !v)
          }}
        >
          {renaming ? <X /> : <Pencil />}
        </Button>
        {!program.active && !renaming && (
          <Button
            size="icon"
            variant="ghost"
            className="size-9 text-destructive"
            aria-label="Удалить программу"
            onClick={() => {
              fresh()
              setDeleting(true)
            }}
          >
            <Trash2 />
          </Button>
        )}
      </div>
      {!program.active && !deleting && (
        <div
          className={cn(
            'grid gap-2',
            today !== undefined ? 'grid-cols-[1fr_auto]' : 'grid-cols-1',
          )}
        >
          <Button
            size="sm"
            variant="ink"
            className="w-full px-3 tracking-normal"
            haptic
            disabled={activate.isPending}
            onClick={() => {
              fresh()
              activate.mutate(program.id)
            }}
          >
            Сделать активной
          </Button>
          {today !== undefined && (
            <Button
              size="sm"
              variant="outline"
              className="w-full px-3 tracking-normal"
              disabled={setToday.isPending}
              onClick={() => {
                fresh()
                setToday.mutate(today ? null : program.id)
              }}
            >
              {today ? 'Снять на сегодня' : 'На сегодня'}
            </Button>
          )}
        </div>
      )}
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
