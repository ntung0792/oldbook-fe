import type { FieldError } from './api.ts'

/** Checks a new customer password and its repetition. The server also refuses passwords that are easy to guess. */
export function checkNewPassword(password: string, repeated: string): FieldError[] {
  const errors: FieldError[] = []
  if (!password) errors.push({ field: 'newPassword', code: 'REQUIRED' })
  else if (password.length < 8) errors.push({ field: 'newPassword', code: 'LENGTH' })
  // The server reads at most 72 bytes. Vietnamese letters can take up to 3 bytes each.
  else if (new TextEncoder().encode(password).length > 72) errors.push({ field: 'newPassword', code: 'TOO_LONG' })
  if (password !== repeated) errors.push({ field: 'repeated', code: 'DIFFERENT' })
  return errors
}
