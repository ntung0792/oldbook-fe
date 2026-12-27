import { type SubmitEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { SelectField, TextField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { Pages, usePage } from '../../components/Pages.tsx'
import { OrderStatusLabel, PaymentStatusLabel } from '../../components/Status.tsx'
import { formatDateTime, formatPhone, formatPrice } from '../../lib/format.ts'
import { orderStatuses, paymentStatuses } from '../../lib/labels.ts'
import { errorMessage } from '../../lib/messages.ts'
import { useApi } from '../../lib/useApi.ts'

type OrderList = components['schemas']['OwnerOrderList']
type Order = components['schemas']['OwnerOrderRow']

/**
 * The filters are in the page address. The search text can be a phone number, so it is only kept in the browser
 * history, where the Back button still finds it.
 */
export function OrdersPage() {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const search: string = state?.search ?? ''
  const status = known(orderStatuses, params.get('trang-thai'))
  const paymentStatus = known(paymentStatuses, params.get('thanh-toan'))
  const { data, error } = useApi<OrderList>('/admin/orders/search', { q: search, status, paymentStatus, page: usePage() })

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const next = new URLSearchParams()
    for (const name of ['trang-thai', 'thanh-toan']) {
      const value = String(values.get(name))
      if (value) next.set(name, value)
    }
    setParams(next, { state: { search: String(values.get('q')).trim() } })
  }

  const filtered = search !== '' || status !== undefined || paymentStatus !== undefined
  return (
    <>
      <h1>Đơn hàng</h1>
      <search>
        <form className="order-filters" onSubmit={onSubmit}>
          <TextField
            // A new key shows the right text after the Back button.
            key={search}
            label="Tìm đơn"
            name="q"
            type="search"
            enterKeyHint="search"
            maxLength={100}
            autoComplete="off"
            placeholder="Mã đơn hoặc số điện thoại"
            defaultValue={search}
          />
          <FilterField label="Trạng thái đơn" name="trang-thai" value={status} options={orderStatuses} />
          <FilterField label="Thanh toán" name="thanh-toan" value={paymentStatus} options={paymentStatuses} />
        </form>
      </search>
      {error !== undefined && <Message kind="error">{errorMessage(error)}</Message>}
      {data?.total === 0 &&
        (filtered ? (
          <p>
            Không tìm thấy đơn phù hợp. <Link to="/quan-ly/don-hang">Xem tất cả đơn</Link>
          </p>
        ) : (
          <p>Chưa có đơn hàng nào.</p>
        ))}
      {data && data.total > 0 && <p className="muted small">{data.total} đơn, mới nhất trước</p>}
      {data && data.orders.length > 0 && <OrderTable orders={data.orders} />}
      {data && <Pages total={data.pages} />}
    </>
  )
}

/** Ignores a value in the address that is not one of the choices. */
function known<T extends string>(options: Record<T, string>, value: string | null): T | undefined {
  return value !== null && Object.hasOwn(options, value) ? (value as T) : undefined
}

type FilterFieldProps = { label: string; name: string; value?: string; options: Record<string, string> }

/** Filters the list as soon as another choice is made. */
function FilterField({ label, name, value, options }: FilterFieldProps) {
  return (
    <SelectField label={label} name={name} value={value ?? ''} onChange={(event) => submitWith(event.currentTarget)}>
      <option value="">Tất cả</option>
      {Object.entries(options).map(([option, text]) => (
        <option key={option} value={option}>
          {text}
        </option>
      ))}
    </SelectField>
  )
}

const submitWith = (select: HTMLSelectElement) => select.form?.requestSubmit()

function OrderTable({ orders }: { orders: Order[] }) {
  return (
    <table className="table orders">
      <thead>
        <tr>
          <th>Đơn hàng</th>
          <th>Khách</th>
          <th>Thanh toán</th>
          <th className="right">Tổng cộng</th>
          <th>Trạng thái</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => (
          <tr key={order.code} className={order.transferOverdue ? 'highlight' : ''}>
            <td>
              <Link className="order-link" to={`/quan-ly/don-hang/${order.code}`}>
                {order.code}
              </Link>
              <div className="muted small">{formatDateTime(order.placedAt)}</div>
              {order.transferOverdue && (
                <div className="small">
                  <strong>Chờ chuyển khoản quá 48 giờ</strong>
                </div>
              )}
            </td>
            <td className="customer">
              {order.recipientName}
              <div className="muted small">{formatPhone(order.phone)}</div>
            </td>
            <td>
              <div className="small">{order.paymentMethod === 'BANK_TRANSFER' ? 'Chuyển khoản' : 'Tiền mặt'}</div>
              <PaymentStatusLabel value={order.paymentStatus} />
            </td>
            <td className="right">
              <strong>{formatPrice(order.total)}</strong>
            </td>
            <td>
              <OrderStatusLabel value={order.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
