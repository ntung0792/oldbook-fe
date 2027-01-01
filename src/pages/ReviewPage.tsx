import { useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import type { components } from '../api/schema.d.ts'
import { LoadingFailed } from '../components/LoadingFailed.tsx'
import { Message } from '../components/Message.tsx'
import { OrderSummary } from '../components/OrderSummary.tsx'
import { Page } from '../components/Page.tsx'
import { api, ApiError } from '../lib/api.ts'
import { needsChange, removeFromCart, useCart, useCheckedCart, type CartEntry, type CartLine } from '../lib/cart.ts'
import { checkDelivery, normalizePhone, useDelivery, type Delivery } from '../lib/checkout.ts'
import { useCustomer, useReturnState } from '../lib/customer.ts'
import { formatPhone } from '../lib/format.ts'
import { useSubmit } from '../lib/forms.ts'
import { paymentMethods, type PaymentMethod } from '../lib/labels.ts'
import { errorMessage } from '../lib/messages.ts'
import { applyChanges, describeChanges, orderedBooks, totalOf, type Offer } from '../lib/offer.ts'
import { useRestoredScroll } from '../lib/scroll.ts'
import { useStoreState } from '../lib/store.ts'
import { BooksUnavailable, CheckoutClosed, OrderLimit } from './OrderProblems.tsx'

/** The second step. It keeps the cart and the details as they were when it opened, so exactly those are ordered. */
export function ReviewPage() {
  const currentCart = useCart()
  const { delivery: currentDelivery } = useDelivery()
  const [cart] = useState(currentCart)
  const [delivery] = useState(currentDelivery)
  const { checked, lines, error, reload } = useCheckedCart(cart)
  const { signedIn } = useCustomer()
  useRestoredScroll(checked !== undefined)

  if (cart.length === 0) return <Navigate to="/gio-hang" replace />
  if (!delivery || checkDelivery(delivery).length > 0) return <Navigate to="/dat-hang" replace />
  if (error !== undefined) {
    return (
      <Page title="Xem lại và đặt hàng">
        <LoadingFailed error={error} onRetry={reload} />
      </Page>
    )
  }
  if (!checked || signedIn === undefined) return null
  if (!checked.checkoutOpen || checked.deliveryFee === undefined) return <CheckoutClosed />
  if (needsChange(lines, checked.maxCopies)) return <Navigate to="/gio-hang" replace />
  return (
    <Review
      cart={cart}
      delivery={delivery}
      lines={lines}
      firstOffer={{
        books: orderedBooks(lines),
        deliveryFee: checked.deliveryFee,
        freeDeliveryFrom: checked.freeDeliveryFrom,
      }}
    />
  )
}

type ReviewProps = { cart: CartEntry[]; delivery: Delivery; lines: CartLine[]; firstOffer: Offer }

function Review({ cart, delivery, lines, firstOffer }: ReviewProps) {
  const { reload: reloadStore } = useStoreState()
  const { setDelivery } = useDelivery()
  // After the session has ended, the customer decides whose order this is. It never becomes a guest order by itself.
  const { signedIn, ended, setSignedIn } = useCustomer()
  const returnState = useReturnState()
  const heading = useRef<HTMLHeadingElement>(null)
  const navigate = useNavigate()
  const [offer, setOffer] = useState(firstOffer)
  const [changes, setChanges] = useState<string[]>([])
  // Sending the same key again never creates a second order.
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const phone = normalizePhone(delivery.phone)

  const { onSubmit, error } = useSubmit(async () => {
    try {
      const order = await api<components['schemas']['PlacedOrder']>('POST', '/orders', {
        ...delivery,
        phone,
        idempotencyKey,
        items: offer.books.map(({ bookId, quantity, price }) => ({ bookId, quantity, price })),
        deliveryFee: offer.deliveryFee,
        forAccount: signedIn,
      })
      await navigate(`/don-hang/${order.code}`, { replace: true })
      removeFromCart(...cart.map((entry) => entry.bookId))
      setDelivery(undefined)
    } catch (e) {
      // The explanation is at the top, but on a phone the button is far below it.
      window.scrollTo(0, 0)
      if (!(e instanceof ApiError)) throw e
      if (e.code === 'PAYMENT_METHOD_UNAVAILABLE') reloadStore()
      if (e.code !== 'PRICE_CHANGED') throw e
      const changed = applyChanges(offer, e.details)
      setChanges(describeChanges(offer, changed))
      setOffer(changed)
    }
  })

  const code = error instanceof ApiError ? error.code : undefined
  if (error instanceof ApiError && code === 'BOOK_UNAVAILABLE') {
    return <BooksUnavailable lines={lines} books={error.details.books ?? []} />
  }
  if (code === 'CHECKOUT_CLOSED') return <CheckoutClosed />
  if (code === 'TOO_MANY_ORDERS' || code === 'TOO_MANY_NEW_ORDERS') return <OrderLimit code={code} />

  function orderAsGuest() {
    setSignedIn(false)
    // The button is gone now, so continue at the top.
    heading.current?.focus()
  }

  const edit = (what: string) => (
    <Link to="/dat-hang" aria-label={`Sửa ${what}`}>
      Sửa
    </Link>
  )
  return (
    <Page above="Bước 2 trên 2" title="Xem lại và đặt hàng" headingRef={heading}>
      <div className="with-side">
        <div className="stack">
          {ended && (
            <>
              <Message kind="error">
                <strong>Phiên đăng nhập đã kết thúc, đơn hàng chưa được tạo.</strong>
                <br />
                Đăng nhập lại để lưu đơn vào tài khoản, hoặc đặt hàng không cần tài khoản.
              </Message>
              <div className="row">
                <Link className="button small" to="/dang-nhap" state={returnState}>
                  Đăng nhập lại
                </Link>
                <button className="button outline small" onClick={orderAsGuest}>
                  Đặt không cần tài khoản
                </button>
              </div>
            </>
          )}
          {error !== undefined && code !== 'SIGN_IN_REQUIRED' && <Message kind="error">{errorMessage(error)}</Message>}
          {error === undefined && changes.length > 0 && (
            <Message kind="warning" announce>
              <strong>Giá đã thay đổi, đơn hàng chưa được tạo.</strong>
              <br />
              {changes.join(' ')} Hãy xem lại tổng cộng trước khi đặt.
            </Message>
          )}
          <section className="box">
            <div className="row between">
              <h2>Nhận hàng</h2>
              {edit('thông tin nhận hàng')}
            </div>
            <dl className="details">
              <dt>Người nhận</dt>
              <dd>{delivery.recipientName}</dd>
              <dt>Điện thoại</dt>
              <dd>{formatPhone(phone)}</dd>
              {delivery.email && (
                <>
                  <dt>Email</dt>
                  <dd>{delivery.email}</dd>
                </>
              )}
              <dt>Địa chỉ</dt>
              <dd>
                {delivery.street}, {delivery.ward}, {delivery.province}
              </dd>
              {delivery.deliveryNote && (
                <>
                  <dt>Ghi chú</dt>
                  <dd className="own-lines">{delivery.deliveryNote}</dd>
                </>
              )}
            </dl>
          </section>
          <section className="box">
            <div className="row between">
              <h2>Thanh toán</h2>
              {edit('cách thanh toán')}
            </div>
            <p>{paymentMethods[delivery.paymentMethod as PaymentMethod]}</p>
          </section>
        </div>
        <form className="bill stack" onSubmit={onSubmit}>
          <h2>Đơn hàng</h2>
          <OrderSummary
            books={offer.books}
            subtotal={totalOf(offer.books)}
            deliveryFee={offer.deliveryFee}
            freeDeliveryFrom={offer.freeDeliveryFrom}
          />
          <button className="button wide" disabled={ended}>
            {changes.length > 0 ? 'Đồng ý giá mới và đặt hàng' : 'Đặt hàng'}
          </button>
          <Link className="button outline wide" to="/dat-hang">
            Quay lại
          </Link>
        </form>
      </div>
    </Page>
  )
}
