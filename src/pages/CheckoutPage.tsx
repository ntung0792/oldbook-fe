import { Navigate, useNavigate } from 'react-router'
import { SelectField, TextAreaField, TextField } from '../components/Field.tsx'
import { Message } from '../components/Message.tsx'
import { OrderSummary } from '../components/OrderSummary.tsx'
import { ApiError } from '../lib/api.ts'
import { needsChange, useCart, useCheckedCart } from '../lib/cart.ts'
import { checkDelivery, provinces, readDelivery, useDelivery } from '../lib/checkout.ts'
import { useSubmit } from '../lib/forms.ts'
import { paymentMethods } from '../lib/labels.ts'
import { errorMessage, fieldMessage } from '../lib/messages.ts'
import { orderedBooks, totalOf } from '../lib/offer.ts'
import { useRestoredScroll } from '../lib/scroll.ts'
import { useStore } from '../lib/store.ts'
import { CheckoutClosed } from './OrderProblems.tsx'

const phoneMessage = 'Nhập số di động Việt Nam gồm 10 chữ số, ví dụ 0900 000 123.'

/** The first step: where to deliver, and how to pay. */
export function CheckoutPage() {
  const store = useStore()
  const navigate = useNavigate()
  const cart = useCart()
  const { checked, lines, error: loadError } = useCheckedCart(cart)
  const { delivery, setDelivery } = useDelivery()
  useRestoredScroll(checked !== undefined)

  const { onSubmit, error } = useSubmit(async (values) => {
    const entered = readDelivery(values)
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
  const message = (field: string, own: Record<string, string>) => fieldMessage(error, field, own)
  const paymentError = message('paymentMethod', { REQUIRED: 'Chọn cách thanh toán.' })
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
          onBlur={(event) => setDelivery(readDelivery(new FormData(event.currentTarget)))}
        >
          {error instanceof ApiError && (
            <Message kind="error">
              <strong>Có {error.fields.length} mục cần sửa trước khi tiếp tục.</strong>
            </Message>
          )}
          {store.mode === 'DEMO' && (
            <Message kind="warning">
              <strong>Đây là đơn thử.</strong> Tiệm sẽ không bán hay giao sách. Đừng nhập tên, số điện thoại hoặc địa
              chỉ thật.
            </Message>
          )}
          <div className="two-columns">
            <TextField
              label="Họ tên người nhận"
              name="recipientName"
              autoComplete="name"
              defaultValue={delivery?.recipientName}
              error={message('recipientName', {
                REQUIRED: 'Nhập họ tên người nhận.',
                LENGTH: 'Họ tên cần từ 2 đến 100 ký tự.',
              })}
            />
            <TextField
              label="Số điện thoại"
              name="phone"
              type="tel"
              autoComplete="tel"
              defaultValue={delivery?.phone}
              hint="Dùng để giao hàng và tra cứu đơn."
              error={message('phone', { INVALID: phoneMessage })}
            />
          </div>
          <div className="two-columns">
            <SelectField
              label="Tỉnh hoặc thành phố"
              name="province"
              defaultValue={delivery?.province ?? ''}
              error={message('province', { REQUIRED: 'Chọn tỉnh hoặc thành phố.' })}
            >
              <option value="">Chọn tỉnh hoặc thành phố</option>
              {provinces.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SelectField>
            <TextField
              label="Phường hoặc xã"
              name="ward"
              placeholder="Ví dụ: Phường Bến Thành"
              defaultValue={delivery?.ward}
              error={message('ward', { REQUIRED: 'Nhập tên phường hoặc xã.', LENGTH: 'Tên phường hoặc xã quá dài.' })}
            />
          </div>
          <TextField
            label="Số nhà, tên đường"
            name="street"
            autoComplete="street-address"
            defaultValue={delivery?.street}
            error={message('street', {
              REQUIRED: 'Nhập số nhà và tên đường.',
              LENGTH: 'Địa chỉ cần từ 5 đến 200 ký tự.',
            })}
          />
          <TextAreaField
            label="Ghi chú giao hàng"
            name="deliveryNote"
            optional
            defaultValue={delivery?.deliveryNote}
            error={message('deliveryNote', { LENGTH: 'Ghi chú có tối đa 500 ký tự.' })}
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
            Tiệm chỉ dùng tên, số điện thoại và địa chỉ để xử lý và giao đơn hàng này.
          </p>
          <button className="button phone-wide">Xem lại đơn hàng</button>
        </form>
        <div className="panel">
          <h2>Đơn hàng</h2>
          <OrderSummary books={books} subtotal={totalOf(books)} deliveryFee={checked.deliveryFee} />
        </div>
      </div>
    </>
  )
}
