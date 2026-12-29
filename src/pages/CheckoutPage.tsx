import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import type { components } from '../api/schema.d.ts'
import { DeliveryFields } from '../components/DeliveryFields.tsx'
import { Message } from '../components/Message.tsx'
import { OrderSummary } from '../components/OrderSummary.tsx'
import { ApiError } from '../lib/api.ts'
import { needsChange, useCart, useCheckedCart } from '../lib/cart.ts'
import { checkDelivery, fillIn, readDelivery, useDelivery } from '../lib/checkout.ts'
import { useCustomer, useReturnState } from '../lib/customer.ts'
import { useSubmit } from '../lib/forms.ts'
import { paymentMethods } from '../lib/labels.ts'
import { errorMessage, fieldMessage } from '../lib/messages.ts'
import { orderedBooks, totalOf } from '../lib/offer.ts'
import { useRestoredScroll } from '../lib/scroll.ts'
import { useStore, useStoreState } from '../lib/store.ts'
import { useApi } from '../lib/useApi.ts'
import { CheckoutClosed } from './OrderProblems.tsx'

type Account = components['schemas']['Account']

/** The first step: where to deliver, and how to pay. */
export function CheckoutPage() {
  const { signedIn } = useCustomer()
  const { reload } = useStoreState()
  // The tab may have been open for days. Since then, the owner may have turned on emails or a payment method.
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- only once, when the page opens
  useEffect(reload, [])
  if (signedIn === undefined) return null
  return signedIn ? <CustomerCheckout /> : <Checkout />
}

/** Waits for the account, so the form opens with everything filled in. Without an answer it opens empty. */
function CustomerCheckout() {
  const { data, error } = useApi<Account>('/customer/account')
  return data || error !== undefined ? <Checkout account={data} /> : null
}

function Checkout({ account }: { account?: Account }) {
  const store = useStore()
  const navigate = useNavigate()
  const { signedIn } = useCustomer()
  const cart = useCart()
  const { checked, lines, error: loadError } = useCheckedCart(cart)
  const { delivery: entered, setDelivery } = useDelivery()
  // The fields keep their own text after this.
  const [delivery] = useState(() => (account ? fillIn(entered, account) : entered))
  useRestoredScroll(checked !== undefined)

  const read = (values: FormData) => {
    const entered = readDelivery(values)
    // Empty means that the customer wants no emails. Without the field, nobody was asked.
    const asked = account && values.has('email')
    return asked ? entered : { ...entered, email: entered.email || undefined }
  }
  const { onSubmit, error } = useSubmit(async (values) => {
    const entered = read(values)
    setDelivery(entered)
    const errors = checkDelivery(entered)
    if (errors.length > 0) throw new ApiError(400, 'INVALID_INPUT', errors)
    await navigate('/dat-hang/xem-lai')
  })

  if (cart.length === 0) return <Navigate to="/gio-hang" replace />
  if (loadError !== undefined) return <Message kind="error">{errorMessage(loadError)}</Message>
  if (!checked) return null
  if (!checked.checkoutOpen) return <CheckoutClosed />
  if (needsChange(lines, checked.maxCopies)) return <Navigate to="/gio-hang" replace />

  const books = orderedBooks(lines)
  const paymentError = fieldMessage(error, 'paymentMethod', { REQUIRED: 'Chọn cách thanh toán.' })
  return (
    <>
      <p className="muted">Bước 1 trên 2</p>
      <h1>Thông tin nhận hàng</h1>
      <div className="with-side">
        {/* Leaving a field remembers everything, so nothing is lost when the customer looks at the cart again. */}
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the fields do the interacting */}
        <form
          className="stack checkout"
          noValidate
          onSubmit={onSubmit}
          onBlur={(event) => setDelivery(read(new FormData(event.currentTarget)))}
        >
          {error instanceof ApiError && (
            <Message kind="error">
              <strong>Có {error.fields.length} mục cần sửa trước khi tiếp tục.</strong>
            </Message>
          )}
          {account ? (
            <Message>
              Đã điền sẵn từ tài khoản <strong>{account.name}</strong>. Thay đổi ở đây chỉ dùng cho đơn này.
            </Message>
          ) : (
            !signedIn && <SignInOffer />
          )}
          <DeliveryFields
            values={delivery}
            error={error}
            phoneHint="Dùng để giao hàng và tra cứu đơn."
            withEmail={store.emailsOn}
            emailHint="Tiệm gửi mã đơn và báo khi đơn được xác nhận, được giao hoặc bị hủy."
            suggest
          />
          <fieldset
            className="payment-methods"
            role="radiogroup"
            tabIndex={-1}
            aria-invalid={paymentError ? true : undefined}
            aria-describedby={paymentError ? 'payment-error' : undefined}
          >
            <legend>Cách thanh toán</legend>
            {store.paymentMethods.map((method) => (
              <label key={method} className="choice">
                <input
                  type="radio"
                  name="paymentMethod"
                  value={method}
                  defaultChecked={delivery?.paymentMethod === method || store.paymentMethods.length === 1}
                />
                <span>
                  {paymentMethods[method]}
                  {method === 'BANK_TRANSFER' && <small>Thông tin tài khoản hiện ra sau khi bạn đặt hàng.</small>}
                </span>
              </label>
            ))}
            {paymentError && (
              <p id="payment-error" className="field-error">
                {paymentError}
              </p>
            )}
          </fieldset>
          <p className="muted small">
            Tiệm chỉ dùng tên, số điện thoại{store.emailsOn && ', email'} và địa chỉ để xử lý và giao đơn hàng này.
          </p>
          <div className="row">
            <button className="button phone-wide">Đặt hàng</button>
            <Link className="button outline phone-wide" to="/gio-hang">
              Quay lại
            </Link>
          </div>
        </form>
        <div className="panel">
          <h2>Đơn hàng</h2>
          <OrderSummary
            books={books}
            subtotal={totalOf(books)}
            deliveryFee={checked.deliveryFee}
            freeDeliveryFrom={checked.freeDeliveryFrom}
          />
        </div>
      </div>
    </>
  )
}

function SignInOffer() {
  const returnState = useReturnState()
  return (
    <Message>
      Đã có tài khoản?{' '}
      <Link to="/dang-nhap" state={returnState}>
        Đăng nhập
      </Link>{' '}
      để điền sẵn thông tin. Bạn cũng có thể đặt hàng không cần tài khoản.
    </Message>
  )
}
