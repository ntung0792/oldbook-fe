import { type SubmitEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { TextField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { Pages, usePage } from '../../components/Pages.tsx'
import { AccountStatusLabel } from '../../components/Status.tsx'
import { formatDate, formatPhone } from '../../lib/format.ts'
import { errorMessage } from '../../lib/messages.ts'
import { useApi } from '../../lib/useApi.ts'

/** How to reach the customer. A Google account has a phone number only when the customer saved one. */
function contactOf({ phone, contactPhone, email, googleEmail }: components['schemas']['CustomerRow']) {
  const number = phone ?? contactPhone
  return number ? formatPhone(number) : (email ?? googleEmail)
}

/**
 * All customer accounts. The search text is personal, so it is only kept in the browser history and never in the page
 * address.
 */
export function CustomersPage() {
  const [, setParams] = useSearchParams()
  const { state } = useLocation()
  const search: string = state?.search ?? ''
  const { data, error } = useApi<components['schemas']['CustomerList']>('/admin/customers/list', {
    q: search,
    page: usePage(),
  })

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    setParams({}, { state: { search: String(values.get('q')).trim() } })
  }

  return (
    <>
      <h1>Khách hàng</h1>
      <search>
        <form className="find-customer" onSubmit={onSubmit}>
          <TextField
            // A new key shows the right text after the Back button.
            key={search}
            label="Tìm khách"
            name="q"
            type="search"
            enterKeyHint="search"
            maxLength={100}
            autoComplete="off"
            placeholder="Tên, nick name, số điện thoại hoặc email"
            defaultValue={search}
          />
        </form>
      </search>
      {error !== undefined && <Message kind="error">{errorMessage(error)}</Message>}
      {data?.total === 0 && <p>{search ? 'Không tìm thấy tài khoản nào.' : 'Chưa có tài khoản nào.'}</p>}
      {data && data.total > 0 && <p className="muted small">{data.total} tài khoản, mới nhất trước</p>}
      {data && data.customers.length > 0 && (
        <ul className="my-orders">
          {data.customers.map((customer) => (
            <li key={customer.id}>
              <div>
                <Link className="order-link" to={`/quan-ly/khach-hang/${customer.id}`}>
                  {customer.name}
                </Link>
                <div className="muted small own-lines">
                  {contactOf(customer)}
                </div>
                {customer.nickname && <div className="muted small own-lines">{customer.nickname}</div>}
                {customer.googleLinked && <div className="muted small">Google</div>}
              </div>
              <div className="small">
                {customer.orders > 0 ? `${customer.orders} đơn` : 'Chưa có đơn'}
                <div className="muted">Tạo {formatDate(customer.registeredAt)}</div>
              </div>
              <div className="states">
                <AccountStatusLabel disabled={customer.disabled} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && <Pages total={data.pages} />}
      <p className="muted small orders-note">Khách đặt hàng không có tài khoản chỉ hiện trong Đơn hàng.</p>
    </>
  )
}
