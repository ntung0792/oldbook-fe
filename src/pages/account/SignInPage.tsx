import { Link, Navigate } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { TextField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { StoreContact } from '../../components/StoreContact.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { useCustomer, useReturnPage, useReturnState } from '../../lib/customer.ts'
import { useSubmit } from '../../lib/forms.ts'
import { errorMessage, fieldMessage } from '../../lib/messages.ts'
import { NewPasswordForm } from './NewPasswordForm.tsx'

export function SignInPage() {
  const { signedIn } = useCustomer()
  const returnPage = useReturnPage()
  if (signedIn) return <Navigate to={returnPage ?? '/tai-khoan/don-hang'} replace />
  return <SignInForm />
}

/** Also shown in place of an account page while nobody is signed in. */
export function SignInForm() {
  return useCustomer().newPasswordRequired ? <NewPasswordForm /> : <PasswordForm />
}

function PasswordForm() {
  const { ended, setSession } = useCustomer()
  const returnState = useReturnState()
  const { onSubmit, error, pending } = useSubmit(async (values) => {
    setSession(
      await api<components['schemas']['CustomerSession']>('POST', '/customer/session', Object.fromEntries(values)),
    )
  })
  const code = error instanceof ApiError ? error.code : undefined
  const blocked = code === 'TOO_MANY_ATTEMPTS'
  const state = { disabled: blocked, readOnly: pending }

  return (
    <form className="narrow stack account-form" onSubmit={onSubmit}>
      <h1>Đăng nhập</h1>
      {ended && error === undefined && (
        <Message kind="warning" announce>
          <strong>Phiên đăng nhập đã kết thúc.</strong>
          <br />
          Hãy đăng nhập lại để tiếp tục.
        </Message>
      )}
      {blocked && (
        <Message kind="warning" announce>
          <strong>Đăng nhập sai quá nhiều lần.</strong>
          <br />
          Vui lòng thử lại sau 15 phút. Bạn vẫn có thể đặt hàng không cần tài khoản.
        </Message>
      )}
      {error !== undefined && !blocked && (
        <Message kind="error">
          <strong>{errorMessage(error)}</strong>
          {code === 'TEMPORARY_PASSWORD_EXPIRED' && (
            <>
              <br />
              Hãy gọi tiệm để nhận mật khẩu tạm mới.
            </>
          )}
          {code === 'ACCOUNT_DISABLED' && (
            <>
              <br />
              <StoreContact /> để được giúp. Bạn vẫn có thể đặt hàng không cần tài khoản.
            </>
          )}
        </Message>
      )}
      <TextField
        label="Số điện thoại"
        name="phone"
        type="tel"
        autoComplete="username"
        maxLength={100}
        error={fieldMessage(error, 'phone', { REQUIRED: 'Nhập số điện thoại.' })}
        {...state}
      />
      <TextField
        label="Mật khẩu"
        name="password"
        type="password"
        autoComplete="current-password"
        maxLength={200}
        error={fieldMessage(error, 'password', { REQUIRED: 'Nhập mật khẩu.' })}
        {...state}
      />
      <button className="button wide" disabled={blocked} aria-disabled={pending}>
        {pending ? 'Đang đăng nhập…' : 'Đăng nhập'}
      </button>
      <p>
        <Link to="/quen-mat-khau" state={returnState}>
          Quên mật khẩu?
        </Link>
      </p>
      <p>
        Chưa có tài khoản?{' '}
        <Link to="/dang-ky" state={returnState}>
          Tạo tài khoản
        </Link>
      </p>
    </form>
  )
}
