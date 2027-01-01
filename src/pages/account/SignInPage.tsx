import { useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { BackHome } from '../../components/BackHome.tsx'
import { TextField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { Page } from '../../components/Page.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { useCustomer, useReturnPage, useReturnState } from '../../lib/customer.ts'
import { useSubmit } from '../../lib/forms.ts'
import { fieldMessage } from '../../lib/messages.ts'
import { GoogleSignIn } from './GoogleSignIn.tsx'
import { NewPasswordForm } from './NewPasswordForm.tsx'
import { SignInProblem } from './SignInProblem.tsx'

export function SignInPage() {
  const { signedIn } = useCustomer()
  const returnPage = useReturnPage()
  if (signedIn) return <Navigate to={returnPage ?? '/tai-khoan'} replace />
  return <SignInForm />
}

/** Also shown in place of an account page while nobody is signed in. `note` can explain why. */
export function SignInForm({ note }: { note?: ReactNode }) {
  return useCustomer().newPasswordRequired ? <NewPasswordForm /> : <PasswordForm note={note} />
}

function PasswordForm({ note }: { note?: ReactNode }) {
  const { ended, setSession } = useCustomer()
  const returnState = useReturnState()
  const navigate = useNavigate()
  const passwordChanged = (useLocation().state as { passwordChanged?: boolean } | null)?.passwordChanged
  const [admin, setAdmin] = useState(false)
  const [sentAsAdmin, setSentAsAdmin] = useState(false)
  const submit = useSubmit(async (values) => {
    const login = values.get('login')
    const password = values.get('password')
    setSentAsAdmin(admin)
    if (admin) {
      await api('POST', '/admin/session', { username: login, password })
      await navigate('/quan-ly')
    } else {
      setSession(await api<components['schemas']['CustomerSession']>('POST', '/customer/session', { login, password }))
    }
  })
  const { onSubmit, pending } = submit
  // A problem of one kind of sign-in says nothing about the other.
  const error = sentAsAdmin === admin ? submit.error : undefined
  const blocked = error instanceof ApiError && error.code === 'TOO_MANY_ATTEMPTS'
  const state = { disabled: blocked, readOnly: pending }

  return (
    <Page above={<BackHome />} title="Đăng nhập" width="slim">
      <div className="stack account-form">
        {note}
        <form className="stack account-form" onSubmit={onSubmit}>
          {ended && error === undefined && (
            <Message kind="warning" announce>
              <strong>Phiên đăng nhập đã kết thúc.</strong>
              <br />
              Hãy đăng nhập lại để tiếp tục.
            </Message>
          )}
          {passwordChanged && submit.error === undefined && (
            <Message kind="success" announce>
              <strong>Đã đổi mật khẩu.</strong> Hãy đăng nhập bằng mật khẩu mới.
            </Message>
          )}
          <SignInProblem error={error} />
          <TextField
            label={admin ? 'Tên đăng nhập' : 'Số điện thoại / Email / Nick name'}
            name="login"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            error={
              admin
                ? fieldMessage(error, 'username', { REQUIRED: 'Nhập tên đăng nhập.' })
                : fieldMessage(error, 'login', { REQUIRED: 'Nhập số điện thoại, email hoặc nick name.' })
            }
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
          <label className="choice">
            <input
              type="checkbox"
              checked={admin}
              // Changing it while a request is running would mix up the answer.
              disabled={pending}
              onChange={(event) => setAdmin(event.target.checked)}
            />
            Vào trang admin
          </label>
          <button className="button wide" disabled={blocked} aria-disabled={pending}>
            {pending ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </button>
        </form>
        <GoogleSignIn text="signin_with" disabled={admin} />
        {/* These are for customers. */}
        {!admin && (
          <>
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
          </>
        )}
      </div>
    </Page>
  )
}
