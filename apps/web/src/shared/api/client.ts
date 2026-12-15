import { env } from '@/shared/config'
import { actingAs } from './acting'
import { programScope } from './program-scope'
import { refreshSession, session } from './session'

export class ApiError extends Error {
  readonly status: number
  /** Тело ответа целиком: например, `retryAfterSec` при блокировке входа. */
  readonly body: Record<string, unknown> | null

  constructor(
    status: number,
    message: string,
    body: Record<string, unknown> | null = null,
  ) {
    super(message)
    this.status = status
    this.body = body
  }
}

/**
 * Программа запроса `/program*`: undefined — та, что на экране в момент
 * отправки; строка или null (активная) — закреплённая за мутацией.
 */
type Pin = string | null | undefined

async function send(path: string, init?: RequestInit, program?: Pin) {
  const isForm = init?.body instanceof FormData
  const token = session.accessToken
  return fetch(`${env.apiUrl}${programScope.pathFor(path, program)}`, {
    ...init,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...actingAs.headerFor(path),
      ...init?.headers,
    },
  })
}

/** Запрос с одной попыткой обновить access-токен; не-2xx — ApiError. */
async function sendChecked(
  path: string,
  init?: RequestInit,
  program?: Pin,
): Promise<Response> {
  let res = await send(path, init, program)
  // Access-токен истёк или его нет после перезагрузки: одна попытка обновить.
  if (
    res.status === 401 &&
    !/^\/auth\/(login|register|refresh|logout)/.test(path)
  ) {
    if (await refreshSession()) res = await send(path, init, program)
    else if (session.hasSession()) session.notifyExpired()
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as
      | ({
          message?: string | string[]
        } & Record<string, unknown>)
      | null
    const message = Array.isArray(body?.message)
      ? body.message.join(', ')
      : (body?.message ?? res.statusText)
    throw new ApiError(res.status, message, body)
  }
  return res
}

async function request<T>(
  path: string,
  init?: RequestInit,
  program?: Pin,
): Promise<T> {
  const res = await sendChecked(path, init, program)
  // 204 No Content (например, DELETE) — тела нет.
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

const methods = (program?: Pin) => ({
  get: <T>(path: string) => request<T>(path, undefined, program),
  post: <T>(path: string, body?: unknown) =>
    request<T>(
      path,
      {
        method: 'POST',
        body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
      },
      program,
    ),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }, program),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }, program),
  delete: (path: string, body?: unknown) =>
    request<void>(
      path,
      {
        method: 'DELETE',
        ...(body !== undefined && { body: JSON.stringify(body) }),
      },
      program,
    ),
})

export const api = {
  ...methods(),
  /**
   * Запросы `/program*` к одной программе (null — активная), где бы ни был
   * экран к моменту отправки: мутация без сети уйдёт позже — туда же.
   */
  forProgram: (programId: string | null) => methods(programId),
}

/**
 * Запрос не дошёл до сервера (нет сети) или сервер упал (5xx) — такое имеет
 * смысл повторить позже. Ответы 4xx — нет: данные не примут и потом.
 */
export const isRetryable = (error: unknown) =>
  !(error instanceof ApiError) || error.status >= 500
