import { Link, useLocation, useNavigate } from 'react-router'
import { Message } from '../../components/Message.tsx'
import { NewPasswordFields } from '../../components/NewPasswordFields.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { Page } from '../../components/Page.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { useDelivery } from '../../lib/checkout.ts'
import { useCustomer } from '../../lib/customer.ts'
import { useSubmit } from '../../lib/forms.ts'
import { checkNewPassword } from '../../lib/password.ts'

const title = 'Đặt mật khẩu mới'

/**
 * Opens from the link in the email, such as /dat-lai-mat-khau#secret. Browsers do not send the part after # to the
 * server, so the secret never appears in its logs.
 */
export function ResetPasswordPage() {
  const token = useLocation().hash.slice(1)
  const { setSignedIn } = useCustomer()
  const { setDelivery } = useDelivery()
  const navigate = useNavigate()
  const { onSubmit, error, pending } = useSubmit(async (values) => {
    const newPassword = String(values.get('newPassword'))
    const errors = checkNewPassword(newPassword, String(values.get('repeated')))
    if (errors.length > 0) throw new ApiError(400, 'INVALID_INPUT', errors)
    await api('PUT', '/customer/password-reset', { token, newPassword })
    // The new password signs out every device, also this one.
    setDelivery(undefined)
    setSignedIn(false)
    await navigate('/dang-nhap', { replace: true, state: { passwordChanged: true } })
  })

  if (!token || (error instanceof ApiError && error.code === 'RESET_LINK_EXPIRED')) {
    return (
      <Page title={title} width="slim">
        <div className="stack">
          <Message kind="warning" announce>
            <strong>Liên kết này không còn dùng được.</strong>
            <br />
            Mỗi liên kết chỉ dùng được một lần, trong 30 phút.
          </Message>
          <Link className="button" to="/quen-mat-khau">
            Gửi liên kết mới
          </Link>
        </div>
      </Page>
    )
  }
  return (
    <Page title={title} width="slim">
      <div className="stack account-form">
        <p>Sau khi đổi, mọi thiết bị sẽ bị đăng xuất. Hãy đăng nhập lại bằng mật khẩu mới.</p>
        <form className="stack" onSubmit={onSubmit}>
          <OtherProblem error={error} />
          <NewPasswordFields label="Mật khẩu mới" error={error} readOnly={pending} />
          <button className="button wide" aria-disabled={pending}>
            Lưu mật khẩu mới
          </button>
        </form>
      </div>
    </Page>
  )
}
