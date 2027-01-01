import { useEffect, useRef } from 'react'
import { Message } from '../../components/Message.tsx'
import { NewPasswordFields } from '../../components/NewPasswordFields.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { Page } from '../../components/Page.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { useDelivery } from '../../lib/checkout.ts'
import { useCustomer } from '../../lib/customer.ts'
import { useSubmit } from '../../lib/forms.ts'
import { errorMessage } from '../../lib/messages.ts'
import { checkNewPassword } from '../../lib/password.ts'

/** After signing in with a temporary password, nothing else is possible before setting a new one. */
export function NewPasswordForm() {
  const { setSignedIn } = useCustomer()
  const { setDelivery } = useDelivery()
  const heading = useRef<HTMLHeadingElement>(null)

  // This takes the place of the sign-in form. Screen readers then read the new heading.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])

  const save = useSubmit(async (values) => {
    const newPassword = String(values.get('newPassword'))
    const errors = checkNewPassword(newPassword, String(values.get('repeated')))
    if (errors.length > 0) throw new ApiError(400, 'INVALID_INPUT', errors)
    await api('PUT', '/customer/password', { newPassword })
    setSignedIn(true)
  })
  const signOut = useSubmit(async () => {
    await api('DELETE', '/customer/session')
    setDelivery(undefined)
    setSignedIn(false)
  })

  return (
    <Page title="Đặt mật khẩu mới" headingRef={heading} width="slim">
      <div className="stack account-form">
        <p>Bạn vừa đăng nhập bằng mật khẩu tạm. Hãy đặt mật khẩu mới để tiếp tục.</p>
        <form className="stack" onSubmit={save.onSubmit}>
          <OtherProblem error={save.error} />
          <NewPasswordFields label="Mật khẩu mới" error={save.error} readOnly={save.pending} />
          <button className="button wide" aria-disabled={save.pending}>
            Lưu và tiếp tục
          </button>
        </form>
        <form onSubmit={signOut.onSubmit}>
          <button className="link">Đăng xuất</button>
        </form>
        {signOut.error !== undefined && <Message kind="error">{errorMessage(signOut.error)}</Message>}
      </div>
    </Page>
  )
}
