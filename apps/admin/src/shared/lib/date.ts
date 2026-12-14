/** Дата и время из timestamptz: «17 окт 2026, 12:05». */
export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

/** Дата из timestamptz: «17 окт 2026». */
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

/** День YYYY-MM-DD (без пояса): «16 окт». */
export const formatDay = (day: string) =>
  new Date(`${day}T00:00:00`).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
  })

/** Сколько дней прошло с дня YYYY-MM-DD (по местному времени). */
export const daysSince = (day: string, now = new Date()) => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round(
    (today.getTime() - new Date(`${day}T00:00:00`).getTime()) / 86_400_000,
  )
}

/** «сегодня», «вчера», «3 дн. назад», дальше недели — «16 окт». */
export const relativeDay = (day: string, now = new Date()) => {
  const d = daysSince(day, now)
  if (d <= 0) return 'сегодня'
  if (d === 1) return 'вчера'
  if (d < 7) return `${d} дн. назад`
  return formatDay(day)
}
