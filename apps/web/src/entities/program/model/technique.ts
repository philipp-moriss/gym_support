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
