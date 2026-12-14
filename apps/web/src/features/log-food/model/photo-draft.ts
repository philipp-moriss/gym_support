/**
 * Фото еды, выбранное в «Что съел?», на пути к экрану разбора. Файл в адрес
 * не положить, поэтому держим его здесь, пока экран его не заберёт.
 */
let draft: File | null = null

export function setPhotoDraft(file: File) {
  draft = file
}

/** Забрать фото один раз: после перезагрузки экран начнёт с выбора фото. */
export function takePhotoDraft(): File | null {
  const f = draft
  draft = null
  return f
}
