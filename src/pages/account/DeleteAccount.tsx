import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { Dialog } from '../../components/Dialog.tsx'
import { Message } from '../../components/Message.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { api } from '../../lib/api.ts'
import { useDelivery } from '../../lib/checkout.ts'
import { useCustomer } from '../../lib/customer.ts'
import { invalidField, useSubmit } from '../../lib/forms.ts'
import { useApi } from '../../lib/useApi.ts'
import { CurrentPassword } from './CurrentPassword.tsx'

export function DeleteAccount() {
  const [open, setOpen] = useState(false)
  return (
    <section className="box stack">
      <h2>Xóa tài khoản</h2>
      <p>Xóa thông tin tài khoản và danh sách đơn của bạn. Các đơn đã đặt vẫn được tiệm xử lý.</p>
      <button className="button danger outline" onClick={() => setOpen(true)}>
        Xóa tài khoản
      </button>
      {open && <DeleteDialog onClose={() => setOpen(false)} />}
    </section>
  )
}

function DeleteDialog({ onClose }: { onClose: () => void }) {
  const { setSignedIn } = useCustomer()
  const { setDelivery } = useDelivery()
  const navigate = useNavigate()
  const orders = useApi<components['schemas']['CustomerOrderList']>('/customer/orders?page=1')
  const codes = orders.data?.unfinished

  const { onSubmit, error, pending } = useSubmit(async (values) => {
    const currentPassword = values.get('currentPassword')
    if (!currentPassword) throw invalidField('currentPassword', 'REQUIRED')
    await api('POST', '/customer/account/deletion', { currentPassword })
    // The details at checkout can come from the account.
    setDelivery(undefined)
    await navigate('/da-xoa-tai-khoan', { replace: true })
    setSignedIn(false)
  })
  const close = () => {
    // Otherwise nobody would see whether the account was deleted.
    if (!pending) onClose()
  }

  return (
    <Dialog title="Xóa tài khoản?" onClose={close}>
      <form className="stack" onSubmit={onSubmit}>
        <p>Không thể hoàn tác. Bạn sẽ không còn thấy danh sách đơn của mình.</p>
        {codes && codes.length > 0 && (
          <Message kind="warning">
            <strong>Bạn có {codes.length} đơn chưa hoàn thành.</strong>
            <br />
            Đơn vẫn được giao. Hãy lưu mã <strong>{codes.join(', ')}</strong> để tra cứu cùng số điện thoại.
          </Message>
        )}
        <p className="muted small">Tiệm giữ lại thông tin trong các đơn đã đặt để giao hàng và đối chiếu.</p>
        <CurrentPassword error={error} />
        {/* Without the order codes, the customer could lose track of open orders. */}
        <OtherProblem error={error ?? orders.error} />
        <div className="row">
          <button className="button danger" disabled={!codes} aria-disabled={pending}>
            {pending ? 'Đang xóa…' : 'Xóa tài khoản'}
          </button>
          <button type="button" className="button outline" onClick={close}>
            Giữ tài khoản
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export function AccountDeletedPage() {
  return (
    <div className="narrow stack">
      <h1>Đã xóa tài khoản</h1>
      <p>Các đơn đã đặt vẫn được xử lý. Bạn có thể tra cứu từng đơn bằng mã đơn và số điện thoại.</p>
      <Link className="button" to="/">
        Xem sách đang bán
      </Link>
    </div>
  )
}
