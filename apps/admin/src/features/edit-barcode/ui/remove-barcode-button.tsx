import { Trash2 } from 'lucide-react'
import type { BarcodeItem } from '@/entities/barcode'
import { errorText } from '@/shared/api'
import { attempt } from '@/shared/lib'
import { ConfirmButton, menuItemClass } from '@/shared/ui'
import { useRemoveBarcode } from '../model/use-barcode-mutations'

/** Пункт меню «Удалить» с подтверждением. */
export function RemoveBarcodeButton({ item }: { item: BarcodeItem }) {
  const remove = useRemoveBarcode()
  return (
    <ConfirmButton
      variant="ghost"
      size="sm"
      className={menuItemClass}
      title="Удалить штрихкод?"
      text={`«${item.name}» пропадёт из общей базы. Следующий скан ${item.code} снова спросит Open Food Facts, а если там пусто — предложит внести состав.`}
      confirmLabel="Удалить"
      danger
      pending={remove.isPending}
      error={remove.isError ? errorText(remove.error) : null}
      onOpen={remove.reset}
      onConfirm={() => attempt(() => remove.mutateAsync(item.code))}
    >
      <Trash2 />
      Удалить
    </ConfirmButton>
  )
}
