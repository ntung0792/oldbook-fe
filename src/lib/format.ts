const number = new Intl.NumberFormat('vi-VN')

const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** 45000 becomes "45.000". */
export const formatNumber = (value: number) => number.format(value)

/** 45000 becomes "45.000 ₫". The space does not break across lines. */
export const formatPrice = (vnd: number) => `${formatNumber(vnd)}\u00a0₫`

/** An ISO time becomes "27/12/2026 11:20" in Vietnam time. */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso)).replace(',', '')

/** An ISO time becomes "27/12/2026" in Vietnam time. */
export const formatDate = (iso: string) => formatDateTime(iso).slice(0, 10)

/** The time of day in Vietnam, with seconds: "11:20:05". */
export const formatTime = (time: Date) =>
  time.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** "0900000123" becomes "0900 000 123". */
export const formatPhone = (phone: string) => phone.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3')
