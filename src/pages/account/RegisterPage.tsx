import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { TextField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { NewPasswordFields } from '../../components/NewPasswordFields.tsx'
import { Page } from '../../components/Page.tsx'
import { checkSignInNames, SignInNameFields } from '../../components/SignInNameFields.tsx'
import { api, ApiError, type FieldError } from '../../lib/api.ts'
import { invalidPhone, isPhone, normalizePhone, readText } from '../../lib/checkout.ts'
import { useCustomer, useReturnPage, useReturnState } from '../../lib/customer.ts'
import { useSubmit } from '../../lib/forms.ts'
import { errorMessage, fieldMessage } from '../../lib/messages.ts'
import { checkNewPassword } from '../../lib/password.ts'
import { GoogleSignIn } from './GoogleSignIn.tsx'

export function RegisterPage() {
  const { signedIn } = useCustomer()
  const returnPage = useReturnPage()
  const [registered, setRegistered] = useState(false)
  if (!signedIn) return <RegisterForm onRegistered={() => setRegistered(true)} />
  // At checkout the customer continues with the order. Otherwise the next step is saving an address.
  const inCheckout = returnPage?.startsWith('/dat-hang')
  return inCheckout ? <Navigate to={returnPage!} replace /> : <Navigate to="/tai-khoan" replace state={{ registered }} />
}

function RegisterForm({ onRegistered }: { onRegistered: () => void }) {
  const { setSignedIn } = useCustomer()
  const returnState = useReturnState()

  const { onSubmit, error, pending } = useSubmit(async (values) => {
    const name = readText(values, 'name')
    const phone = normalizePhone(readText(values, 'phone'))
    const email = readText(values, 'email')
    const nickname = readText(values, 'nickname')
    const password = String(values.get('newPassword'))
    const errors: FieldError[] = []
    if (name.length < 2 || name.length > 100) errors.push({ field: 'name', code: 'LENGTH' })
    if (!isPhone(phone)) errors.push({ field: 'phone', code: 'INVALID' })
    errors.push(...checkSignInNames(email, nickname))
    errors.push(...checkNewPassword(password, String(values.get('repeated'))))
    if (errors.length > 0) throw new ApiError(400, 'INVALID_INPUT', errors)

    const account = { name, phone, email: email || undefined, nickname: nickname || undefined, password }
    await api('POST', '/customer/account', account).catch((e: unknown) => {
      throw withNewPassword(e)
    })
    onRegistered()
    setSignedIn(true)
  })
  const blocked = error instanceof ApiError && error.code === 'TOO_MANY_ATTEMPTS'
  const state = { disabled: blocked, readOnly: pending }

  return (
    <Page title="Tạo tài khoản" width="slim">
      <div className="stack account-form">
        <form className="stack account-form" onSubmit={onSubmit} noValidate>
          <p>
            Tài khoản giúp bạn xem lại các đơn đã đặt và không phải nhập lại địa chỉ. Bạn vẫn có thể đặt hàng mà không cần
            tài khoản.
          </p>
          <Problem error={error} />
          <TextField
            label="Họ tên"
            name="name"
            autoComplete="name"
            error={fieldMessage(error, 'name', { LENGTH: 'Họ tên cần từ 2 đến 100 ký tự.' })}
            {...state}
          />
          <TextField
            label="Số điện thoại"
            name="phone"
            type="tel"
            autoComplete="username"
            hint="Dùng để đăng nhập."
            error={fieldMessage(error, 'phone', {
              INVALID: invalidPhone,
              PHONE_TAKEN: 'Số này đã có tài khoản. Hãy đăng nhập, hoặc chọn “Quên mật khẩu?”.',
            })}
            {...state}
          />
          <SignInNameFields error={error} {...state} />
          <NewPasswordFields label="Mật khẩu" error={error} {...state} />
          <p className="muted small">
            Tiệm lưu họ tên, số điện thoại, email, nick name và địa chỉ bạn nhập để bạn đăng nhập và đặt hàng. Bạn có thể
            xóa tài khoản bất cứ lúc nào.
          </p>
          <button className="button wide" disabled={blocked} aria-disabled={pending}>
            {pending ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
          </button>
        </form>
        <GoogleSignIn text="signup_with" />
        <p>
          Đã có tài khoản?{' '}
          <Link to="/dang-nhap" state={returnState}>
            Đăng nhập
          </Link>
        </p>
      </div>
    </Page>
  )
}

/** The server calls the field "password", but NewPasswordFields always calls it "newPassword". */
function withNewPassword(error: unknown) {
  if (!(error instanceof ApiError)) return error
  const fields = error.fields.map((f) => (f.field === 'password' ? { ...f, field: 'newPassword' } : f))
  return new ApiError(error.status, error.code, fields)
}

function Problem({ error }: { error: unknown }) {
  if (error === undefined) return null
  if (error instanceof ApiError && error.code === 'TOO_MANY_ATTEMPTS') {
    return (
      <Message kind="warning" announce>
        <strong>Bạn đã thử quá nhiều lần.</strong>
        <br />
        Vui lòng thử lại sau 1 giờ, hoặc đặt hàng không cần tài khoản.
      </Message>
    )
  }
  const mistakes = error instanceof ApiError ? error.fields.length : 0
  // One mistake is explained at its field, which also gets the focus.
  if (mistakes === 1) return null
  return (
    <Message kind="error">
      <strong>{mistakes > 1 ? `Có ${mistakes} mục cần sửa.` : errorMessage(error)}</strong>
    </Message>
  )
}
