import type { components } from '../../api/schema.d.ts'
import { Dialog } from '../../components/Dialog.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { api } from '../../lib/api.ts'
import { useSubmit } from '../../lib/forms.ts'

export type Deletion = { title: string; count: number; which: components['schemas']['BookDeletion'] }

type DeleteBooksProps = { deletion: Deletion; onClose: () => void; onDeleted: () => void }

/** Asks before deleting, because it cannot be undone. */
export function DeleteBooks({ deletion: { title, count, which }, onClose, onDeleted }: DeleteBooksProps) {
  const { onSubmit, error, pending } = useSubmit(async () => {
    await api('POST', '/admin/books/deletion', which)
    onDeleted()
  })

  return (
    <Dialog title={count === 1 ? `Xóa “${title}”?` : `Xóa ${count} tựa sách?`} onClose={onClose}>
      <form className="stack" onSubmit={onSubmit}>
        <p>Sách đã xóa không thể khôi phục. Các đơn đã đặt không thay đổi.</p>
        <p>Nếu chỉ tạm ngừng bán, hãy dùng nút “Ẩn”.</p>
        <OtherProblem error={error} />
        <div className="row">
          <button className="button danger" aria-disabled={pending}>
            {pending ? 'Đang xóa…' : count === 1 ? 'Xóa sách' : `Xóa ${count} tựa sách`}
          </button>
          <button type="button" className="button outline" onClick={onClose}>
            Không xóa
          </button>
        </div>
      </form>
    </Dialog>
  )
}
