import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { SelectField, TextField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { NewPasswordFields } from '../../components/NewPasswordFields.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { checkSignInNames, SignInNameFields } from '../../components/SignInNameFields.tsx'
import { SignOutEverywhere } from '../../components/SignOutEverywhere.tsx'
import { api, ApiError, type FieldError } from '../../lib/api.ts'
import { isPhone, normalizePhone, provinces, readText, useDelivery } from '../../lib/checkout.ts'
import { useCustomer } from '../../lib/customer.ts'
import { formatPhone } from '../../lib/format.ts'
import { useSubmit } from '../../lib/forms.ts'
import { errorMessage, fieldMessage } from '../../lib/messages.ts'
import { checkNewPassword } from '../../lib/password.ts'
import { useStore } from '../../lib/store.ts'
import { useApi } from '../../lib/useApi.ts'
import { CreatePassword } from './CreatePassword.tsx'
import { CurrentPassword } from './CurrentPassword.tsx'
import { DeleteAccount } from './DeleteAccount.tsx'
import { EmailStatus } from './EmailStatus.tsx'
import { GoogleLink } from './GoogleLink.tsx'

type Account = components['schemas']['Account']

/** The tab "Thông tin tài khoản". Each part is saved on its own. */
export function AccountPage() {
  const { data, error, reload } = useApi<Account>('/customer/account')
  const { setSignedIn } = useCustomer()
  const { setDelivery } = useDelivery()
  const navigate = useNavigate()
  const state = useLocation().state as { registered?: boolean } | null
  const [notice, setNotice] = useState(state?.registered ? 'registered' : undefined)

  if (error !== undefined) {
    return (
      <div className="stack">
        <Message kind="error">
          <strong>{errorMessage(error)}</strong>
        </Message>
        <button className="button outline" onClick={reload}>
          Thử lại
        </button>
      </div>
    )
  }
  if (!data) return <p className="muted">Đang tải thông tin…</p>

  return (
    <div className="account-details stack">
      {notice === 'saved' && (
        <Message kind="success" announce>
          <strong>Đã lưu thông tin.</strong>
        </Message>
      )}
      {notice === 'password' && (
        <Message kind="success" announce>
          <strong>Đã tạo mật khẩu.</strong> Từ nay bạn đăng nhập được bằng Google hoặc bằng mật khẩu.
        </Message>
      )}
      {notice === 'registered' && !data.address && (
        <Message kind="success" announce>
          <strong>Đã tạo tài khoản.</strong> Thêm địa chỉ để lần sau đặt hàng nhanh hơn.
        </Message>
      )}
      <EmailStatus account={data} onSent={reload} />
      <DetailsForm
        account={data}
        onStart={() => setNotice(undefined)}
        onSaved={() => {
          setNotice('saved')
          // The message is at the top of the page.
          window.scrollTo(0, 0)
        }}
      />
      {/* An account that was created with Google has no phone number to sign in with, and no password. */}
      {data.phone ? (
        <>
          <PhoneForm phone={data.phone} />
          <NamesForm account={data} onSaved={reload} />
          <PasswordForm />
        </>
      ) : (
        <CreatePassword
          account={data}
          onCreated={() => {
            setNotice('password')
            reload()
            window.scrollTo(0, 0)
          }}
        />
      )}
      <GoogleLink account={data} onChanged={reload} />
      <SignOutEverywhere
        area="/customer"
        onSignedOut={async () => {
          // The next person at this device must not see the address at checkout.
          setDelivery(undefined)
          await navigate('/')
          setSignedIn(false)
        }}
      />
      <DeleteAccount account={data} />
    </div>
  )
}

type DetailsFormProps = { account: Account; onStart: () => void; onSaved: () => void }

function DetailsForm({ account, onStart, onSaved }: DetailsFormProps) {
  const { onSubmit, error, pending } = useSubmit(async (values) => {
    onStart()
    const name = readText(values, 'name')
    const address = {
      province: readText(values, 'province'),
      ward: readText(values, 'ward'),
      street: readText(values, 'street'),
    }
    const contactPhone = normalizePhone(readText(values, 'contactPhone'))
    const errors = checkDetails(name, address)
    if (contactPhone && !isPhone(contactPhone)) errors.push({ field: 'contactPhone', code: 'INVALID' })
    if (errors.length > 0) throw new ApiError(400, 'INVALID_INPUT', errors)
    await api('PUT', '/customer/account', {
      name,
      address: address.province ? address : undefined,
      contactPhone: contactPhone || undefined,
    })
    onSaved()
  })

  return (
    <form className="box stack" onSubmit={onSubmit}>
      <h2>Thông tin nhận hàng</h2>
      <p className="muted small">Được điền sẵn khi bạn đặt hàng. Bạn vẫn có thể sửa cho từng đơn.</p>
      <TextField
        label="Họ tên"
        name="name"
        autoComplete="name"
        defaultValue={account.name}
        error={fieldMessage(error, 'name', { LENGTH: 'Họ tên cần từ 2 đến 100 ký tự.' })}
      />
      {/* The number that opens an account is changed below, with the password. */}
      {!account.phone && (
        <TextField
          label="Số điện thoại"
          name="contactPhone"
          type="tel"
          optional
          autoComplete="tel"
          defaultValue={formatPhone(account.contactPhone ?? '')}
          hint="Để tiệm giao hàng và liên hệ. Không dùng để đăng nhập."
          error={fieldMessage(error, 'contactPhone', { INVALID: invalidPhone })}
        />
      )}
      <div className="two-columns">
        <SelectField
          label="Tỉnh hoặc thành phố"
          name="province"
          optional
          defaultValue={account.address?.province ?? ''}
          error={fieldMessage(error, 'province', { REQUIRED: incomplete })}
        >
          <option value="">Chọn tỉnh hoặc thành phố</option>
          {provinces.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </SelectField>
        <TextField
          label="Phường hoặc xã"
          name="ward"
          optional
          placeholder="Ví dụ: Phường Bến Thành"
          defaultValue={account.address?.ward}
          error={fieldMessage(error, 'ward', { REQUIRED: incomplete, LENGTH: 'Tên phường hoặc xã quá dài.' })}
        />
      </div>
      <TextField
        label="Số nhà, tên đường"
        name="street"
        optional
        autoComplete="street-address"
        defaultValue={account.address?.street}
        error={fieldMessage(error, 'street', {
          REQUIRED: incomplete,
          LENGTH: 'Địa chỉ cần từ 5 đến 200 ký tự.',
        })}
      />
      <OtherProblem error={error} />
      <button className="button" aria-disabled={pending}>
        Lưu thông tin
      </button>
    </form>
  )
}

const invalidPhone = 'Nhập số di động Việt Nam gồm 10 chữ số, ví dụ 0900 000 123.'
const incomplete = 'Nhập đủ cả ba phần địa chỉ, hoặc để trống cả ba.'

/** The same rules as on the server. An address is complete, or all three parts are empty. */
function checkDetails(name: string, { province, ward, street }: Record<'province' | 'ward' | 'street', string>) {
  const errors: FieldError[] = []
  if (name.length < 2 || name.length > 100) errors.push({ field: 'name', code: 'LENGTH' })
  if (!province && !ward && !street) return errors
  if (!province) errors.push({ field: 'province', code: 'REQUIRED' })
  if (!ward) errors.push({ field: 'ward', code: 'REQUIRED' })
  else if (ward.length > 100) errors.push({ field: 'ward', code: 'LENGTH' })
  if (!street) errors.push({ field: 'street', code: 'REQUIRED' })
  else if (street.length < 5 || street.length > 200) errors.push({ field: 'street', code: 'LENGTH' })
  return errors
}

function PhoneForm({ phone }: { phone: string }) {
  const [current, setCurrent] = useState(phone)
  const { onSubmit, error, pending, done } = useSubmit(async (values, form) => {
    const changed = normalizePhone(readText(values, 'phone'))
    const errors: FieldError[] = []
    if (!isPhone(changed)) errors.push({ field: 'phone', code: 'INVALID' })
    if (!values.get('currentPassword')) errors.push({ field: 'currentPassword', code: 'REQUIRED' })
    if (errors.length > 0) throw new ApiError(400, 'INVALID_INPUT', errors)
    await api('PUT', '/customer/phone', { phone: changed, currentPassword: values.get('currentPassword') })
    setCurrent(changed)
    form.reset()
  })

  return (
    <form className="box stack" onSubmit={onSubmit}>
      <h2>Số điện thoại đăng nhập</h2>
      <p>
        Số hiện tại: <strong>{formatPhone(current)}</strong>
      </p>
      <TextField
        label="Số điện thoại mới"
        name="phone"
        type="tel"
        autoComplete="off"
        error={fieldMessage(error, 'phone', {
          INVALID: invalidPhone,
          PHONE_TAKEN: 'Số này đã có tài khoản.',
        })}
      />
      <CurrentPassword error={error} />
      <OtherProblem error={error} />
      {done && (
        <Message kind="success" announce>
          <strong>Đã đổi số điện thoại.</strong> Lần sau hãy đăng nhập bằng số mới.
        </Message>
      )}
      <button className="button outline" aria-disabled={pending}>
        Đổi số điện thoại
      </button>
    </form>
  )
}

function NamesForm({ account, onSaved }: { account: Account; onSaved: () => void }) {
  const { emailsOn } = useStore()
  const savedEmail = account.pendingEmail ?? account.email
  const { onSubmit, error, pending, done } = useSubmit(async (values, form) => {
    const email = emailsOn ? readText(values, 'email') : savedEmail
    const nickname = readText(values, 'nickname')
    const currentPassword = values.get('currentPassword')
    const errors = checkSignInNames(email ?? '', nickname)
    if (!currentPassword) errors.push({ field: 'currentPassword', code: 'REQUIRED' })
    if (errors.length > 0) throw new ApiError(400, 'INVALID_INPUT', errors)
    await api('PUT', '/customer/names', {
      email: email || undefined,
      nickname: nickname || undefined,
      currentPassword,
    })
    // The new names stay in their fields.
    form.querySelector<HTMLInputElement>('[name=currentPassword]')!.value = ''
    onSaved()
  })

  return (
    <form className="box stack" onSubmit={onSubmit}>
      <h2>Email và nick name</h2>
      <p>Bạn có thể đăng nhập bằng số điện thoại, email hoặc nick name, với cùng một mật khẩu.</p>
      <SignInNameFields email={savedEmail} nickname={account.nickname} error={error} />
      <CurrentPassword error={error} />
      <OtherProblem error={error} />
      {done && (
        <Message kind="success" announce>
          <strong>Đã lưu email và nick name.</strong>
          {account.pendingEmail && ' Hãy mở email của tiệm để xác nhận địa chỉ mới.'}
        </Message>
      )}
      <button className="button outline" aria-disabled={pending}>
        Lưu email và nick name
      </button>
    </form>
  )
}

function PasswordForm() {
  const { onSubmit, error, pending, done } = useSubmit(async (values, form) => {
    const currentPassword = values.get('currentPassword')
    const newPassword = String(values.get('newPassword'))
    const errors = checkNewPassword(newPassword, String(values.get('repeated')))
    if (!currentPassword) errors.push({ field: 'currentPassword', code: 'REQUIRED' })
    if (errors.length > 0) throw new ApiError(400, 'INVALID_INPUT', errors)
    await api('PUT', '/customer/password', { currentPassword, newPassword })
    form.reset()
  })

  return (
    <form className="box stack" onSubmit={onSubmit}>
      <h2>Đổi mật khẩu</h2>
      <CurrentPassword error={error} />
      <div className="two-columns">
        <NewPasswordFields label="Mật khẩu mới" error={error} />
      </div>
      <OtherProblem error={error} />
      {done && (
        <Message kind="success" announce>
          <strong>Đã đổi mật khẩu.</strong> Các thiết bị khác đã được đăng xuất.
        </Message>
      )}
      <button className="button outline" aria-disabled={pending}>
        Đổi mật khẩu
      </button>
      <p className="muted small">Các thiết bị khác sẽ bị đăng xuất.</p>
    </form>
  )
}
