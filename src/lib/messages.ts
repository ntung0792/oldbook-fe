import { ApiError } from './api.ts'

const unexpected = 'Có lỗi xảy ra. Vui lòng thử lại sau.'

const messages: Record<string, string> = {
  NETWORK: 'Không kết nối được. Hãy kiểm tra mạng rồi thử lại.',
  INVALID_INPUT: 'Có mục cần sửa trước khi tiếp tục.',
  NOT_FOUND: 'Không tìm thấy nội dung này.',
  SIGN_IN_FAILED: 'Thông tin đăng nhập không đúng.',
  TEMPORARY_PASSWORD_EXPIRED: 'Mật khẩu tạm đã hết hạn.',
  TEMPORARY_PASSWORD_REQUIRED: 'Tài khoản này đang dùng mật khẩu tạm.',
  GOOGLE_SIGN_IN_FAILED: 'Google chưa xác nhận được. Hãy thử lại.',
  GOOGLE_UNAVAILABLE: 'Hiện không kết nối được với Google. Hãy thử lại sau.',
  GOOGLE_ACCOUNT_TAKEN: 'Tài khoản Google này đã thuộc về một tài khoản khác của tiệm.',
  GOOGLE_ALREADY_LINKED: 'Tài khoản của bạn đã liên kết với một tài khoản Google khác. Hãy tải lại trang.',
  RESET_LINK_EXPIRED: 'Liên kết này không còn dùng được.',
  PASSWORD_EXISTS: 'Tài khoản này đã có mật khẩu. Hãy tải lại trang.',
  ACCOUNT_DISABLED: 'Tài khoản này đã bị khóa.',
  ORDER_CHANGED: 'Đơn này vừa được thay đổi ở nơi khác. Hãy kiểm tra lại.',
  CATEGORY_IN_USE: 'Danh mục này đang có sách nên không thể xóa.',
  MUSIC_CHANGED: 'Danh sách nhạc vừa được thay đổi ở nơi khác. Hãy thử lại.',
  MUSIC_UNPLAYABLE: 'Không phát được bản nhạc này.',
  PAYMENT_METHOD_UNAVAILABLE: 'Tiệm không còn nhận cách thanh toán này. Hãy sửa cách thanh toán.',
  TOO_MANY_COPIES: 'Đơn hàng có quá nhiều cuốn. Hãy xem lại giỏ hàng.',
  TOO_MANY_ATTEMPTS: 'Nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.',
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

/**
 * The message for one form field, or undefined when that field has no error.
 * `own` replaces the general messages for some codes, for example `{ LENGTH: 'Cần ít nhất 12 ký tự.' }`.
 */
export function fieldMessage(error: unknown, field: string, own: Record<string, string> = {}): string | undefined {
  if (!(error instanceof ApiError)) return undefined
  const found = error.fields.find((f) => f.field === field)
  return found && (own[found.code] ?? fieldMessages[found.code] ?? fieldMessages.INVALID)
}
