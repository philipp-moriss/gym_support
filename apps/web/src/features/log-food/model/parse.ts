/** «12,5» → 12.5; пусто → NaN. */
export const parseNum = (s: string) =>
  s.trim() === '' ? Number.NaN : Number(s.replace(',', '.'))
