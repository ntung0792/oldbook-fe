import { useState, type SubmitEvent } from 'react'
import { Link, useLocation, useOutletContext, useSearchParams } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { SelectField, TextField } from '../../components/Field.tsx'
import { Icon } from '../../components/Icon.tsx'
import { Message } from '../../components/Message.tsx'
import { Pages, usePage } from '../../components/Pages.tsx'
import { OrderStatusLabel, PaymentStatusLabel } from '../../components/Status.tsx'
import { formatDateTime, formatPhone, formatPrice, formatTime } from '../../lib/format.ts'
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
  const from = day(params.get('tu-ngay'))
  const to = day(params.get('den-ngay'))
  const [wrongDates, setWrongDates] = useState(false)
  const filters = { q: search, status, paymentStatus, from, to }
  const { data, error, loadedAt, reload } = useApi<OrderList>('/admin/orders/search', { ...filters, page: usePage() })

  // Also updates the number of new orders in the menu.
  const { onOrderChanged } = useOutletContext<{ onOrderChanged: () => void }>()
  function refresh() {
    reload()
    onOrderChanged()
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    // Days such as 2026-12-28 are in the right order as text.
    const wrong = values.get('den-ngay') !== '' && values.get('tu-ngay')! > values.get('den-ngay')!
    setWrongDates(wrong)
    if (wrong) {
      form.querySelector<HTMLInputElement>('[name=den-ngay]')!.focus()
      return
    }
    const next = new URLSearchParams()
    for (const name of ['trang-thai', 'thanh-toan', 'tu-ngay', 'den-ngay']) {
      const value = String(values.get(name))
      if (value) next.set(name, value)
    }
    setParams(next, { state: { search: String(values.get('q')).trim() } })
  }

  const filtered = Object.values(filters).some(Boolean)
  return (
    <>
      <div className="row between">
        <h1>Đơn hàng</h1>
        <div className="row">
          {data && loadedAt && <output className="muted small">Cập nhật lúc {formatTime(loadedAt)}</output>}
          <button className="button outline small" onClick={refresh}>
            <Icon name="refresh" />
            Làm mới
          </button>
        </div>
      </div>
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
          <div className="dates">
            {/* The browser shows its own calendar. */}
            <TextField key={`from ${from}`} label="Từ ngày" name="tu-ngay" type="date" max={LAST_DAY} defaultValue={from} />
            <TextField
              key={`to ${to}`}
              label="Đến ngày"
              name="den-ngay"
              type="date"
              max={LAST_DAY}
              defaultValue={to}
              error={wrongDates ? '“Đến ngày” không được trước “Từ ngày”.' : undefined}
            />
            <div className="row">
              <button className="button">Tìm</button>
              {filtered && <Link to="/quan-ly/don-hang">Bỏ lọc</Link>}
            </div>
          </div>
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

/** Without a limit, browsers accept years with more than four digits. */
const LAST_DAY = '9999-12-31'

/** Ignores a value in the address that is not a day. */
const day = (value: string | null) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined)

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
