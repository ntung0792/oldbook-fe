import { Link } from 'react-router'
import { Message } from '../../components/Message.tsx'
import { useReturnState } from '../../lib/customer.ts'
import { formatPhone } from '../../lib/format.ts'
import { useStore } from '../../lib/store.ts'

/** The store sends no messages, so the owner helps by phone. */
export function ForgotPasswordPage() {
  const { mode } = useStore()
  const returnState = useReturnState()
  return (
    <div className="narrow stack">
      <h1>Quên mật khẩu</h1>
      <p>Tiệm sẽ giúp bạn đặt lại mật khẩu qua điện thoại:</p>
      <ol className="stack help-steps">
        <li>
          <Contact /> và cho biết số điện thoại của tài khoản.
        </li>
        <li>Tiệm gọi lại vào đúng số đó để chắc chắn là bạn.</li>
        <li>Bạn nhận mật khẩu tạm, dùng được trong 24 giờ.</li>
        <li>Đăng nhập bằng mật khẩu tạm và đặt mật khẩu mới.</li>
      </ol>
      {mode === 'DEMO' && (
        <Message kind="warning">
          <strong>Trang demo không có người trực điện thoại.</strong>
          <br />
          Bạn có thể tạo tài khoản khác bằng một số khác.
        </Message>
      )}
      <p>
        Chỉ cần xem một đơn hàng? <Link to="/tra-cuu">Tra cứu bằng mã đơn và số điện thoại</Link>
      </p>
      <Link className="button outline phone-wide" to="/dang-nhap" state={returnState}>
        Quay lại đăng nhập
      </Link>
    </div>
  )
}

/** The owner can leave the phone number and the email address empty. */
function Contact() {
  const { phone, email } = useStore()
  if (phone) {
    return (
      <>
        Gọi tiệm theo số <strong>{formatPhone(phone)}</strong>
      </>
    )
  }
  if (email) {
    return (
      <>
        Viết cho tiệm theo địa chỉ <strong>{email}</strong>
      </>
    )
  }
  return 'Liên hệ tiệm'
}
