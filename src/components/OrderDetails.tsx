import type { ReactNode, Ref } from 'react'
import type { components } from '../api/schema.d.ts'
import { formatDateTime, formatPhone } from '../lib/format.ts'
import { orderPaymentMethods } from '../lib/labels.ts'
import { useStore } from '../lib/store.ts'
import { CopyButton } from './CopyButton.tsx'
import { Message } from './Message.tsx'
import { OrderSteps } from './OrderSteps.tsx'
import { OrderSummary } from './OrderSummary.tsx'
import { Page } from './Page.tsx'
import { OrderStatusLabel, PaymentStatusLabel } from './Status.tsx'
import { TransferDetails } from './TransferDetails.tsx'

type OrderDetailsProps = {
  order: components['schemas']['FoundOrder'] & { deliveryNote?: string }
  /** The order was found without signing in, so the server has hidden a part of the personal details. */
  hidden?: boolean
  headingRef?: Ref<HTMLHeadingElement>
  /** The line above the code. */
  above?: ReactNode
}

/** One order as its customer sees it, in order lookup and in the account. */
export function OrderDetails({ order, hidden = false, headingRef, above = 'Đơn hàng' }: OrderDetailsProps) {
  const { phone } = useStore()
  const cancelled = order.status === 'CANCELLED'
  return (
    <Page
      isCode
      above={above}
      title={order.code}
      headingRef={headingRef}
      below={`Đặt lúc ${formatDateTime(order.placedAt)}`}
      width="mid"
    >
      <div className="stack found-order">
        <div className="row stamped">
          <OrderStatusLabel value={order.status} />
          <PaymentStatusLabel value={order.paymentStatus} />
        </div>
        <OrderSteps status={order.status} />
        {cancelled && (
          <Message>
            <strong>Đơn này đã bị hủy.</strong>
            {order.cancelReason && (
              <>
                <br />
                <span className="own-lines">Lý do: {order.cancelReason}</span>
              </>
            )}
            {phone && (
              <>
                <br />
                Nếu cần hỗ trợ, gọi tiệm: <strong>{formatPhone(phone)}</strong>
              </>
            )}
          </Message>
        )}
        {order.status === 'SHIPPED' && order.shippingCode && (
          <section className="box important stack">
            <h2>Đơn đang được giao</h2>
            <dl className="details">
              {order.carrier && (
                <>
                  <dt>Đơn vị vận chuyển</dt>
                  <dd>{order.carrier}</dd>
                </>
              )}
              <dt>Mã vận đơn</dt>
              <dd>
                <strong>{order.shippingCode}</strong>
              </dd>
            </dl>
            <div>
              <CopyButton text={order.shippingCode}>Sao chép mã vận đơn</CopyButton>
            </div>
          </section>
        )}
        {order.bank && (
          <TransferDetails title="Đơn chưa thanh toán" bank={order.bank} total={order.total} code={order.code} />
        )}
        <div className="two-columns">
          <section className="box">
            <h2>Sách đã đặt</h2>
            <OrderSummary
              books={order.items}
              subtotal={order.subtotal}
              deliveryFee={order.deliveryFee}
              freeDeliveryFrom={order.freeDeliveryFrom}
            />
          </section>
          <section className="box">
            <h2>Nhận hàng</h2>
            <dl className="details">
              <dt>Người nhận</dt>
              <dd>{order.recipientName}</dd>
              <dt>Điện thoại</dt>
              <dd>{order.phone}</dd>
              <dt>Địa chỉ</dt>
              <dd>{order.address}</dd>
              {order.deliveryNote && (
                <>
                  <dt>Ghi chú</dt>
                  <dd className="own-lines">{order.deliveryNote}</dd>
                </>
              )}
              <dt>Thanh toán</dt>
              <dd>{orderPaymentMethods[order.paymentMethod]}</dd>
            </dl>
            {hidden && <p className="muted small hidden-note">Một phần thông tin được ẩn để bảo vệ bạn.</p>}
          </section>
        </div>
        {!cancelled && phone && (
          <p>
            Cần đổi hoặc hủy đơn? Gọi tiệm: <strong>{formatPhone(phone)}</strong>
          </p>
        )}
      </div>
    </Page>
  )
}
