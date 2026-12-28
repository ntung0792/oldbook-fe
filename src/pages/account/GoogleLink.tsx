import { useState } from 'react'
import type { components } from '../../api/schema.d.ts'
import { Dialog } from '../../components/Dialog.tsx'
import { GoogleButton } from '../../components/GoogleButton.tsx'
import { Message } from '../../components/Message.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { api } from '../../lib/api.ts'
import { invalidField, useSubmit } from '../../lib/forms.ts'
import { useGoogleProof } from '../../lib/google.ts'
import { CurrentPassword } from './CurrentPassword.tsx'

type Account = components['schemas']['Account']

type GoogleLinkProps = {
  account: Account
  /** Loads the account again. */
  onChanged: () => void
}

/** Shows whether the customer can sign in with Google, and connects or disconnects it. */
export function GoogleLink({ account, onChanged }: GoogleLinkProps) {
  const [notice, setNotice] = useState<string>()
  const changed = (text: string) => {
    setNotice(text)
    onChanged()
  }
  return (
    <>
      {/* Stays in one place while the part below changes, so screen readers announce it once. */}
      {notice && (
        <Message kind="success" announce>
          <strong>{notice}</strong>
        </Message>
      )}
      {account.google ? (
        <Linked account={account} onUnlinked={() => changed('Đã bỏ liên kết với Google.')} />
      ) : (
        <Link onLinked={() => changed('Đã liên kết với Google.')} />
      )}
    </>
  )
}

function Linked({ account, onUnlinked }: { account: Account; onUnlinked: () => void }) {
  return (
    <section className="box stack">
      <h2>Đăng nhập bằng Google</h2>
      <p>
        Đã liên kết với <strong>{account.google?.email ?? 'tài khoản Google của bạn'}</strong>.
      </p>
      {account.phone ? (
        <Unlink onUnlinked={onUnlinked} />
      ) : (
        <p className="muted small">Bạn đăng nhập bằng Google, nên tài khoản này không có số điện thoại và mật khẩu.</p>
      )}
    </section>
  )
}

/** Google confirms first, and the password comes second. So a wrong password does not need Google again. */
function Link({ onLinked }: { onLinked: () => void }) {
  const { google, credential, setCredential, confirmed } = useGoogleProof()
  const { onSubmit, error, pending } = useSubmit(async (values) => {
    const currentPassword = values.get('currentPassword')
    if (!currentPassword) throw invalidField('currentPassword', 'REQUIRED')
    await confirmed((credential) => api('PUT', '/customer/google', { credential, currentPassword }))
    onLinked()
  })
  if (!google?.clientId) return null

  return (
    <form className="box stack" onSubmit={onSubmit}>
      <h2>Đăng nhập bằng Google</h2>
      <p>Liên kết với Google để lần sau đăng nhập không cần mật khẩu.</p>
      <OtherProblem error={error} />
      {credential ? (
        <>
          <Message announce>
            <strong>Google đã xác nhận.</strong> Nhập mật khẩu của tài khoản này để hoàn tất.
          </Message>
          <CurrentPassword error={error} />
          <button className="button outline" aria-disabled={pending}>
            Liên kết với Google
          </button>
        </>
      ) : (
        <GoogleButton google={google} text="continue_with" onCredential={setCredential} />
      )}
    </form>
  )
}

function Unlink({ onUnlinked }: { onUnlinked: () => void }) {
  const [asking, setAsking] = useState(false)
  const { onSubmit, error, pending } = useSubmit(async (values) => {
    const currentPassword = values.get('currentPassword')
    if (!currentPassword) throw invalidField('currentPassword', 'REQUIRED')
    await api('POST', '/customer/google/unlinking', { currentPassword })
    onUnlinked()
  })
  const close = () => {
    // Otherwise nobody would see whether it worked.
    if (!pending) setAsking(false)
  }

  return (
    <>
      <button className="button outline" onClick={() => setAsking(true)}>
        Bỏ liên kết
      </button>
      {asking && (
        <Dialog title="Bỏ liên kết với Google?" onClose={close}>
          <form className="stack" onSubmit={onSubmit}>
            <p>Lần sau hãy đăng nhập bằng số điện thoại và mật khẩu. Các thiết bị khác sẽ bị đăng xuất.</p>
            <CurrentPassword error={error} />
            <OtherProblem error={error} />
            <div className="row">
              <button className="button" aria-disabled={pending}>
                Bỏ liên kết
              </button>
              <button type="button" className="button outline" onClick={close}>
                Quay lại
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  )
}
