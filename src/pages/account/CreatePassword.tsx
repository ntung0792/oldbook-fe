import { useState } from 'react'
import type { components } from '../../api/schema.d.ts'
import { Dialog } from '../../components/Dialog.tsx'
import { TextField } from '../../components/Field.tsx'
import { GoogleButton } from '../../components/GoogleButton.tsx'
import { Message } from '../../components/Message.tsx'
import { NewPasswordFields } from '../../components/NewPasswordFields.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { isPhone, normalizePhone, readText } from '../../lib/checkout.ts'
import { formatPhone } from '../../lib/format.ts'
import { useSubmit } from '../../lib/forms.ts'
import { useGoogle, useGoogleProof } from '../../lib/google.ts'
import { fieldMessage } from '../../lib/messages.ts'
import { checkNewPassword } from '../../lib/password.ts'

type CreatePasswordProps = { account: components['schemas']['Account']; onCreated: () => void }

/** For an account that was created with Google. Afterwards Google and the password both open it. */
export function CreatePassword({ account, onCreated }: CreatePasswordProps) {
  const [open, setOpen] = useState(false)
  // Without Google, nobody could confirm that this is the customer.
  if (!useGoogle().data?.clientId) return null
  return (
    <section className="box stack">
      <h2>Tạo mật khẩu</h2>
      <p>Để đăng nhập được bằng cả Google và số điện thoại. Các đơn của bạn vẫn ở cùng một tài khoản.</p>
      <button className="button outline" onClick={() => setOpen(true)}>
        Tạo mật khẩu
      </button>
      {open && <CreatePasswordDialog account={account} onCreated={onCreated} onClose={() => setOpen(false)} />}
    </section>
  )
}

/** A dialog, because Google's script answers only one button on a page, and deleting the account needs one too. */
function CreatePasswordDialog({ account, onCreated, onClose }: CreatePasswordProps & { onClose: () => void }) {
  const { google, credential, setCredential, confirmed } = useGoogleProof()
  const { onSubmit, error, pending } = useSubmit(async (values) => {
    const phone = normalizePhone(readText(values, 'phone'))
    const newPassword = String(values.get('newPassword'))
    const errors = checkNewPassword(newPassword, String(values.get('repeated')))
    if (!isPhone(phone)) errors.unshift({ field: 'phone', code: 'INVALID' })
    if (errors.length > 0) throw new ApiError(400, 'INVALID_INPUT', errors)
    await confirmed((credential) => api('POST', '/customer/password', { phone, newPassword, credential }))
    onCreated()
  })
  const close = () => {
    // Otherwise nobody would see whether it worked.
    if (!pending) onClose()
  }
  const refused = fieldMessage(error, 'credential', {
    OTHER_ACCOUNT: 'Đây không phải tài khoản Google bạn dùng để đăng nhập. Hãy chọn lại.',
  })

  return (
    <Dialog title="Tạo mật khẩu" onClose={close}>
      <form className="stack" onSubmit={onSubmit} noValidate>
        <OtherProblem error={error} />
        {refused && (
          <Message kind="error">
            <strong>{refused}</strong>
          </Message>
        )}
        {credential ? (
          <>
            <Message announce>
              <strong>Google đã xác nhận.</strong> Nhập số điện thoại và mật khẩu mới để hoàn tất.
            </Message>
            <TextField
              label="Số điện thoại đăng nhập"
              name="phone"
              type="tel"
              autoComplete="username"
              defaultValue={formatPhone(account.contactPhone ?? '')}
              error={fieldMessage(error, 'phone', {
                INVALID: 'Nhập số di động Việt Nam gồm 10 chữ số, ví dụ 0900 000 123.',
                PHONE_TAKEN: 'Số này đã có tài khoản khác. Hãy dùng số khác.',
              })}
            />
            <NewPasswordFields label="Mật khẩu" error={error} />
          </>
        ) : (
          <>
            <p>Trước hết, hãy xác nhận với Google rằng đây là bạn.</p>
            {google && <GoogleButton google={google} text="continue_with" onCredential={setCredential} />}
          </>
        )}
        <div className="row">
          {credential && (
            <button className="button" aria-disabled={pending}>
              Lưu mật khẩu
            </button>
          )}
          <button type="button" className="button outline" onClick={close}>
            Quay lại
          </button>
        </div>
      </form>
    </Dialog>
  )
}
