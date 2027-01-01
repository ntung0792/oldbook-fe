import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { DeliveryFields } from '../../components/DeliveryFields.tsx'
import { TextAreaField } from '../../components/Field.tsx'
import { LoadingFailed } from '../../components/LoadingFailed.tsx'
import { Message } from '../../components/Message.tsx'
import { OrderSteps } from '../../components/OrderSteps.tsx'
import { OrderSummary } from '../../components/OrderSummary.tsx'
import { OrderStatusLabel, PaymentStatusLabel } from '../../components/Status.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { checkRecipient, readRecipient } from '../../lib/checkout.ts'
import { formatDateTime, formatPhone } from '../../lib/format.ts'
import { useSubmit } from '../../lib/forms.ts'
import { orderPaymentMethods } from '../../lib/labels.ts'
import { errorMessage, fieldMessage } from '../../lib/messages.ts'
import { useStore } from '../../lib/store.ts'
import { useApi } from '../../lib/useApi.ts'
import { isOutdated, type OwnerOrder, type SaveOrder } from './order.ts'
import { OrderActions } from './OrderActions.tsx'
import { SentEmails } from './SentEmails.tsx'
import { ShippingBox } from './Shipping.tsx'

export function OrderPage() {
  const { code = '' } = useParams()
  const { data, error, reload } = useApi<OwnerOrder>(`/admin/orders/${encodeURIComponent(code)}`)
  if (error instanceof ApiError && error.status === 404) {
    return (
      <>
        <BackLink />
        <p>Không tìm thấy đơn hàng này.</p>
      </>
    )
  }
  if (error !== undefined) return <LoadingFailed error={error} onRetry={reload} />
  // A new key starts again when another order opens.
  return data ? <OrderView key={code} loaded={data} /> : null
}

