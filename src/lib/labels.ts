export type Condition = 'LIKE_NEW' | 'GOOD' | 'FAIR' | 'WORN'
export type OrderStatus = 'NEW' | 'CONFIRMED' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED'
export type PaymentMethod = 'CASH_ON_DELIVERY' | 'BANK_TRANSFER'
export type PaymentStatus = 'UNPAID' | 'PAID'

export const conditions: Record<Condition, { label: string; steps: number; description: string }> = {
  LIKE_NEW: { label: 'Như mới', steps: 4, description: 'Gần như chưa đọc, không có dấu vết đáng kể.' },
  GOOD: { label: 'Tốt', steps: 3, description: 'Có dấu hiệu đã đọc nhẹ, ruột sách sạch và đủ trang.' },
  FAIR: { label: 'Khá', steps: 2, description: 'Bìa hoặc gáy sờn, có thể ố nhẹ. Đủ trang, đọc tốt.' },
  WORN: { label: 'Cũ nhiều', steps: 1, description: 'Hư hao rõ: ố vàng, gãy gáy hoặc có ghi chú. Vẫn đủ trang.' },
}

export const orderStatuses: Record<OrderStatus, string> = {
  NEW: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  SHIPPED: 'Đang giao',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
}

export const paymentStatuses: Record<PaymentStatus, string> = {
  UNPAID: 'Chưa thanh toán',
  PAID: 'Đã thanh toán',
}

export const paymentMethods: Record<PaymentMethod, string> = {
  CASH_ON_DELIVERY: 'Tiền mặt khi nhận hàng',
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
}

/** On an order that was already placed. */
export const orderPaymentMethods: Record<PaymentMethod, string> = {
  CASH_ON_DELIVERY: 'Tiền mặt khi nhận hàng',
  BANK_TRANSFER: 'Chuyển khoản',
}
