import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { CopyButton } from '../../components/CopyButton.tsx'
import { Dialog } from '../../components/Dialog.tsx'
import { LoadingFailed } from '../../components/LoadingFailed.tsx'
import { Message } from '../../components/Message.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { Pages, usePage } from '../../components/Pages.tsx'
import { AccountStatusLabel, OrderStatusLabel, PaymentStatusLabel } from '../../components/Status.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { formatDate, formatDateTime, formatPhone, formatPrice } from '../../lib/format.ts'
import { useSubmit } from '../../lib/forms.ts'
import { errorMessage } from '../../lib/messages.ts'
import { useApi } from '../../lib/useApi.ts'

type Customer = components['schemas']['CustomerDetails']
type TemporaryPassword = components['schemas']['NewTemporaryPassword']

/** One customer account: the details, the orders, and what the owner can do. */
export function CustomerPage() {
  const { id = '' } = useParams()
  const { data, error, reload } = useApi<Customer>(`/admin/customers/${encodeURIComponent(id)}`)
  if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
    return (
      <>
        <BackLink />
        <p>Không tìm thấy khách hàng này.</p>
      </>
    )
  }
  if (error !== undefined) return <LoadingFailed error={error} onRetry={reload} />
  // A new key starts again when another customer opens.
  return data ? <CustomerView key={id} loaded={data} /> : null
}

function BackLink() {
  return (
    <p className="small back">
      <Link to="/quan-ly/khach-hang">‹ Tất cả khách hàng</Link>
    </p>
  )
}

function CustomerView({ loaded }: { loaded: Customer }) {
  const [customer, setCustomer] = useState(loaded)
  const { address } = customer
  const phone = customer.phone ?? customer.contactPhone
  return (
    <>
      <BackLink />
      <div className="row between">
        <h1>{customer.name}</h1>
        <AccountStatusLabel disabled={customer.disabled} />
      </div>
      <div className="customer-page">
        <div className="stack">
          <section className="box">
            <h2>Thông tin</h2>
            <dl className="details">
              <dt>Điện thoại</dt>
              <dd>{phone ? formatPhone(phone) : 'Không có'}</dd>
              <dt>Email</dt>
              <dd>
                {customer.email ?? 'Chưa lưu'}
                {customer.email && !customer.emailVerified && ' (chưa xác nhận)'}
              </dd>
              <dt>Nick name</dt>
              <dd>{customer.nickname ?? 'Chưa đặt'}</dd>
              <dt>Google</dt>
              <dd>{customer.googleLinked ? (customer.googleEmail ?? 'Đã liên kết') : 'Chưa liên kết'}</dd>
              <dt>Địa chỉ</dt>
              <dd>{address ? `${address.street}, ${address.ward}, ${address.province}` : 'Chưa lưu'}</dd>
              <dt>Tạo tài khoản</dt>
              <dd>{formatDate(customer.registeredAt)}</dd>
            </dl>
          </section>
          <Orders customerId={customer.id} />
        </div>
        <div className="stack">
          <ForgottenPassword customer={customer} />
          <ChangeStatus customer={customer} onChanged={setCustomer} />
        </div>
      </div>
    </>
  )
}

