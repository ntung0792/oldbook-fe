import { useState } from 'react'
import type { components } from '../../api/schema.d.ts'
import { TextAreaField, TextField } from '../../components/Field.tsx'
import { LoadingFailed } from '../../components/LoadingFailed.tsx'
import { Message } from '../../components/Message.tsx'
import { SignOutEverywhere } from '../../components/SignOutEverywhere.tsx'
import { api } from '../../lib/api.ts'
import { formatNumber } from '../../lib/format.ts'
import { invalidField, readAmount, useSubmit } from '../../lib/forms.ts'
import { errorMessage, fieldMessage } from '../../lib/messages.ts'
import { useStoreState } from '../../lib/store.ts'
import { useApi } from '../../lib/useApi.ts'
import { QrCodeField } from './QrCodeField.tsx'

type Settings = components['schemas']['OwnerSettings']

export function SettingsPage({ onSignedOut }: { onSignedOut: () => void | Promise<void> }) {
  const { data, error, reload } = useApi<Settings>('/admin/settings')
  return (
    <>
      <h1>Cài đặt</h1>
      <div className="settings stack">
        {error !== undefined && <LoadingFailed error={error} onRetry={reload} />}
        {data && <StoreForm loaded={data} />}
        <PasswordForm />
        <SignOutEverywhere area="/admin" onSignedOut={onSignedOut} />
      </div>
    </>
  )
}

function StoreForm({ loaded }: { loaded: Settings }) {
  const { reload } = useStoreState()
  const [settings, setSettings] = useState(loaded)

  const { onSubmit, error, done } = useSubmit(async (values) => {
    const saved = await api<Settings>('PUT', '/admin/settings', {
      name: values.get('name'),
      address: values.get('address'),
      phone: values.get('phone'),
      email: values.get('email'),
      deliveryFee: readAmount(values, 'deliveryFee'),
      // 0 turns it off.
      freeDeliveryFrom: readAmount(values, 'freeDeliveryFrom') ?? 0,
      policies: values.get('policies'),
      bank: {
        bankName: values.get('bankName'),
        accountNumber: values.get('accountNumber'),
        accountHolder: values.get('accountHolder'),
        qrCode: values.get('qrCode'),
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
        <TextField
          label="Địa chỉ cửa hàng"
          name="address"
          optional
          maxLength={200}
          hint="Hiện ở cuối mỗi trang của khách, cùng với điện thoại và email."
          defaultValue={loaded.address}
          error={fieldMessage(error, 'address')}
        />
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
        <TextField
          label="Miễn phí giao hàng cho đơn từ (₫)"
          name="freeDeliveryFrom"
          inputMode="numeric"
          optional
          defaultValue={loaded.freeDeliveryFrom == null ? '' : formatNumber(loaded.freeDeliveryFrom)}
          hint="Tính theo tiền sách, chưa gồm phí giao hàng. Để trống nếu không miễn phí."
          error={fieldMessage(error, 'freeDeliveryFrom', {
            INVALID: 'Nhập số tiền, ví dụ 500.000.',
            RANGE: 'Số tiền tối đa là 100.000.000 ₫.',
          })}
        />
      </section>

      <section className="box stack">
        <h2>Chính sách</h2>
        <TextAreaField
          label="Chính sách của tiệm"
          name="policies"
          optional
          rows={11}
          hint="Ví dụ: đổi trả, thời gian và khu vực giao hàng, sách sai hoặc hỏng. Khách đọc nội dung này ở trang “Chính sách của tiệm”, và trợ lý AI trả lời theo nó. Để trống nếu tiệm chưa công bố."
          defaultValue={loaded.policies}
          error={fieldMessage(error, 'policies', { LENGTH: 'Chính sách quá dài. Nhập tối đa 6.000 ký tự.' })}
        />
      </section>

      <section className="box stack">
        <h2>Tài khoản nhận chuyển khoản</h2>
        <p className="muted">Khách chỉ thấy lựa chọn chuyển khoản khi cả ba mục đã được nhập.</p>
        <TextField
          label="Ngân hàng"
          name="bankName"
          defaultValue={loaded.bank.bankName}
          error={fieldMessage(error, 'bank.bankName')}
        />
        <div className="two-columns">
          <TextField
            label="Số tài khoản"
            name="accountNumber"
            defaultValue={loaded.bank.accountNumber}
            error={fieldMessage(error, 'bank.accountNumber', { INVALID: 'Số tài khoản chưa đúng.' })}
          />
          <TextField
            label="Chủ tài khoản"
            name="accountHolder"
            defaultValue={loaded.bank.accountHolder}
            error={fieldMessage(error, 'bank.accountHolder')}
          />
        </div>
        <QrCodeField saved={loaded.bank.qrCode} />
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
