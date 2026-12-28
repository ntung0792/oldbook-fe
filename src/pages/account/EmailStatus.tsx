import type { components } from '../../api/schema.d.ts'
import { Message } from '../../components/Message.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { useSubmit } from '../../lib/forms.ts'
import { useStore } from '../../lib/store.ts'

type EmailStatusProps = { account: components['schemas']['Account']; onSent: () => void }

/** Tells the customer about an address that is not verified yet. Without emails, nobody can verify one. */
export function EmailStatus({ account, onSent }: EmailStatusProps) {
  const { emailsOn } = useStore()
  const { onSubmit, error, pending, done } = useSubmit(async () => {
    await api('POST', '/customer/email-verification')
    onSent()
  })
  const { email, emailVerified, pendingEmail } = account
  const address = pendingEmail ?? email
  if (!emailsOn || !address || (emailVerified && !pendingEmail)) return null
  const blocked = error instanceof ApiError && error.code === 'TOO_MANY_ATTEMPTS'

  return (
    <form className="box stack" onSubmit={onSubmit}>
      <h2>Xác nhận email</h2>
      <p className="own-lines">
        <strong>{address}</strong> chưa được xác nhận.{' '}
        {pendingEmail && 'Hãy mở email của tiệm và bấm liên kết trong đó. Nhớ xem cả thư mục thư rác (spam).'}
      </p>
      <p>
        {emailVerified ? (
          <>
            Trong lúc chờ, tài khoản vẫn dùng <strong>{email}</strong>.
          </>
        ) : (
          'Sau khi xác nhận, bạn có thể tự đặt lại mật khẩu qua email này.'
        )}
      </p>
      {blocked ? (
        <Message kind="warning" announce>
          <strong>Tiệm đã gửi nhiều email.</strong> Hãy xem lại hộp thư, hoặc thử lại sau 1 giờ.
        </Message>
      ) : (
        <OtherProblem error={error} />
      )}
      {done && (
        <Message kind="success" announce>
          <strong>Đã gửi email.</strong> Liên kết dùng được một lần, trong 24 giờ.
        </Message>
      )}
      <button className="button outline" aria-disabled={pending}>
        {pending ? 'Đang gửi…' : pendingEmail ? 'Gửi lại email xác nhận' : 'Gửi email xác nhận'}
      </button>
    </form>
  )
}
