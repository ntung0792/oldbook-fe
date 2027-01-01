import { Link } from 'react-router'
import { Message } from '../components/Message.tsx'
import { Page } from '../components/Page.tsx'
import type { ErrorDetails } from '../lib/api.ts'
import type { CartLine } from '../lib/cart.ts'
import { formatPhone } from '../lib/format.ts'
import { useStore } from '../lib/store.ts'

/** Shown while the store has not set a delivery fee. */
export function CheckoutClosed() {
  const { phone } = useStore()
  return (
    <Page title="Tạm chưa nhận đơn" width="slim">
      <div className="stack">
        <Message kind="warning" announce>
          Tiệm đang hoàn tất cài đặt giao hàng nên chưa thể nhận đơn. Giỏ hàng của bạn vẫn được giữ trên thiết bị này.
        </Message>
        {phone && (
          <p>
            Cần hỗ trợ, vui lòng gọi <strong>{formatPhone(phone)}</strong>.
          </p>
        )}
      </div>
    </Page>
  )
}

const limits = {
  TOO_MANY_NEW_ORDERS:
    'Số điện thoại này đang có 3 đơn chờ xác nhận. Vui lòng chờ tiệm xác nhận, hoặc liên hệ để được hỗ trợ.',
  TOO_MANY_ORDERS: 'Bạn đã đặt 5 đơn trong một giờ qua. Vui lòng thử lại sau, hoặc liên hệ để được hỗ trợ.',
}

export function OrderLimit({ code }: { code: keyof typeof limits }) {
  const { phone } = useStore()
  return (
    <Page title="Chưa thể đặt thêm đơn" width="slim">
      <div className="stack">
        <Message kind="warning" announce>
          {limits[code]}
        </Message>
        {phone && (
          <p>
            Điện thoại: <strong>{formatPhone(phone)}</strong>
          </p>
        )}
        <Link className="button outline" to="/gio-hang">
          Xem lại giỏ hàng
        </Link>
      </div>
    </Page>
  )
}

type BooksUnavailableProps = { lines: CartLine[]; books: NonNullable<ErrorDetails['books']> }

/** Somebody else bought the last copies a moment earlier. */
export function BooksUnavailable({ lines, books }: BooksUnavailableProps) {
  const found = books.flatMap(({ bookId, available }) =>
    lines.filter((line) => line.bookId === bookId).map((line) => ({ ...line, available })),
  )
  return (
    <Page title="Chưa đặt được đơn hàng" width="slim">
      <div className="stack">
        <Message kind="error">
          {found.map(({ bookId, title, available }) => (
            <p key={bookId}>
              <strong>{available === 0 ? `“${title}” vừa được người khác mua.` : `“${title}” chỉ còn ${available} cuốn.`}</strong>
            </p>
          ))}
          Đơn hàng chưa được tạo. Thông tin nhận hàng của bạn vẫn được giữ.
        </Message>
        <ul className="cart-lines">
          {found.map(({ bookId, title, available, book }) => (
            <li key={bookId} className={available === 0 ? 'cart-line sold' : 'cart-line'}>
              <img className="photo" src={book?.coverUrl} alt="" />
              <div>
                <strong className="cart-title">{title}</strong>
                <p className="muted author">{book?.author}</p>
                <p className="problem">{available === 0 ? 'Đã bán' : `Chỉ còn ${available} cuốn`}</p>
              </div>
            </li>
          ))}
        </ul>
        <Link className="button phone-wide" to="/gio-hang">
          Xem lại giỏ hàng
        </Link>
      </div>
    </Page>
  )
}
