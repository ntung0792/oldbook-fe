import { useState } from 'react'
import { Dialog } from '../../components/Dialog.tsx'
import { TextField } from '../../components/Field.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { readText } from '../../lib/checkout.ts'
import { invalidField, useSubmit } from '../../lib/forms.ts'
import { fieldMessage } from '../../lib/messages.ts'
import { useStore } from '../../lib/store.ts'
import { isOutdated, type OwnerOrder, type SaveOrder } from './order.ts'

/** Reads both fields. The code is needed, the delivery company is not. */
export function readShipping(values: FormData) {
  const shippingCode = readText(values, 'shippingCode')
  if (!shippingCode) throw invalidField('shippingCode', 'REQUIRED')
  return { shippingCode, carrier: readText(values, 'carrier') }
}

type ShippingFieldsProps = { shippingCode?: string; carrier?: string; error: unknown }

export function ShippingFields({ shippingCode, carrier, error }: ShippingFieldsProps) {
  return (
    <>
      <TextField
        label="Mã vận đơn"
        name="shippingCode"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        defaultValue={shippingCode}
        hint="Mã do đơn vị vận chuyển cấp khi bạn gửi hàng."
        error={fieldMessage(error, 'shippingCode', {
          REQUIRED: 'Nhập mã vận đơn.',
          INVALID: 'Mã vận đơn chỉ gồm chữ không dấu, chữ số và các dấu . - / _',
          LENGTH: 'Mã vận đơn có tối đa 50 ký tự.',
        })}
      />
      <TextField
        label="Đơn vị vận chuyển"
        name="carrier"
        optional
        autoComplete="off"
        placeholder="Ví dụ: Giao Hàng Nhanh"
        defaultValue={carrier}
        error={fieldMessage(error, 'carrier', { LENGTH: 'Tên đơn vị vận chuyển có tối đa 100 ký tự.' })}
      />
    </>
  )
}

/** Whether the customer hears about changes of this order by email. */
export const useCustomerEmail = (order: OwnerOrder) => (useStore().emailsOn ? order.email : undefined)

/** The shipping code of an order. It can be corrected while the order is on its way. */
export function ShippingBox({ order, save }: { order: OwnerOrder; save: SaveOrder }) {
  const [correcting, setCorrecting] = useState(false)
  const onItsWay = order.status === 'SHIPPED'
  // Orders that were shipped before the store used codes have none.
  if (!order.shippingCode && !onItsWay) return null

  return (
    <section className="box order-shipping">
      <div className="row between">
        <h2>Vận chuyển</h2>
        {onItsWay && (
          <button className="link" aria-label="Sửa mã vận đơn" onClick={() => setCorrecting(true)}>
            Sửa
          </button>
        )}
      </div>
      <dl className="details">
        {order.carrier && (
          <>
            <dt>Đơn vị</dt>
            <dd>{order.carrier}</dd>
          </>
        )}
        <dt>Mã vận đơn</dt>
        <dd>
          <strong>{order.shippingCode ?? 'Chưa có'}</strong>
        </dd>
      </dl>
      {correcting && onItsWay && <CorrectionDialog order={order} save={save} onClose={() => setCorrecting(false)} />}
    </section>
  )
}

type CorrectionDialogProps = { order: OwnerOrder; save: SaveOrder; onClose: () => void }

function CorrectionDialog({ order, save, onClose }: CorrectionDialogProps) {
  const email = useCustomerEmail(order)
  const { onSubmit, error } = useSubmit(async (values) => {
    const shipping = readShipping(values)
    try {
      await save('shipping', shipping)
      onClose()
    } catch (e) {
      // The page now shows the current code.
      if (isOutdated(e)) onClose()
      throw e
    }
  })
  return (
    <Dialog title="Sửa mã vận đơn" onClose={onClose}>
      <form className="stack" onSubmit={onSubmit}>
        <ShippingFields shippingCode={order.shippingCode} carrier={order.carrier} error={error} />
        {email && <p className="muted small">Khách sẽ nhận một email mới với mã đã sửa.</p>}
        <OtherProblem error={error} />
        <div className="row">
          <button className="button">{email ? 'Lưu và gửi email' : 'Lưu'}</button>
          <button type="button" className="button outline" onClick={onClose}>
            Quay lại
          </button>
        </div>
      </form>
    </Dialog>
  )
}
