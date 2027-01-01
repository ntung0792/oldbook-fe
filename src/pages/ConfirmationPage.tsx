import { Link, useParams } from 'react-router'
import type { components } from '../api/schema.d.ts'
import { CopyButton } from '../components/CopyButton.tsx'
import { LoadingFailed } from '../components/LoadingFailed.tsx'
import { OrderSummary } from '../components/OrderSummary.tsx'
import { Page } from '../components/Page.tsx'
import { TransferDetails } from '../components/TransferDetails.tsx'
import { ApiError } from '../lib/api.ts'
import { formatPrice } from '../lib/format.ts'
import { useRestoredScroll } from '../lib/scroll.ts'
import { useStore } from '../lib/store.ts'
import { useApi } from '../lib/useApi.ts'

type Confirmation = components['schemas']['Confirmation']

export function ConfirmationPage() {
  const { code = '' } = useParams()
  const store = useStore()
  const { data: order, error, reload } = useApi<Confirmation>(`/orders/${encodeURIComponent(code)}/confirmation`)
  useRestoredScroll(order !== undefined)

  if (error instanceof ApiError && error.status === 404) return <OtherBrowser />
  if (error !== undefined) {
    return (
      <Page title="Đơn hàng" width="mid">
        <LoadingFailed error={error} onRetry={reload} />
      </Page>
    )
  }
  if (!order) return null

  return (
    <Page title="Đã đặt hàng" below={`Cảm ơn bạn đã đặt sách tại ${store.name}.`} width="mid">
      <div className="stack confirmation">
        <section className="bookplate">
          <strong>Mã đơn hàng của bạn</strong>
          <div className="row">
            <p className="order-code">{order.code}</p>
            <CopyButton text={order.code}>Sao chép mã</CopyButton>
          </div>
        </section>
        <div className="two-columns">
          <HowToPay order={order} />
          <section className="box">
            <h2>Sách đã đặt</h2>
            <OrderSummary
              books={order.items}
              subtotal={order.subtotal}
              deliveryFee={order.deliveryFee}
              freeDeliveryFrom={order.freeDeliveryFrom}
            />
          </section>
        </div>
        <Link className="button outline phone-wide" to="/">
          Về trang chủ
        </Link>
      </div>
    </Page>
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
        {order.paymentStatus === 'PAID' ? (
          <p>
            <strong>Đã thanh toán.</strong>
          </p>
        ) : (
          // Cancelled before the money arrived.
          <p>Đơn này không còn chờ chuyển khoản. Hãy tra cứu đơn để xem tình trạng mới nhất.</p>
        )}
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

/** The order does not exist, or was placed in another browser. The page does not say which. */
function OtherBrowser() {
  return (
    <Page title="Không mở được trang này" width="slim">
      <div className="stack">
        <p>
          Trang xác nhận chỉ mở được trên trình duyệt đã đặt hàng. Bạn có thể tra cứu đơn bằng mã đơn hàng và số điện
          thoại.
        </p>
        <Link className="button" to="/tra-cuu">
          Tra cứu đơn hàng
        </Link>
      </div>
    </Page>
  )
}
