export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? '/api',
  /**
   * Куда писать, если потерял код или есть вопрос по данным: ссылка на
   * Telegram, почту (`mailto:`) и т. п. Нет — подсказываем обратиться к тренеру.
   */
  supportUrl: (import.meta.env.VITE_SUPPORT_URL as string | undefined) || null,
}
