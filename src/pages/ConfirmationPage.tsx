import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import type { components } from '../api/schema.d.ts'
import { Message } from '../components/Message.tsx'
import { OrderSummary } from '../components/OrderSummary.tsx'
import { TransferDetails } from '../components/TransferDetails.tsx'
import { ApiError } from '../lib/api.ts'
import { useCustomer } from '../lib/customer.ts'
import { formatPrice } from '../lib/format.ts'
import { errorMessage } from '../lib/messages.ts'
import { useRestoredScroll } from '../lib/scroll.ts'
import { useStore } from '../lib/store.ts'
import { useApi } from '../lib/useApi.ts'

type Confirmation = components['schemas']['Confirmation']

export function ConfirmationPage() {
  const { code = '' } = useParams()
  const { mode } = useStore()
  const { signedIn } = useCustomer()
  // Known only right after ordering, because this page itself works without an account.
  const inAccount = useLocation().state?.forAccount === true && signedIn
  const { data: order, error } = useApi<Confirmation>(`/orders/${encodeURIComponent(code)}/confirmation`)
  useRestoredScroll(order !== undefined)

  if (error instanceof ApiError && error.status === 404) return <OtherBrowser />
  if (error !== undefined) return <Message kind="error">{errorMessage(error)}</Message>
  if (!order) return null

  return (
    <div className="medium stack confirmation">
      <div>
        <h1>Đã đặt hàng</h1>
        {mode === 'DEMO' && <p>Đơn thử của trang demo: sẽ không có sách nào được bán hay giao.</p>}
      </div>
      <section className="panel order-code-panel">
        <strong>Mã đơn hàng của bạn</strong>
        <div className="row between">
          <p className="order-code">{order.code}</p>
          <CopyButton text={order.code} />
        </div>
        <p>Hãy lưu mã này. Bạn cần mã và số điện thoại để tra cứu đơn.</p>
        {inAccount && (
          <p>
            Đơn này cũng có trong <Link to="/tai-khoan/don-hang">Đơn của tôi</Link>.
          </p>
        )}
      </section>
      <div className="two-columns">
        <HowToPay order={order} />
        <section className="box">
          <h2>Sách đã đặt</h2>
          <OrderSummary books={order.items} subtotal={order.subtotal} deliveryFee={order.deliveryFee} />
        </section>
      </div>
      <Link className="button outline phone-wide" to="/">
        Tiếp tục xem sách
      </Link>
    </div>
  )
}

function HowToPay({ order }: { order: Confirmation }) {
  if (order.bank) {
    return (
      <TransferDetails
        title="Chuyển khoản để tiệm xác nhận"
        bank={order.bank}
        total={order.total}
        code={order.code}
      />
    )
  }
  if (order.paymentMethod === 'BANK_TRANSFER') {
    return (
      <section className="box">
        <h2>Chuyển khoản ngân hàng</h2>
        <p>Đơn này không còn chờ chuyển khoản. Hãy tra cứu đơn để xem tình trạng mới nhất.</p>
      </section>
    )
  }
  return (
    <section className="box">
      <h2>Trả tiền khi nhận hàng</h2>
      <p>
        Số tiền cần trả: <strong>{formatPrice(order.total)}</strong>
      </p>
      <p>Tiệm sẽ xem đơn và liên hệ nếu cần trước khi giao.</p>
    </section>
  )
}

function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState('Sao chép mã')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setLabel('Đã sao chép')
    } catch {
      setLabel('Không sao chép được')
    }
  }
  return (
    <button className="button outline small" onClick={copy}>
      <span aria-live="polite">{label}</span>
    </button>
  )
}

/** The order does not exist, or was placed in another browser. The page does not say which. */
function OtherBrowser() {
  return (
    <div className="narrow stack">
      <h1>Không mở được trang này</h1>
      <p>
        Trang xác nhận chỉ mở được trên trình duyệt đã đặt hàng. Bạn có thể tra cứu đơn bằng mã đơn hàng và số điện
        thoại.
      </p>
      <Link className="button" to="/tra-cuu">
        Tra cứu đơn hàng
      </Link>
    </div>
  )
}
