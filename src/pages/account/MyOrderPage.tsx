import { Link, useParams } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { OrderDetails } from '../../components/OrderDetails.tsx'
import { Page } from '../../components/Page.tsx'
import { ApiError } from '../../lib/api.ts'
import { formatPhone } from '../../lib/format.ts'
import { useRestoredScroll } from '../../lib/scroll.ts'
import { useApi } from '../../lib/useApi.ts'
import { OrdersFailed } from './MyOrdersPage.tsx'

/** One order of the signed-in customer, with all details. Nothing can be changed here. */
export function MyOrderPage() {
  const { code = '' } = useParams()
  const { data, error, reload } = useApi<components['schemas']['CustomerOrder']>(
    `/customer/orders/${encodeURIComponent(code)}`,
  )
  useRestoredScroll(data !== undefined)

  if (error instanceof ApiError && error.status === 404) return <OrderNotFound />
  if (error !== undefined) {
    return (
      <Page title="Đơn hàng" width="mid">
        <OrdersFailed error={error} onRetry={reload} />
      </Page>
    )
  }
  if (!data) return null
  const order = {
    ...data,
    phone: formatPhone(data.phone),
    address: `${data.street}, ${data.ward}, ${data.province}`,
  }
  return <OrderDetails order={order} above={<Link to="/tai-khoan/don-hang">‹ Đơn của tôi</Link>} />
}

/** The order does not exist, or belongs to someone else. The page does not say which. */
function OrderNotFound() {
  return (
    <Page title="Không tìm thấy đơn hàng" width="slim">
      <div className="stack">
        <p>Đơn này không có trong tài khoản của bạn, hoặc đường dẫn không đúng.</p>
        <Link className="button" to="/tai-khoan/don-hang">
          Xem đơn của tôi
        </Link>
        <p>
          <Link to="/tra-cuu">Tra cứu bằng mã đơn và số điện thoại</Link>
        </p>
      </div>
    </Page>
  )
}
