import { fieldMessage } from '../lib/messages.ts'
import { TextField } from './Field.tsx'

type NewPasswordFieldsProps = {
  /** "Mật khẩu" or "Mật khẩu mới" */
  label: string
  error: unknown
  disabled?: boolean
  readOnly?: boolean
}

/** A customer chooses a password and repeats it. See checkNewPassword. */
export function NewPasswordFields({ label, error, ...state }: NewPasswordFieldsProps) {
  return (
    <>
      <TextField
        label={label}
        name="newPassword"
        type="password"
        autoComplete="new-password"
        hint="Ít nhất 8 ký tự. Không dùng số điện thoại làm mật khẩu."
        error={fieldMessage(error, 'newPassword', {
          REQUIRED: 'Nhập mật khẩu.',
          LENGTH: 'Mật khẩu cần ít nhất 8 ký tự.',
          TOO_LONG: 'Mật khẩu quá dài.',
          TOO_COMMON: 'Mật khẩu này quá dễ đoán. Hãy chọn mật khẩu khác.',
        })}
        {...state}
      />
      <TextField
        label={`Nhập lại ${label.toLowerCase()}`}
        name="repeated"
        type="password"
        autoComplete="new-password"
        error={fieldMessage(error, 'repeated', { DIFFERENT: 'Hai mật khẩu không giống nhau.' })}
        {...state}
      />
    </>
  )
}