function Orders({ customerId }: { customerId: number }) {
  const { data, error } = useApi<components['schemas']['OwnerOrderList']>('/admin/orders/search', {
    customerId,
    page: usePage(),
  })
  return (
    <section className="box">
      <h2>Đơn hàng{data && ` (${data.total})`}</h2>
      {error !== undefined && <Message kind="error">{errorMessage(error)}</Message>}
      {data?.total === 0 && <p>Khách chưa đặt đơn nào bằng tài khoản này.</p>}
      {data && data.orders.length > 0 && (
        <ul className="my-orders">
          {data.orders.map((order) => (
            <li key={order.code}>
              <div>
                <Link className="order-link" to={`/quan-ly/don-hang/${order.code}`}>
                  {order.code}
                </Link>
                <div className="muted small">{formatDateTime(order.placedAt)}</div>
              </div>
              <strong className="right">{formatPrice(order.total)}</strong>
              <div className="states">
                <OrderStatusLabel value={order.status} />
                <PaymentStatusLabel value={order.paymentStatus} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && <Pages total={data.pages} />}
    </section>
  )
}

/** The temporary password exists only on this page, and is never saved. */
function ForgottenPassword({ customer }: { customer: Customer }) {
  const [password, setPassword] = useState<TemporaryPassword>()

  // The browser can keep a page as it was, and show it again after the Back button.
  useEffect(() => {
    const forget = () => setPassword(undefined)
    window.addEventListener('pagehide', forget)
    return () => window.removeEventListener('pagehide', forget)
  }, [])

  // A password would not open a disabled account.
  if (customer.disabled) return null
  if (password) return <NewPassword customer={customer} password={password} />
  return (
    <section className="panel stack">
      <h2>Khách quên mật khẩu</h2>
      {customer.phone ? (
        <CreatePassword customer={customer} phone={customer.phone} onCreated={setPassword} />
      ) : (
        <p>Khách này đăng nhập bằng Google, nên không có mật khẩu để đặt lại.</p>
      )}
    </section>
  )
}

type CreatePasswordProps = { customer: Customer; phone: string; onCreated: (password: TemporaryPassword) => void }

function CreatePassword({ customer, phone, onCreated }: CreatePasswordProps) {
  const [asking, setAsking] = useState(false)
  const { onSubmit, error, pending } = useSubmit(async () => {
    onCreated(await api<TemporaryPassword>('POST', `/admin/customers/${customer.id}/temporary-password`))
  })
  const close = () => {
    // Otherwise nobody would see whether the old password still works.
    if (!pending) setAsking(false)
  }

  return (
    <>
      <p>
        <strong>Gọi lại số {formatPhone(phone)} trước khi cấp mật khẩu tạm.</strong> Chỉ cấp cho người nghe máy ở số này.
        Đừng gửi qua tin nhắn từ số khác.
      </p>
      <button className="button outline wide" onClick={() => setAsking(true)}>
        Tạo mật khẩu tạm
      </button>
      {asking && (
        <Dialog title="Tạo mật khẩu tạm?" onClose={close}>
          <form className="stack" onSubmit={onSubmit}>
            <p>
              Mật khẩu hiện tại của {customer.name} sẽ ngừng hoạt động ngay, và khách bị đăng xuất khỏi mọi thiết bị.
            </p>
            <OtherProblem error={error} />
            <div className="row">
              <button className="button" aria-disabled={pending}>
                Tạo mật khẩu tạm
              </button>
              <button type="button" className="button outline" onClick={close}>
                Quay lại
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  )
}

/** Disables the account, or enables it again. */
function ChangeStatus({ customer, onChanged }: { customer: Customer; onChanged: (customer: Customer) => void }) {
  const [asking, setAsking] = useState(false)
  const { disabled } = customer
  const action = disabled ? 'Mở khóa tài khoản' : 'Khóa tài khoản'
  const { onSubmit, error, pending, done } = useSubmit(async () => {
    await api('PUT', `/admin/customers/${customer.id}/status`, { disabled: !disabled })
    setAsking(false)
    onChanged({ ...customer, disabled: !disabled })
  })
  const close = () => {
    // Otherwise nobody would see whether the account is open.
    if (!pending) setAsking(false)
  }

  return (
    <section className="box stack">
      <h2>{disabled ? 'Tài khoản đang bị khóa' : 'Khóa tài khoản'}</h2>
      {done && (
        <Message kind="success" announce>
          <strong>{disabled ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.'}</strong>
        </Message>
      )}
      <p className="small">
        {disabled ? 'Khách đang không thể' : 'Khách sẽ không thể'} đăng nhập hoặc đặt hàng bằng tài khoản này. Các đơn đã
        đặt vẫn tiếp tục.
      </p>
      <button className={`button outline wide ${disabled ? '' : 'danger'}`} onClick={() => setAsking(true)}>
        {action}
      </button>
      {asking && (
        <Dialog title={`${action}?`} onClose={close}>
          <form className="stack" onSubmit={onSubmit}>
            <p>
              {disabled
                ? `${customer.name} có thể đăng nhập lại như trước.`
                : `${customer.name} bị đăng xuất ngay khỏi mọi thiết bị và không thể đăng nhập nữa.`}
            </p>
            {!disabled && <p>Các đơn đã đặt vẫn giữ nguyên. Khách vẫn có thể đặt hàng không cần tài khoản.</p>}
            <OtherProblem error={error} />
            <div className="row">
              <button className={`button ${disabled ? '' : 'danger'}`} aria-disabled={pending}>
                {action}
              </button>
              <button type="button" className="button outline" onClick={close}>
                Quay lại
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  )
}

function NewPassword({ customer, password }: { customer: Customer; password: TemporaryPassword }) {
  const heading = useRef<HTMLHeadingElement>(null)
  // The button that opened the dialog is gone. Screen readers continue with the password.
  useEffect(() => heading.current?.focus(), [])

  return (
    <section className="box important stack">
      <h2 ref={heading} tabIndex={-1}>
        Mật khẩu tạm của {customer.name}
      </h2>
      <div className="row between">
        <p className="order-code">{password.password}</p>
        <CopyButton text={password.password}>Sao chép</CopyButton>
      </div>
      <p>
        Đọc cho khách qua điện thoại. Dùng được đến <strong>{formatDateTime(password.validUntil)}</strong>.
      </p>
      <Message kind="warning">
        <strong>Mật khẩu này chỉ hiện một lần.</strong>
        <br />
        Khi đăng nhập, khách phải đặt mật khẩu mới.
      </Message>
    </section>
  )
}
