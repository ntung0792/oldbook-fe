import { useState } from 'react'
import { Link } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { TextField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { SignOutEverywhere } from '../../components/SignOutEverywhere.tsx'
import { api } from '../../lib/api.ts'
import { formatNumber } from '../../lib/format.ts'
import { invalidField, readAmount, useSubmit } from '../../lib/forms.ts'
import { errorMessage, fieldMessage } from '../../lib/messages.ts'
import { useStoreState } from '../../lib/store.ts'
import { useApi } from '../../lib/useApi.ts'

type Settings = components['schemas']['OwnerSettings']

export function SettingsPage({ onSignedOut }: { onSignedOut: () => void }) {
  const { data, error } = useApi<Settings>('/admin/settings')
  return (
    <>
      <h1>Cài đặt</h1>
      <div className="settings stack">
        {error !== undefined && <Message kind="error">{errorMessage(error)}</Message>}
        {data && <StoreForm loaded={data} />}
        <section className="box stack">
          <h2>Tài khoản của khách</h2>
          <p>Tạo mật khẩu tạm khi khách quên mật khẩu, hoặc khóa tài khoản.</p>
          <Link className="button outline" to="khach-quen-mat-khau" aria-label="Mở: Tài khoản của khách">
            Mở
          </Link>
        </section>
        <PasswordForm />
        <SignOutEverywhere area="/admin" onSignedOut={onSignedOut} />
      </div>
    </>
  )
}

function StoreForm({ loaded }: { loaded: Settings }) {
  const { reload } = useStoreState()
  const [settings, setSettings] = useState(loaded)
  const demo = settings.mode === 'DEMO'

  const { onSubmit, error, done } = useSubmit(async (values) => {
    const saved = await api<Settings>('PUT', '/admin/settings', {
      name: values.get('name'),
      phone: values.get('phone'),
      email: values.get('email'),
      deliveryFee: readAmount(values, 'deliveryFee'),
      bank: demo
        ? undefined
        : {
            bankName: values.get('bankName'),
            accountNumber: values.get('accountNumber'),
            accountHolder: values.get('accountHolder'),
          },
    })
    setSettings(saved)
    // The new name and contact details also appear on the other pages.
    reload()
  })

  return (
    <form className="stack" onSubmit={onSubmit}>
      <section className="box stack">
        <h2>Cửa hàng</h2>
        <TextField label="Tên cửa hàng" name="name" defaultValue={loaded.name} error={fieldMessage(error, 'name')} />
        <div className="two-columns">
          <TextField
            label="Điện thoại liên hệ"
            name="phone"
            type="tel"
            defaultValue={loaded.phone}
            error={fieldMessage(error, 'phone', { INVALID: 'Số điện thoại chưa đúng.' })}
          />
          <TextField
            label="Email liên hệ"
            name="email"
            inputMode="email"
            optional
            defaultValue={loaded.email}
            error={fieldMessage(error, 'email', { INVALID: 'Email chưa đúng.' })}
          />
        </div>
      </section>

      <section className="box stack">
        <h2>Giao hàng</h2>
        <TextField
          label="Phí giao hàng mỗi đơn (₫)"
          name="deliveryFee"
          inputMode="numeric"
          defaultValue={loaded.deliveryFee == null ? '' : formatNumber(loaded.deliveryFee)}
          hint={
            settings.deliveryFee == null
              ? 'Khách chưa thể đặt hàng cho đến khi bạn nhập phí. Nhập 0 nếu miễn phí.'
              : 'Chỉ áp dụng cho đơn đặt sau khi lưu.'
          }
          error={fieldMessage(error, 'deliveryFee', {
            INVALID: 'Nhập số tiền, ví dụ 30.000.',
            RANGE: 'Phí giao hàng tối đa là 10.000.000 ₫.',
          })}
        />
      </section>

      <section className="box stack">
        <h2>Tài khoản nhận chuyển khoản</h2>
        {demo ? (
          <Message kind="warning">Trang demo luôn dùng tài khoản giả. Không thể sửa phần này.</Message>
        ) : (
          <p className="muted">Khách chỉ thấy lựa chọn chuyển khoản khi cả ba mục đã được nhập.</p>
        )}
        <TextField
          label="Ngân hàng"
          name="bankName"
          disabled={demo}
          defaultValue={loaded.bank.bankName}
          error={fieldMessage(error, 'bank.bankName')}
        />
        <div className="two-columns">
          <TextField
            label="Số tài khoản"
            name="accountNumber"
            disabled={demo}
            defaultValue={loaded.bank.accountNumber}
            error={fieldMessage(error, 'bank.accountNumber', { INVALID: 'Số tài khoản chưa đúng.' })}
          />
          <TextField
            label="Chủ tài khoản"
            name="accountHolder"
            disabled={demo}
            defaultValue={loaded.bank.accountHolder}
            error={fieldMessage(error, 'bank.accountHolder')}
          />
        </div>
      </section>

      {error !== undefined && <Message kind="error">{errorMessage(error)}</Message>}
      {done && <Message announce>Đã lưu cài đặt.</Message>}
      <button className="button">Lưu cài đặt</button>
    </form>
  )
}

function PasswordForm() {
  const { onSubmit, error, done } = useSubmit(async (values, form) => {
    if (values.get('newPassword') !== values.get('repeated')) throw invalidField('repeated', 'DIFFERENT')
    await api('PUT', '/admin/password', {
      currentPassword: values.get('currentPassword'),
      newPassword: values.get('newPassword'),
    })
    form.reset()
  })

  return (
    <form className="box stack" onSubmit={onSubmit}>
      <h2>Đổi mật khẩu của bạn</h2>
      <TextField
        label="Mật khẩu hiện tại"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        error={fieldMessage(error, 'currentPassword', { INCORRECT: 'Mật khẩu hiện tại không đúng.' })}
      />
      <div className="two-columns">
        <TextField
          label="Mật khẩu mới"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          error={fieldMessage(error, 'newPassword', { LENGTH: 'Cần ít nhất 12 ký tự và không quá dài.' })}
        />
        <TextField
          label="Nhập lại mật khẩu mới"
          name="repeated"
          type="password"
          autoComplete="new-password"
          error={fieldMessage(error, 'repeated', { DIFFERENT: 'Hai mật khẩu mới chưa giống nhau.' })}
        />
      </div>
      {error !== undefined && <Message kind="error">{errorMessage(error)}</Message>}
      {done && <Message announce>Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.</Message>}
      <button className="button outline">Đổi mật khẩu</button>
    </form>
  )
}
