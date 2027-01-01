import type { components } from '../../api/schema.d.ts'
import { formatDateTime } from '../../lib/format.ts'
import type { OwnerOrder } from './order.ts'

type OrderEmail = components['schemas']['OrderEmail']

const names: Record<OrderEmail['kind'], string> = {
  PLACED: 'Đã nhận đơn',
  CONFIRMED: 'Đã xác nhận đơn',
  SHIPPED: 'Đang giao',
  COMPLETED: 'Đã hoàn thành',
  CANCELLED: 'Đã hủy đơn',
  NEW_ORDER: 'Đơn mới',
}

/** What the customer heard by email about the order, newest first. */
export function SentEmails({ order }: { order: OwnerOrder }) {
  // The email about a new order goes to the owner.
  const emails = order.emails.filter((email) => email.kind !== 'NEW_ORDER')
  if (emails.length === 0) return null
  return (
    <section className="box stack order-emails">
      <h2>Email cho khách</h2>
      {order.email && <p className="muted small own-lines">{order.email}</p>}
      <ol>
        {emails.map((email, i) => (
          // The oldest email always has the same number, also when a new one appears above it.
          <li key={emails.length - i}>
            <strong>{names[email.kind]}</strong>
            <EmailState email={email} />
          </li>
        ))}
      </ol>
    </section>
  )
}

function EmailState({ email }: { email: OrderEmail }) {
  if (email.sentAt) return <div className="muted">Đã gửi {formatDateTime(email.sentAt)}</div>
  if (email.state === 'RETRYING') return <div className="problem">Chưa gửi được. Tiệm đang thử lại.</div>
  if (email.state === 'FAILED') return <div className="problem">Không gửi được. Hãy gọi cho khách.</div>
  return <div className="muted">Đang chờ gửi</div>
}
