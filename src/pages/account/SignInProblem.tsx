import { Message } from '../../components/Message.tsx'
import { StoreContact } from '../../components/StoreContact.tsx'
import { ApiError } from '../../lib/api.ts'
import { errorMessage } from '../../lib/messages.ts'

/** Why signing in did not work, with a password or with Google. */
export function SignInProblem({ error }: { error: unknown }) {
  if (error === undefined) return null
  const code = error instanceof ApiError ? error.code : undefined
  if (code === 'TOO_MANY_ATTEMPTS') {
    return (
      <Message kind="warning" announce>
        <strong>Đăng nhập sai quá nhiều lần.</strong>
        <br />
        Vui lòng thử lại sau 15 phút. Bạn vẫn có thể đặt hàng không cần tài khoản.
      </Message>
    )
  }
  return (
    <Message kind="error">
      <strong>{errorMessage(error)}</strong>
      {code === 'TEMPORARY_PASSWORD_REQUIRED' && (
        <>
          <br />
          Hãy đăng nhập bằng số điện thoại và mật khẩu tạm, rồi đặt mật khẩu mới.
        </>
      )}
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
  )
}
