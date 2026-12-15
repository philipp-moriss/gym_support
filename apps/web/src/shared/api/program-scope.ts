/**
 * Какую программу смотрит экран: запросы `/program*` (кроме журнала правок)
 * получают `?programId=`. null — активная. Ставит обёртка роутера ProgramScope.
 */
let programId: string | null = null

/** `/program`, `/program?…`, `/program/…`, но не `/program/changes` и не `/programs`. */
const SCOPED = /^\/program(\/(?!changes(\/|\?|$))|\?|$)/

export const programScope = {
  get: () => programId,
  set(id: string | null) {
    programId = id
  },
  /** `id` — программа, закреплённая за запросом (мутации); по умолчанию текущая. */
  pathFor(path: string, id: string | null = programId) {
    if (!id || !SCOPED.test(path)) return path
    const sep = path.includes('?') ? '&' : '?'
    return `${path}${sep}programId=${encodeURIComponent(id)}`
  },
}
