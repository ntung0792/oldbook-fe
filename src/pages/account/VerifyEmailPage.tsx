import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Message } from '../../components/Message.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { useCustomer } from '../../lib/customer.ts'
import { useSubmit } from '../../lib/forms.ts'
import { SignInForm } from './SignInPage.tsx'

/**
 * Opens from the link in the email, such as /xac-nhan-email#secret. The link works only in the account that asked for
 * it, so the customer signs in first. The address stays the same, so this page appears again right after that.
 */
export function VerifyEmailPage() {
  const token = useLocation().hash.slice(1)
  const { signedIn, newPasswordRequired } = useCustomer()
  const [verified, setVerified] = useState(false)
  const { onSubmit, error, pending } = useSubmit(async () => {
    await api('PUT', '/customer/email-verification', { token })
    setVerified(true)
  })
  const code = error instanceof ApiError ? error.code : undefined

  if (signedIn === undefined) return null
  if (!signedIn) {
    return (
      <div className="stack">
        {!newPasswordRequired && (
          <div className="narrow">
            <Message>Để xác nhận email, hãy đăng nhập vào tài khoản mà bạn đã thêm email này.</Message>
          </div>
        )}
        <SignInForm />
      </div>
    )
  }
  if (verified) {
    return (
      <Result kind="success" title="Đã xác nhận email.">
        Từ nay bạn có thể đăng nhập và đặt lại mật khẩu bằng email này.
      </Result>
    )
  }
  if (code === 'EMAIL_TAKEN') {
    return (
      <Result kind="warning" title="Email này đã thuộc về một tài khoản khác.">
        Hãy đăng nhập vào tài khoản đó, hoặc dùng email khác.
      </Result>
    )
  }
  if (!token || code === 'EMAIL_LINK_EXPIRED') {
    return (
      <Result kind="warning" title="Liên kết này không dùng được.">
        Mỗi liên kết chỉ dùng được một lần, trong 24 giờ, và chỉ cho tài khoản đã thêm email. Bạn có thể xem tình trạng
        email và gửi lại liên kết trong tài khoản.
      </Result>
    )
  }
  return (
    <form className="narrow stack" onSubmit={onSubmit}>
      <h1>Xác nhận email</h1>
      <p>Bấm nút dưới đây để xác nhận email này là của bạn.</p>
      {code === 'TOO_MANY_ATTEMPTS' ? (
        <Message kind="warning" announce>
          <strong>Bạn đã thử quá nhiều lần.</strong> Vui lòng thử lại sau 15 phút.
        </Message>
      ) : (
        <OtherProblem error={error} />
      )}
      <button className="button wide" aria-disabled={pending}>
        Xác nhận email
      </button>
    </form>
  )
}

type ResultProps = { kind: 'success' | 'warning'; title: string; children: string }

function Result({ kind, title, children }: ResultProps) {
  return (
    <div className="narrow stack">
      <h1>Xác nhận email</h1>
      <Message kind={kind} announce>
        <strong>{title}</strong>
        <br />
        {children}
      </Message>
      <Link className="button" to="/tai-khoan">
        Đến tài khoản
      </Link>
    </div>
  )
}
