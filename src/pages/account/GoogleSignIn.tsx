import { useState } from 'react'
import type { components } from '../../api/schema.d.ts'
import { GoogleButton } from '../../components/GoogleButton.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { useCustomer } from '../../lib/customer.ts'
import { useGoogle } from '../../lib/google.ts'
import { SignInProblem } from './SignInProblem.tsx'

type GoogleSignInProps = { text: 'signin_with' | 'signup_with'; disabled?: boolean }

/** Signs in with Google, or creates an account the first time. Shows nothing when Google sign-in is off. */
export function GoogleSignIn({ text, disabled = false }: GoogleSignInProps) {
  const { setSession } = useCustomer()
  const { data, reload } = useGoogle()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>()

  async function signIn(credential: string) {
    // Google's window may still be open when the button is disabled.
    if (pending || disabled) return
    setPending(true)
    setError(undefined)
    try {
      setSession(await api<components['schemas']['CustomerSession']>('POST', '/customer/google/session', { credential }))
    } catch (e) {
      setError(e)
      setPending(false)
      // The button may have been open for too long. This prepares it for another try.
      if (e instanceof ApiError && e.code === 'GOOGLE_SIGN_IN_FAILED') reload()
    }
  }

  if (!data?.clientId) return null
  return (
    <section className="stack google-sign-in" aria-label="Google">
      <p className="or muted">hoặc</p>
      <SignInProblem error={error} />
      {/* Google draws the button, so it cannot be disabled itself. */}
      <div inert={disabled}>
        <GoogleButton google={data} text={text} onCredential={signIn} />
      </div>
      {pending && <output className="muted">Đang đăng nhập…</output>}
      {disabled && <p className="muted small">Trang admin chỉ nhận tên đăng nhập và mật khẩu.</p>}
      {text === 'signup_with' && (
        <>
          <p className="muted small">
            Lần đầu dùng Google sẽ tạo một tài khoản mới. Nếu bạn đã có tài khoản bằng số điện thoại, hãy đăng nhập bằng
            số đó rồi liên kết Google trong phần Thông tin tài khoản.
          </p>
          <p className="muted small">Tiệm chỉ lưu tên, địa chỉ email và mã định danh tài khoản Google của bạn.</p>
        </>
      )}
    </section>
  )
}
