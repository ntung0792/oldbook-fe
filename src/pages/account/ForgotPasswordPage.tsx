import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { TextField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { Page } from '../../components/Page.tsx'
import { StoreContact } from '../../components/StoreContact.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { readText } from '../../lib/checkout.ts'
import { useReturnState } from '../../lib/customer.ts'
import { invalidField, useSubmit } from '../../lib/forms.ts'
import { fieldMessage } from '../../lib/messages.ts'
import { useStore } from '../../lib/store.ts'

/** The store sends a link to a verified email address. Without one, the owner helps by phone. */
export function ForgotPasswordPage() {
  const { emailsOn } = useStore()
  const returnState = useReturnState()
  const [sent, setSent] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  // The new text takes the place of the form. Screen readers continue with the new heading.
  useEffect(() => {
    if (sent) heading.current?.focus()
  }, [sent])

  return (
    <Page title={sent ? 'Kiểm tra email của bạn' : 'Quên mật khẩu'} headingRef={heading} width="slim">
      <div className="stack account-form">
        {sent && <Sent onAgain={() => setSent(false)} />}
        {!sent && emailsOn && <RequestForm onSent={() => setSent(true)} />}
        <section className="stack">
          {emailsOn ? (
            <>
              <h2>Chưa có email đã xác nhận?</h2>
              <p>Tiệm sẽ giúp bạn qua điện thoại:</p>
            </>
          ) : (
            <p>Tiệm sẽ giúp bạn đặt lại mật khẩu qua điện thoại:</p>
          )}
          <ol className="stack help-steps">
            <li>
              <StoreContact /> và cho biết số điện thoại của tài khoản.
            </li>
            <li>Tiệm gọi lại vào đúng số đó để chắc chắn là bạn.</li>
            <li>Bạn nhận mật khẩu tạm, dùng được trong 24 giờ.</li>
            <li>Đăng nhập bằng mật khẩu tạm và đặt mật khẩu mới.</li>
          </ol>
        </section>
        <p>
          Chỉ cần xem một đơn hàng? <Link to="/tra-cuu">Tra cứu bằng mã đơn và số điện thoại</Link>
        </p>
        <Link className="button outline phone-wide" to="/dang-nhap" state={returnState}>
          Quay lại đăng nhập
        </Link>
      </div>
    </Page>
  )
}

function RequestForm({ onSent }: { onSent: () => void }) {
  const { onSubmit, error, pending } = useSubmit(async (values) => {
    const login = readText(values, 'login')
    if (!login) throw invalidField('login', 'REQUIRED')
    await api('POST', '/customer/password-reset', { login })
    onSent()
  })
  const blocked = error instanceof ApiError && error.code === 'TOO_MANY_ATTEMPTS'

  return (
    <form className="stack" onSubmit={onSubmit}>
      <p>Tiệm sẽ gửi liên kết đặt mật khẩu mới đến email đã xác nhận của tài khoản.</p>
      {blocked ? (
        <Message kind="warning" announce>
          <strong>Bạn đã yêu cầu quá nhiều lần.</strong>
          <br />
          Hãy xem lại hộp thư, hoặc thử lại sau 1 giờ.
        </Message>
      ) : (
        <OtherProblem error={error} />
      )}
      <TextField
        label="Số điện thoại / Email / Nick name"
        name="login"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={254}
        readOnly={pending}
        error={fieldMessage(error, 'login', { REQUIRED: 'Nhập số điện thoại, email hoặc nick name.' })}
      />
      <button className="button wide" aria-disabled={pending}>
        {pending ? 'Đang gửi…' : 'Gửi liên kết'}
      </button>
    </form>
  )
}

/** Looks the same whether or not there is an account, so nobody can find out who is a customer. */
function Sent({ onAgain }: { onAgain: () => void }) {
  return (
    <>
      <p>
        Nếu tài khoản này có email đã xác nhận, tiệm vừa gửi đến đó một liên kết để đặt mật khẩu mới. Liên kết dùng được
        một lần, trong <strong>30 phút</strong>.
      </p>
      <p>Chưa thấy email sau vài phút? Hãy xem cả thư mục thư rác (spam).</p>
      <p>
        <button className="link" onClick={onAgain}>
          Gửi lại hoặc nhập thông tin khác
        </button>
      </p>
    </>
  )
}
