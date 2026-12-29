import { useState, type SubmitEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { DateField, SelectField, TextField } from '../../components/Field.tsx'
import { Icon } from '../../components/Icon.tsx'
import { Message } from '../../components/Message.tsx'
import { Pages, usePage } from '../../components/Pages.tsx'
import { OrderStatusLabel, PaymentStatusLabel } from '../../components/Status.tsx'
import { showDay, readDay } from '../../lib/day.ts'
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
  const [lastChanged, setLastChanged] = useState<DayName>('den-ngay')
  const [dateError, setDateError] = useState<{ name: DayName; text: string }>()
  const filters = { q: search, status, paymentStatus, from, to }
  const { data, error, loadedAt, reload } = useApi<OrderList>('/admin/orders/search', { ...filters, page: usePage() })

  const [refreshes, setRefreshes] = useState(0)
  /** Shows all orders again, without filters. The menu counts the new orders again too, because the address is opened again. */
  function refresh() {
    setParams({}, { replace: true })
    setDateError(undefined)
    setRefreshes((n) => n + 1)
    reload()
  }

  function changeDay(name: DayName) {
    setLastChanged(name)
    setDateError(undefined)
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    const wrong = findDateError(String(values.get('tu-ngay')), String(values.get('den-ngay')), lastChanged)
    setDateError(wrong)
    if (wrong) {
      form.querySelector<HTMLInputElement>(`[name=${wrong.name}]`)!.focus()
      return
    }
    const next = new URLSearchParams()
    for (const name of ['trang-thai', 'thanh-toan', 'tu-ngay', 'den-ngay']) {
      const value = String(values.get(name)).trim()
      if (value) next.set(name, name.endsWith('ngay') ? readDay(value)! : value)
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
        {/* A new key also empties fields that were filled in but not searched yet. */}
        <form key={refreshes} className="order-filters" onSubmit={onSubmit}>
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
            <DateField
              key={`from ${from}`}
              label="Từ ngày"
              name="tu-ngay"
              defaultValue={from}
              onChange={() => changeDay('tu-ngay')}
              error={dateError?.name === 'tu-ngay' ? dateError.text : undefined}
            />
            <DateField
              key={`to ${to}`}
              label="Đến ngày"
              name="den-ngay"
              defaultValue={to}
              onChange={() => changeDay('den-ngay')}
              error={dateError?.name === 'den-ngay' ? dateError.text : undefined}
            />
            <div className="row">
              <button className="button">Tìm</button>
              {filtered && (
                <Link to="/quan-ly/don-hang" onClick={() => setDateError(undefined)}>
                  Bỏ lọc
                </Link>
              )}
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

type DayName = 'tu-ngay' | 'den-ngay'

/** Checks the text in both date fields. When the days do not fit, the message belongs to the day that was entered last. */
function findDateError(from: string, to: string, lastChanged: DayName): { name: DayName; text: string } | undefined {
  const first = readDay(from)
  const last = readDay(to)
  const unreadable = 'Nhập ngày theo dạng dd/mm/yyyy.'
  if (from.trim() && !first) return { name: 'tu-ngay', text: unreadable }
  if (to.trim() && !last) return { name: 'den-ngay', text: unreadable }
  // Days such as 2026-12-28 are in the right order as text.
  if (!first || !last || first <= last) return undefined
  return lastChanged === 'den-ngay'
    ? { name: 'den-ngay', text: `Ngày hợp lệ từ ${showDay(first)}` }
    : { name: 'tu-ngay', text: `Ngày hợp lệ đến ${showDay(last)}` }
}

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
