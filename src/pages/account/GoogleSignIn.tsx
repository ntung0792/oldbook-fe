import { useState } from 'react'
import type { components } from '../../api/schema.d.ts'
import { GoogleButton } from '../../components/GoogleButton.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { useCustomer } from '../../lib/customer.ts'
import { useGoogle } from '../../lib/google.ts'
import { useStore } from '../../lib/store.ts'
import { SignInProblem } from './SignInProblem.tsx'

/** Signs in with Google, or creates an account the first time. Shows nothing when Google sign-in is off. */
export function GoogleSignIn({ text }: { text: 'signin_with' | 'signup_with' }) {
  const { mode } = useStore()
  const { setSession } = useCustomer()
  const { data, reload } = useGoogle()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>()

  async function signIn(credential: string) {
    if (pending) return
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
      <GoogleButton google={data} text={text} onCredential={signIn} />
      {pending && <output className="muted">Đang đăng nhập…</output>}
      <p className="muted small">
        Lần đầu dùng Google sẽ tạo một tài khoản mới. Nếu bạn đã có tài khoản bằng số điện thoại, hãy đăng nhập bằng số
        đó rồi liên kết Google trong phần Thông tin tài khoản.
      </p>
      <p className="muted small">
        Tiệm chỉ lưu tên, địa chỉ email và mã định danh tài khoản Google của bạn.
        {mode === 'DEMO' && ' Trang demo xóa mọi tài khoản mỗi tuần một lần.'}
      </p>
    </section>
  )
}