function OrderView({ loaded }: { loaded: OwnerOrder }) {
  const [order, setOrder] = useState(loaded)
  const [outdated, setOutdated] = useState(false)
  const { onOrderChanged } = useOutletContext<{ onOrderChanged: () => void }>()

  // The store sends emails within seconds after a change, so the page looks again while one is waiting.
  useEffect(() => {
    if (!order.emails.some((email) => email.state === 'WAITING')) return
    let current = true
    const timer = setTimeout(async () => {
      const latest = await api<OwnerOrder>('GET', `/admin/orders/${order.code}`).catch(() => undefined)
      // Only the emails. Other changes must not appear unnoticed.
      if (current && latest) setOrder((shown) => ({ ...shown, emails: latest.emails }))
    }, 6000)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [order])

  const save: SaveOrder = async (part, change) => {
    setOutdated(false)
    try {
      setOrder(await api<OwnerOrder>('PUT', `/admin/orders/${order.code}/${part}`, { version: order.version, ...change }))
    } catch (error) {
      if (isOutdated(error) && error.details.order) {
        setOrder(error.details.order)
        setOutdated(true)
        window.scrollTo(0, 0)
      }
      throw error
    } finally {
      onOrderChanged()
    }
  }

  const correctable = order.status === 'NEW' || order.status === 'CONFIRMED'
  return (
    <>
      <BackLink />
      {outdated && (
        <div className="outdated">
          <Message kind="warning" announce>
            <strong>Chưa lưu: đơn này vừa được thay đổi ở nơi khác.</strong>
            <br />
            Trang đang hiện thông tin mới nhất. Hãy kiểm tra rồi thực hiện lại nếu cần.
          </Message>
        </div>
      )}
      <div className="row between">
        <div>
          <h1 className="order-code">{order.code}</h1>
          <p className="muted small">Đặt lúc {formatDateTime(order.placedAt)}</p>
        </div>
        <div className="row stamped">
          <OrderStatusLabel value={order.status} />
          <PaymentStatusLabel value={order.paymentStatus} />
        </div>
      </div>
      <div className="order-progress">
        <OrderSteps status={order.status} />
      </div>
      <div className="order-page">
        <div className="order-side">
          <OrderActions order={order} save={save} />
          <ShippingBox order={order} save={save} />
          <SentEmails order={order} />
          <NoteForm note={order.ownerNote ?? ''} save={save} />
          <History events={order.events} />
        </div>
        <div className="order-main">
          <section className="box">
            <h2>Sách trong đơn</h2>
            <OrderSummary
              books={order.items}
              subtotal={order.subtotal}
              deliveryFee={order.deliveryFee}
              freeDeliveryFrom={order.freeDeliveryFrom}
            />
            {correctable && <p className="muted small change-books">Muốn đổi sách: hủy đơn này và nhờ khách đặt lại.</p>}
          </section>
          <DeliveryBox order={order} correctable={correctable} save={save} />
        </div>
      </div>
    </>
  )
}

function BackLink() {
  return (
    <p className="small back">
      <Link to="/quan-ly/don-hang">‹ Tất cả đơn hàng</Link>
    </p>
  )
}

type DeliveryBoxProps = { order: OwnerOrder; correctable: boolean; save: SaveOrder }

function DeliveryBox({ order, correctable, save }: DeliveryBoxProps) {
  const [form, setForm] = useState<'unused' | 'open' | 'closed'>('unused')
  const close = () => setForm('closed')

  if (form === 'open' && correctable) {
    return (
      <section className="box stack">
        <h2>Nhận hàng</h2>
        <DeliveryForm order={order} save={save} onClose={close} />
      </section>
    )
  }
  return (
    <section className="box">
      <div className="row between">
        <h2>Nhận hàng</h2>
        {correctable && (
          <button
            className="link"
            aria-label="Sửa thông tin nhận hàng"
            // The focus returns here when the form closes.
            // oxlint-disable-next-line jsx-a11y/no-autofocus
            autoFocus={form === 'closed'}
            onClick={() => setForm('open')}
          >
            Sửa
          </button>
        )}
      </div>
      <dl className="details">
        <dt>Người nhận</dt>
        <dd>{order.recipientName}</dd>
        <dt>Điện thoại</dt>
        <dd>{formatPhone(order.phone)}</dd>
        {order.email && (
          <>
            <dt>Email</dt>
            <dd>{order.email}</dd>
          </>
        )}
        <dt>Địa chỉ</dt>
        <dd>
          {order.street}, {order.ward}, {order.province}
        </dd>
        {order.deliveryNote && (
          <>
            <dt>Ghi chú</dt>
            <dd className="own-lines">{order.deliveryNote}</dd>
          </>
        )}
        <dt>Thanh toán</dt>
        <dd>{orderPaymentMethods[order.paymentMethod]}</dd>
      </dl>
    </section>
  )
}

type DeliveryFormProps = { order: OwnerOrder; save: SaveOrder; onClose: () => void }

function DeliveryForm({ order, save, onClose }: DeliveryFormProps) {
  const { emailsOn } = useStore()
  const { onSubmit, error } = useSubmit(async (values) => {
    const recipient = readRecipient(values)
    const errors = checkRecipient(recipient)
    if (errors.length > 0) throw new ApiError(400, 'INVALID_INPUT', errors)
    try {
      await save('delivery', recipient)
      onClose()
    } catch (e) {
      // The page now shows the current details, so the owner does not overwrite them unseen.
      if (isOutdated(e)) onClose()
      throw e
    }
  })
  return (
    <form className="stack" noValidate onSubmit={onSubmit}>
      {error !== undefined && <Message kind="error">{errorMessage(error)}</Message>}
      <DeliveryFields
        values={{ ...order, phone: formatPhone(order.phone), deliveryNote: order.deliveryNote ?? '' }}
        error={error}
        phoneHint="Khách sẽ tra cứu đơn bằng số mới."
        // Without the field, saving would remove an address that is already there.
        withEmail={emailsOn || order.email !== undefined}
      />
      <div className="row">
        <button className="button small">Lưu thay đổi</button>
        <button type="button" className="button outline small" onClick={onClose}>
          Bỏ thay đổi
        </button>
      </div>
    </form>
  )
}

function NoteForm({ note, save }: { note: string; save: SaveOrder }) {
  const [text, setText] = useState(note)
  const [saved, setSaved] = useState(note)
  // Unsaved text stays when another part of the order changes, but gives way to a newer note.
  if (note !== saved) {
    setSaved(note)
    setText(note)
  }
  const { onSubmit, error, done } = useSubmit(() => save('note', { note: text }))
  const noteError = fieldMessage(error, 'note', { LENGTH: 'Ghi chú có tối đa 1.000 ký tự.' })

  return (
    <form className="box stack order-note" onSubmit={onSubmit}>
      <TextAreaField
        label="Ghi chú riêng"
        name="note"
        placeholder="Chỉ bạn xem được"
        value={text}
        onChange={(event) => setText(event.target.value)}
        error={noteError}
      />
      {error !== undefined && !noteError && !isOutdated(error) && <Message kind="error">{errorMessage(error)}</Message>}
      {done && text.trim() === note && <Message announce>Đã lưu ghi chú.</Message>}
      <button className="button outline small">Lưu ghi chú</button>
    </form>
  )
}

const eventNames: Record<components['schemas']['Event']['type'], string> = {
  PLACED: 'Khách đặt hàng',
  PAID: 'Đã thanh toán',
  UNPAID: 'Đổi lại thành chưa thanh toán',
  CONFIRMED: 'Đã xác nhận',
  SHIPPED: 'Đang giao',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
}

function History({ events }: { events: OwnerOrder['events'] }) {
  return (
    <section className="box stack order-history">
      <h2>Lịch sử</h2>
      <ol>
        {events.map((event) => (
          <li key={event.at + event.type}>
            <strong>{eventNames[event.type]}</strong>
            <div className="muted">{formatDateTime(event.at)}</div>
          </li>
        ))}
      </ol>
    </section>
  )
}
