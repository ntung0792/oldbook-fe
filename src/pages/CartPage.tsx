import { useRef } from 'react'
import { Link } from 'react-router'
import { ConditionBar } from '../components/ConditionBar.tsx'
import { Message } from '../components/Message.tsx'
import { OrderSummary } from '../components/OrderSummary.tsx'
import { needsChange, removeFromCart, setQuantity, useCart, useCheckedCart, type CartLine } from '../lib/cart.ts'
import { formatPhone, formatPrice } from '../lib/format.ts'
import { errorMessage } from '../lib/messages.ts'
import { useRestoredScroll } from '../lib/scroll.ts'
import { useStore } from '../lib/store.ts'

export function CartPage() {
  const { phone } = useStore()
  const cart = useCart()
  const { checked, lines, error } = useCheckedCart(cart)
  const heading = useRef<HTMLHeadingElement>(null)
  useRestoredScroll(checked !== undefined)

  if (cart.length === 0) return <EmptyCart />
  if (error !== undefined) return <Message kind="error">{errorMessage(error)}</Message>
  if (!checked) return null

  const subtotal = lines.reduce((sum, line) => sum + (line.available && line.book ? line.book.price * line.quantity : 0), 0)
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        Giỏ hàng
      </h1>
      <div className="with-side cart">
        <ul className="cart-lines">
          {lines.map((line) => (
            <Line
              key={line.bookId}
              line={line}
              onRemove={() => {
                removeFromCart(line.bookId)
                // The link that had the focus is gone.
                heading.current?.focus()
              }}
            />
          ))}
        </ul>
        <div className="panel stack">
          <OrderSummary subtotal={subtotal} deliveryFee={checked.deliveryFee} freeDeliveryFrom={checked.freeDeliveryFrom} />
          {needsChange(lines, checked.maxCopies) ? (
            <>
              <button className="button wide" disabled>
                Tiến hành đặt hàng
              </button>
              <output className="unpaid">
                {whatToChange(lines, checked.maxCopies, phone)}
              </output>
            </>
          ) : (
            <Link className="button wide" to="/dat-hang">
              Tiến hành đặt hàng
            </Link>
          )}
          <p className="muted small">Sách trong giỏ chưa được giữ. Sách chỉ được giữ khi bạn đặt hàng xong.</p>
        </div>
      </div>
    </>
  )
}

function EmptyCart() {
  return (
    <div className="narrow stack">
      <h1>Giỏ hàng đang trống</h1>
      <p>Chọn vài cuốn bạn thích, giỏ hàng sẽ được lưu trên thiết bị này.</p>
      <Link className="button" to="/">
        Xem sách đang bán
      </Link>
    </div>
  )
}

function whatToChange(lines: CartLine[], maxCopies: number, phone?: string) {
  const titles = (found: CartLine[]) => found.map((line) => `“${line.title}”`).join(', ')
  const sold = lines.filter((line) => line.available === 0)
  if (sold.length > 0) return `Xóa ${titles(sold)} khỏi giỏ để đặt hàng.`
  const tooMany = lines.filter((line) => line.available < line.quantity)
  if (tooMany.length > 0) return `Giảm số lượng ${titles(tooMany)} để đặt hàng.`
  return `Mỗi đơn có tối đa ${maxCopies} cuốn. Muốn mua nhiều hơn, hãy liên hệ tiệm${phone ? `: ${formatPhone(phone)}` : ''}.`
}

function Line({ line, onRemove }: { line: CartLine; onRemove: () => void }) {
  const { bookId, title, quantity, available, book } = line
  const change = (copies: number) => setQuantity(bookId, title, copies)
  return (
    <li className={available === 0 ? 'cart-line sold' : 'cart-line'}>
      {book ? <img className="photo" src={book.coverUrl} alt="" /> : <span className="photo" />}
      <div>
        {book && available > 0 ? (
          <Link className="cart-title" to={`/sach/${bookId}`}>
            {title}
          </Link>
        ) : (
          <strong>{title}</strong>
        )}
        {book && (
          <>
            <p className="muted small">{book.author}</p>
            <ConditionBar value={book.condition} />
          </>
        )}
        {available === 0 ? (
          <p className="unpaid">Đã bán. Hãy xóa để tiếp tục.</p>
        ) : (
          <div className="row">
            <fieldset className="quantity" aria-label={`Số lượng ${title}`}>
              <button
                aria-label="Bớt một cuốn"
                disabled={quantity === 1}
                onClick={() => change(Math.min(quantity - 1, available))}
              >
                −
              </button>
              <span aria-live="polite">{quantity}</span>
              <button aria-label="Thêm một cuốn" disabled={quantity >= available} onClick={() => change(quantity + 1)}>
                +
              </button>
            </fieldset>
            {quantity >= available && (
              <span className={quantity > available ? 'unpaid' : 'muted small'}>Chỉ còn {available} cuốn</span>
            )}
          </div>
        )}
        <button className="link small" aria-label={`Xóa khỏi giỏ: ${title}`} onClick={onRemove}>
          Xóa khỏi giỏ
        </button>
      </div>
      {available > 0 && book && <strong className="amount">{formatPrice(book.price * quantity)}</strong>}
    </li>
  )
}

