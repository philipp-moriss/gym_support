/** Что нужно шторке техники: у упражнения программы и у записи каталога одно и то же. */
export interface Technique {
  name: string
  images: string[]
  howTo: string[]
  tips: string[]
}

/** Есть ли что показать по глазику. */
export const hasTechnique = (t: Omit<Technique, 'name'>) =>
  t.images.length + t.howTo.length + t.tips.length > 0

/**
 * Кэш на телефоне мог сохраниться до появления фото и шагов: у таких
 * упражнений полей нет, а не пустые списки. Достраиваем при чтении.
 */
export const withTechnique = <
  T extends { images?: string[]; howTo?: string[] },
>(
  x: T,
): T & { images: string[]; howTo: string[] } => ({
  ...x,
  images: x.images ?? [],
  howTo: x.howTo ?? [],
})
