import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { CopyButton } from '../../components/CopyButton.tsx'
import { Dialog } from '../../components/Dialog.tsx'
import { TextField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { readText } from '../../lib/checkout.ts'
import { formatDate, formatDateTime, formatPhone } from '../../lib/format.ts'
import { invalidField, useSubmit } from '../../lib/forms.ts'
import { fieldMessage } from '../../lib/messages.ts'

type Customer = components['schemas']['FoundCustomer']
type TemporaryPassword = components['schemas']['NewTemporaryPassword']

/**
 * The owner finds the account of a customer, creates a temporary password for it, or disables it. The password exists
 * only on this page, and is never saved.
 */
export function CustomerHelpPage() {
  const [customer, setCustomer] = useState<Customer>()
  const [password, setPassword] = useState<TemporaryPassword>()

  const { onSubmit, error } = useSubmit(async (values) => {
    setCustomer(undefined)
    setPassword(undefined)
    const entered = readText(values, 'customer')
    if (!entered) throw invalidField('customer', 'REQUIRED')
    try {
      const search = entered.includes('@') ? { email: entered } : { phone: entered }
      setCustomer(await api<Customer>('POST', '/admin/customers/search', search))
    } catch (e) {
      throw e instanceof ApiError && e.code === 'NOT_FOUND' ? invalidField('customer', 'NOT_FOUND') : e
    }
  })

  // The browser can keep a page as it was, and show it again after the Back button.
  useEffect(() => {
    const forget = () => setPassword(undefined)
    window.addEventListener('pagehide', forget)
    return () => window.removeEventListener('pagehide', forget)
  }, [])

  return (
    <div className="password-help stack">
      <p className="small">
        <Link to="/quan-ly/cai-dat">‹ Cài đặt</Link>
      </p>
      <h1>Tài khoản của khách</h1>
      <p>Nhập số điện thoại của khách, hoặc email nếu khách đăng nhập bằng Google.</p>
      <form className="find-customer" onSubmit={onSubmit}>
        <TextField
          label="Số điện thoại hoặc email của khách"
          name="customer"
          autoComplete="off"
          maxLength={320}
          placeholder="Ví dụ: 0900 000 123"
          error={fieldMessage(error, 'customer', {
            REQUIRED: 'Nhập số điện thoại hoặc email.',
            NOT_FOUND: 'Không tìm thấy tài khoản nào.',
          })}
        />
        <button className="button">Tìm</button>
      </form>
      <OtherProblem error={error} />
      {customer && !password && (
        <FoundCustomer customer={customer} onChanged={setCustomer} onCreated={setPassword} />
      )}
      {customer && password && <NewPassword customer={customer} password={password} />}
    </div>
  )
}

type FoundCustomerProps = {
  customer: Customer
  onChanged: (customer: Customer) => void
  onCreated: (password: TemporaryPassword) => void
}

function FoundCustomer({ customer, onChanged, onCreated }: FoundCustomerProps) {
  const box = useRef<HTMLElement>(null)
  // Screen readers continue with the account that was found.
  useEffect(() => box.current?.focus(), [])

  return (
    <section className="box stack" aria-label="Tài khoản tìm thấy" ref={box} tabIndex={-1}>
      <dl className="details">
        <dt>Khách</dt>
        <dd>
          <strong>{customer.name}</strong>
        </dd>
        <dt>Điện thoại</dt>
        <dd>
          <strong>{customer.phone ? formatPhone(customer.phone) : 'Không có'}</strong>
        </dd>
        {customer.googleEmail && (
          <>
            <dt>Google</dt>
            <dd>
              <strong>{customer.googleEmail}</strong>
            </dd>
          </>
        )}
        <dt>Tạo tài khoản</dt>
        <dd>{formatDate(customer.registeredAt)}</dd>
        <dt>Trạng thái</dt>
        <dd>
          <strong>{customer.disabled ? 'Đã khóa' : 'Đang hoạt động'}</strong>
        </dd>
      </dl>
      {customer.phone && !customer.disabled && (
        <CreatePassword customer={customer} phone={customer.phone} onCreated={onCreated} />
      )}
      {!customer.phone && <Message>Khách này đăng nhập bằng Google, nên không có mật khẩu để đặt lại.</Message>}
      <ChangeStatus customer={customer} onChanged={onChanged} />
    </section>
  )
}

type CreatePasswordProps = Omit<FoundCustomerProps, 'onChanged'> & { phone: string }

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
      <Message kind="warning">
        <strong>Gọi lại số {formatPhone(phone)} trước khi tạo mật khẩu tạm.</strong>
        <br />
        Chỉ cấp mật khẩu cho người nghe máy ở số này. Đừng gửi qua tin nhắn từ số khác.
      </Message>
      <button className="button" onClick={() => setAsking(true)}>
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
function ChangeStatus({ customer, onChanged }: Omit<FoundCustomerProps, 'onCreated'>) {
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
    <>
      {done && (
        <Message kind="success" announce>
          <strong>{disabled ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.'}</strong>
        </Message>
      )}
      <button className={`button outline ${disabled ? '' : 'danger'}`} onClick={() => setAsking(true)}>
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
    </>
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
