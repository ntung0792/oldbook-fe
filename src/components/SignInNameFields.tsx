import type { FieldError } from '../lib/api.ts'
import { isEmail } from '../lib/checkout.ts'
import { fieldMessage } from '../lib/messages.ts'
import { useStore } from '../lib/store.ts'
import { TextField } from './Field.tsx'

type SignInNameFieldsProps = {
  email?: string
  nickname?: string
  error: unknown
  disabled?: boolean
  readOnly?: boolean
}

/**
 * What a customer can enter instead of the phone number to sign in. See checkSignInNames. A new address has to be
 * verified with an email, so there is no field for it while the store sends no emails.
 */
export function SignInNameFields({ email, nickname, error, ...state }: SignInNameFieldsProps) {
  const { emailsOn } = useStore()
  return (
    <>
      {emailsOn && (
        <TextField
          label="Email"
          name="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          optional
          defaultValue={email}
          hint="Dùng để đăng nhập và đặt lại mật khẩu, sau khi bạn bấm liên kết xác nhận trong email của tiệm."
          error={fieldMessage(error, 'email', { INVALID: 'Email chưa đúng. Hãy sửa hoặc để trống.' })}
          {...state}
        />
      )}
      <TextField
        label="Nick name"
        name="nickname"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        optional
        defaultValue={nickname}
        hint="Dùng để đăng nhập, ví dụ mot.sach. Chữ không dấu, không có khoảng trắng."
        error={fieldMessage(error, 'nickname', {
          INVALID: 'Từ 3 đến 30 ký tự: chữ không dấu, số và các dấu . _ - Bắt đầu bằng một chữ.',
          LENGTH: 'Nick name cần từ 3 đến 30 ký tự.',
          NICKNAME_TAKEN: 'Nick name này đã có người dùng. Hãy chọn tên khác.',
        })}
        {...state}
      />
    </>
  )
}

/** The same rules as on the server. Both can be empty. */
export function checkSignInNames(email: string, nickname: string): FieldError[] {
  const errors: FieldError[] = []
  if (email && !isEmail(email)) errors.push({ field: 'email', code: 'INVALID' })
  if (nickname && !/^[A-Za-z][\w.-]{2,29}$/.test(nickname)) errors.push({ field: 'nickname', code: 'INVALID' })
  return errors
}
