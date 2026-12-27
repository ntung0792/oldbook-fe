import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { CopyButton } from '../../components/CopyButton.tsx'
import { Dialog } from '../../components/Dialog.tsx'
import { TextField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { formatDate, formatDateTime, formatPhone } from '../../lib/format.ts'
import { invalidField, useSubmit } from '../../lib/forms.ts'
import { fieldMessage } from '../../lib/messages.ts'

type Customer = components['schemas']['FoundCustomer']
type TemporaryPassword = components['schemas']['NewTemporaryPassword']

/** The owner creates a temporary password for a customer. It exists only on this page, and is never saved. */
export function PasswordHelpPage() {
  const [customer, setCustomer] = useState<Customer>()
  const [password, setPassword] = useState<TemporaryPassword>()

  const { onSubmit, error } = useSubmit(async (values) => {
    setCustomer(undefined)
    setPassword(undefined)
    try {
      setCustomer(await api<Customer>('POST', '/admin/customers/search', { phone: values.get('phone') }))
    } catch (e) {
      throw e instanceof ApiError && e.code === 'NOT_FOUND' ? invalidField('phone', 'NOT_FOUND') : e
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
      <h1>Khách quên mật khẩu</h1>
      <p>Nhập số điện thoại của tài khoản khách cần giúp.</p>
      <form className="find-customer" onSubmit={onSubmit}>
        <TextField
          label="Số điện thoại của khách"
          name="phone"
          type="tel"
          autoComplete="off"
          maxLength={100}
          placeholder="Ví dụ: 0900 000 123"
          error={fieldMessage(error, 'phone', {
            REQUIRED: 'Nhập số điện thoại.',
            NOT_FOUND: 'Không có tài khoản nào dùng số này.',
          })}
        />
        <button className="button">Tìm</button>
      </form>
      <OtherProblem error={error} />
      {customer && !password && <FoundCustomer customer={customer} onCreated={setPassword} />}
      {customer && password && <NewPassword customer={customer} password={password} />}
    </div>
  )
}

type FoundCustomerProps = { customer: Customer; onCreated: (password: TemporaryPassword) => void }

function FoundCustomer({ customer, onCreated }: FoundCustomerProps) {
  const [asking, setAsking] = useState(false)
  const box = useRef<HTMLElement>(null)
  // Screen readers continue with the account that was found.
  useEffect(() => box.current?.focus(), [])
  const { onSubmit, error, pending } = useSubmit(async () => {
    onCreated(await api<TemporaryPassword>('POST', `/admin/customers/${customer.id}/temporary-password`))
  })
  const close = () => {
    // Otherwise nobody would see whether the old password still works.
    if (!pending) setAsking(false)
  }

  return (
    <section className="box stack" aria-label="Tài khoản tìm thấy" ref={box} tabIndex={-1}>
      <dl className="details">
        <dt>Khách</dt>
        <dd>
          <strong>{customer.name}</strong>
        </dd>
        <dt>Điện thoại</dt>
        <dd>
          <strong>{formatPhone(customer.phone)}</strong>
        </dd>
        <dt>Tạo tài khoản</dt>
        <dd>{formatDate(customer.registeredAt)}</dd>
      </dl>
      <Message kind="warning">
        <strong>Gọi lại số {formatPhone(customer.phone)} trước khi tiếp tục.</strong>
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
