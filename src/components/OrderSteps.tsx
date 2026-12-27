import { orderStatuses, type OrderStatus } from '../lib/labels.ts'

const steps: OrderStatus[] = ['NEW', 'CONFIRMED', 'SHIPPED', 'COMPLETED']

/** How far an order has come. A cancelled order has no steps. */
export function OrderSteps({ status }: { status: OrderStatus }) {
  if (status === 'CANCELLED') return null
  const current = steps.indexOf(status)
  return (
    <ol className="steps">
      {steps.map((step, i) => (
        <li key={step} className={i <= current ? 'reached' : ''} aria-current={i === current ? 'step' : undefined}>
          {orderStatuses[step]}
        </li>
      ))}
    </ol>
  )
}
