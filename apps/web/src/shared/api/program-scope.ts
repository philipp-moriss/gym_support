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
  pathFor(path: string) {
    if (!programId || !SCOPED.test(path)) return path
    const sep = path.includes('?') ? '&' : '?'
    return `${path}${sep}programId=${encodeURIComponent(programId)}`
  },
}
