import { DemoBar } from '../../components/DemoBar.tsx'
import { TextField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { useSubmit } from '../../lib/forms.ts'
import { errorMessage, fieldMessage } from '../../lib/messages.ts'
import { useStore } from '../../lib/store.ts'

export function SignInPage({ onSignedIn }: { onSignedIn: () => void }) {
  const store = useStore()
  const { onSubmit, error } = useSubmit(async (values) => {
    await api('POST', '/admin/session', Object.fromEntries(values))
    onSignedIn()
  })
  const blocked = error instanceof ApiError && error.code === 'TOO_MANY_ATTEMPTS'

  return (
    <>
      <DemoBar />
      <main className="sign-in">
        <form className="stack" onSubmit={onSubmit}>
          <p className="store-name">{store.name}</p>
          <h1>Đăng nhập quản lý</h1>
          {blocked ? (
            <Message kind="warning" announce>
              <strong>Đăng nhập sai quá nhiều lần.</strong>
              <br />
              Vui lòng thử lại sau 15 phút.
            </Message>
          ) : (
            error !== undefined && (
              <Message kind="error">
                <strong>{errorMessage(error)}</strong>
              </Message>
            )
          )}
          <TextField
            label="Tên đăng nhập"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            disabled={blocked}
            error={fieldMessage(error, 'username')}
          />
          <TextField
            label="Mật khẩu"
            name="password"
            type="password"
            autoComplete="current-password"
            disabled={blocked}
            error={fieldMessage(error, 'password')}
          />
          <button className="button wide" disabled={blocked}>
            Đăng nhập
          </button>
        </form>
      </main>
    </>
  )
}
