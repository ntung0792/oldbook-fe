import { ApiError } from './api.ts'

const unexpected = 'Có lỗi xảy ra. Vui lòng thử lại sau.'

const messages: Record<string, string> = {
  NETWORK: 'Không kết nối được. Hãy kiểm tra mạng rồi thử lại.',
  INVALID_INPUT: 'Có mục cần sửa trước khi tiếp tục.',
  NOT_FOUND: 'Không tìm thấy nội dung này.',
}

const fieldMessages: Record<string, string> = {
  REQUIRED: 'Mục này không được để trống.',
  LENGTH: 'Độ dài chưa phù hợp.',
  RANGE: 'Giá trị nằm ngoài mức cho phép.',
  INVALID: 'Giá trị chưa hợp lệ.',
}

/** The Vietnamese message for any error. Technical details are never shown. */
export function errorMessage(error: unknown): string {
  return (error instanceof ApiError && messages[error.code]) || unexpected
}

/** The message for one form field, or undefined when that field has no error. */
export function fieldMessage(error: unknown, field: string): string | undefined {
  if (!(error instanceof ApiError)) return undefined
  const found = error.fields.find((f) => f.field === field)
  return found && (fieldMessages[found.code] ?? fieldMessages.INVALID)
}
