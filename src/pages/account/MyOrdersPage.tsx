import { Link } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { Message } from '../../components/Message.tsx'
import { Pages, usePage } from '../../components/Pages.tsx'
import { OrderStatusLabel, PaymentStatusLabel } from '../../components/Status.tsx'
import { formatDateTime, formatPrice } from '../../lib/format.ts'
import { useRestoredScroll } from '../../lib/scroll.ts'
import { useApi } from '../../lib/useApi.ts'

/** The orders that were placed while signed in. */
export function MyOrdersPage() {
  const { data, error, reload } = useApi<components['schemas']['CustomerOrderList']>(
    `/customer/orders?page=${usePage()}`,
  )
  useRestoredScroll(data !== undefined)

  if (error !== undefined) return <LoadingFailed onRetry={reload} />
  if (!data) return <Loading />
  if (data.total === 0) return <NoOrders />
  return (
    <>
      <p className="muted small">{data.total} đơn, mới nhất trước</p>
      <ul className="my-orders">
        {data.orders.map((order) => (
          <li key={order.code}>
            <div>
              <Link className="order-link" to={`/tai-khoan/don-hang/${order.code}`}>
                {order.code}
              </Link>
              <div className="muted small">{formatDateTime(order.placedAt)}</div>
              <div className="small">{describeBooks(order.items)}</div>
            </div>
            <strong className="right">{formatPrice(order.total)}</strong>
            <div className="states">
              <OrderStatusLabel value={order.status} />
              <PaymentStatusLabel value={order.paymentStatus} />
            </div>
          </li>
        ))}
      </ul>
      <Pages total={data.pages} />
      <p className="muted small orders-note">
        Chỉ có các đơn bạn đặt khi đã đăng nhập. Đơn khác:{' '}
        <Link to="/tra-cuu">tra cứu bằng mã đơn và số điện thoại</Link>.
      </p>
    </>
  )
}

/** "Nhà giả kim và 1 cuốn khác" */
function describeBooks(items: components['schemas']['OrderedBook'][]) {
  const others = items.reduce((sum, item) => sum + item.quantity, 0) - 1
  return items[0].title + (others > 0 ? ` và ${others} cuốn khác` : '')
}

function NoOrders() {
  return (
    <div className="stack">
      <h2>Bạn chưa có đơn nào</h2>
      <p>
        Các đơn bạn đặt khi đã đăng nhập sẽ hiện ở đây. Đơn đặt trước khi có tài khoản:{' '}
        <Link to="/tra-cuu">tra cứu bằng mã đơn và số điện thoại</Link>.
      </p>
      <Link className="button" to="/">
        Xem sách đang bán
      </Link>
    </div>
  )
}

function Loading() {
  return (
    <>
      <p className="muted">
        <output>Đang tải đơn hàng…</output>
      </p>
      <ul className="my-orders loading" aria-hidden="true">
        {[1, 2, 3].map((row) => (
          <li key={row}>
            <div>
              <i />
              <i />
              <i />
            </div>
            <i />
          </li>
        ))}
      </ul>
    </>
  )
}

/** Also shown when one order cannot be loaded. */
export function LoadingFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="stack">
      <Message kind="error">
        <strong>Chưa tải được đơn hàng.</strong>
        <br />
        Hãy kiểm tra kết nối mạng rồi thử lại.
      </Message>
      <button className="button outline" onClick={onRetry}>
        Thử lại
      </button>
    </div>
  )
}
