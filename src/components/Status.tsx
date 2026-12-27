import { orderStatuses, paymentStatuses, type OrderStatus, type PaymentStatus } from '../lib/labels.ts'

export function OrderStatusLabel({ value }: { value: OrderStatus }) {
  return <span className={`pill ${value.toLowerCase()}`}>{orderStatuses[value]}</span>
}

export function PaymentStatusLabel({ value }: { value: PaymentStatus }) {
  return <span className={value.toLowerCase()}>{paymentStatuses[value]}</span>
}
