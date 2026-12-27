import { formatPrice } from '../lib/format.ts'
import { conditions, type Condition } from '../lib/labels.ts'

export type OrderedBook = { title: string; condition: Condition; price: number; quantity: number }

type OrderSummaryProps = {
  /** Left out in the cart, where the books are already listed. */
  books?: OrderedBook[]
  subtotal: number
  /** Missing when the store has not set it yet. */
  deliveryFee?: number
}

/** The books of an order with all amounts. */
export function OrderSummary({ books = [], subtotal, deliveryFee }: OrderSummaryProps) {
  return (
    <table className="summary">
      <tbody>
        {books.map((book, i) => (
          <tr key={i}>
            <td>
              {book.title}
              <br />
              <span className="muted small">
                {conditions[book.condition].label}, {book.quantity} cuốn
              </span>
            </td>
            <td>{formatPrice(book.price * book.quantity)}</td>
          </tr>
        ))}
        <tr>
          <td>Tiền sách</td>
          <td>{formatPrice(subtotal)}</td>
        </tr>
        {deliveryFee !== undefined && (
          <>
            <tr>
              <td>Phí giao hàng</td>
              <td>{formatPrice(deliveryFee)}</td>
            </tr>
            <tr className="total">
              <td>Tổng cộng</td>
              <td>{formatPrice(subtotal + deliveryFee)}</td>
            </tr>
          </>
        )}
      </tbody>
    </table>
  )
}
