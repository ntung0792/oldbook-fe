import { TextField } from '../../components/Field.tsx'
import { fieldMessage } from '../../lib/messages.ts'

/** Asked again before changes that a stranger at an open account must not make. */
export function CurrentPassword({ error }: { error: unknown }) {
  return (
    <TextField
      label="Mật khẩu hiện tại"
      name="currentPassword"
      type="password"
      autoComplete="current-password"
      maxLength={200}
      error={fieldMessage(error, 'currentPassword', {
        REQUIRED: 'Nhập mật khẩu hiện tại.',
        INCORRECT: 'Mật khẩu không đúng.',
      })}
    />
  )
}
