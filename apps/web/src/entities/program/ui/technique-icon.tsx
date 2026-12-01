import { Eye, Info } from 'lucide-react'

/** Есть фото — глазик (посмотреть), только шаги и нюансы — «i» (почитать). */
export function TechniqueIcon({
  technique,
  className,
}: {
  technique: { images: string[] }
  className?: string
}) {
  return technique.images.length > 0 ? (
    <Eye className={className} />
  ) : (
    <Info className={className} />
  )
}
