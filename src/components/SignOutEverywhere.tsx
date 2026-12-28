import { useState } from 'react'
import { api } from '../lib/api.ts'
import { useSubmit } from '../lib/forms.ts'
import { Dialog } from './Dialog.tsx'
import { OtherProblem } from './OtherProblem.tsx'

type SignOutEverywhereProps = {
  /** The owner and customers sign out separately. */
  area: '/admin' | '/customer'
  onSignedOut: () => void | Promise<void>
}

/** For someone who lost a phone, or forgot to sign out on another computer. */
export function SignOutEverywhere({ area, onSignedOut }: SignOutEverywhereProps) {
  const [asking, setAsking] = useState(false)
  const { onSubmit, error, pending } = useSubmit(async () => {
    await api('DELETE', `${area}/sessions`)
    await onSignedOut()
  })
  const close = () => {
    // Otherwise nobody would see whether it worked.
    if (!pending) setAsking(false)
  }

  return (
    <section className="box stack">
      <h2>Đăng xuất mọi thiết bị</h2>
      <p>Dùng khi bạn mất điện thoại hoặc quên đăng xuất ở máy khác.</p>
      <button className="button outline" onClick={() => setAsking(true)}>
        Đăng xuất mọi thiết bị
      </button>
      {asking && (
        <Dialog title="Đăng xuất mọi thiết bị?" onClose={close}>
          <form className="stack" onSubmit={onSubmit}>
            <p>Bạn sẽ bị đăng xuất ở mọi nơi, kể cả thiết bị này. Sau đó hãy đăng nhập lại.</p>
            <OtherProblem error={error} />
            <div className="row">
              <button className="button" aria-disabled={pending}>
                {pending ? 'Đang đăng xuất…' : 'Đăng xuất mọi thiết bị'}
              </button>
              <button type="button" className="button outline" onClick={close}>
                Quay lại
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  )
}
