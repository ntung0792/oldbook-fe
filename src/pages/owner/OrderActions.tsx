import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Dialog } from '../../components/Dialog.tsx'
import { TextAreaField } from '../../components/Field.tsx'
import { Message } from '../../components/Message.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { readText } from '../../lib/checkout.ts'
import { formatPrice } from '../../lib/format.ts'
import { invalidField, useSubmit } from '../../lib/forms.ts'
import type { OrderStatus } from '../../lib/labels.ts'
import { errorMessage, fieldMessage } from '../../lib/messages.ts'
import { isOutdated, type OwnerOrder, type SaveOrder } from './order.ts'
import { readShipping, ShippingFields, useCustomerEmail } from './Shipping.tsx'

type OrderActionsProps = { order: OwnerOrder; save: SaveOrder }

const titles: Partial<Record<OrderStatus, string>> = { COMPLETED: 'Đơn đã hoàn thành', CANCELLED: 'Đơn đã hủy' }

/** What the owner can do next. The server checks the same rules again. */
export function OrderActions({ order, save }: OrderActionsProps) {
  const [asking, setAsking] = useState<OrderStatus>()
  const [error, setError] = useState<unknown>()
  const heading = useRef<HTMLHeadingElement>(null)
  const { status, paymentStatus } = order

  // The pressed button is often gone after a change, so the focus moves to the new next step.
  const state = `${status} ${paymentStatus}`
  const lastState = useRef(state)
  useEffect(() => {
    if (lastState.current === state) return
    lastState.current = state
    heading.current?.focus({ preventScroll: true })
  }, [state])

  async function setPaid(paid: boolean) {
    setError(undefined)
    try {
      await save('payment', { paymentStatus: paid ? 'PAID' : 'UNPAID' })
    } catch (e) {
      if (!isOutdated(e)) setError(e)
    }
  }

  return (
    <section className="panel stack order-actions">
      <h2 ref={heading} tabIndex={-1}>
        {titles[status] ?? 'Việc cần làm'}
      </h2>
      {error !== undefined && <Message kind="error">{errorMessage(error)}</Message>}
      <NextStep order={order} ask={setAsking} setPaid={setPaid} />
      {asking && <StatusDialog order={order} next={asking} save={save} onClose={() => setAsking(undefined)} />}
    </section>
  )
}

type NextStepProps = { order: OwnerOrder; ask: (next: OrderStatus) => void; setPaid: (paid: boolean) => void }

function NextStep({ order, ask, setPaid }: NextStepProps) {
  const paid = order.paymentStatus === 'PAID'
  const bank = order.paymentMethod === 'BANK_TRANSFER'
  const total = formatPrice(order.total)

  const markPaid = (style = '') => (
    <button className={`button wide ${style}`} onClick={() => setPaid(true)}>
      Đánh dấu đã thanh toán
    </button>
  )
  const undoPaid = (
    <button className="link undo" onClick={() => setPaid(false)}>
      Đổi lại thành chưa thanh toán
    </button>
  )
  const cancel = (label: string) => (
    <button className="button danger outline wide" onClick={() => ask('CANCELLED')}>
      {label}
    </button>
  )

  switch (order.status) {
    case 'NEW': {
      const waiting = bank && !paid
      return (
        <>
          {waiting && <p>Kiểm tra tài khoản ngân hàng. Khi đã nhận đủ {total}, đánh dấu đã thanh toán.</p>}
          {bank && paid && <p>Đã nhận tiền. Bạn có thể xác nhận đơn.</p>}
          {!bank && <p>Kiểm tra thông tin nhận hàng, gọi khách nếu cần, rồi xác nhận đơn.</p>}
          {waiting && markPaid()}
          <button
            className="button wide"
            disabled={waiting}
            aria-describedby={waiting ? 'payment-first' : undefined}
            onClick={() => ask('CONFIRMED')}
          >
            Xác nhận đơn
          </button>
          {waiting && (
            <p id="payment-first" className="muted small">
              Đơn chuyển khoản cần thanh toán trước khi xác nhận.
            </p>
          )}
          {!waiting && (paid ? undoPaid : markPaid('outline'))}
          {cancel('Hủy đơn')}
        </>
      )
    }
    case 'CONFIRMED':
      return (
        <>
          <p>Đóng gói và gửi sách, rồi chuyển đơn sang Đang giao.</p>
          <button className="button wide" onClick={() => ask('SHIPPED')}>
            Chuyển sang Đang giao
          </button>
          {!paid && markPaid('outline')}
          {paid && !bank && undoPaid}
          {cancel('Hủy đơn')}
        </>
      )
    case 'SHIPPED':
      return (
        <>
          {!paid && <p>Khi đã nhận {total} tiền mặt, đánh dấu đã thanh toán.</p>}
          {paid && !bank && <p>Khách đã nhận sách và đã thanh toán.</p>}
          {paid && bank && <p>Đơn đã thanh toán. Khi khách nhận được sách, hoàn thành đơn.</p>}
          {!paid && markPaid()}
          <button
            className="button wide"
            disabled={!paid}
            aria-describedby={paid ? undefined : 'payment-first'}
            onClick={() => ask('COMPLETED')}
          >
            Hoàn thành đơn
          </button>
          {!paid && (
            <p id="payment-first" className="muted small">
              Đơn cần thanh toán trước khi hoàn thành.
            </p>
          )}
          {paid && !bank && undoPaid}
          {cancel('Giao không thành công')}
        </>
      )
    case 'COMPLETED':
      return <p>Không cần làm gì thêm. Bạn vẫn có thể sửa ghi chú riêng.</p>
    case 'CANCELLED': {
      // After a failed delivery, the owner may have kept the copies out of stock.
      const returned = !order.events.some((event) => event.type === 'SHIPPED')
      return (
        <>
          {order.cancelReason && (
            <p className="own-lines">
              <strong>Lý do:</strong> {order.cancelReason}
            </p>
          )}
          <p>{returned && 'Sách đã trở lại kho. '}Bạn vẫn có thể sửa ghi chú riêng.</p>
        </>
      )
    }
  }
}

/** The customer has to know why, so an order is never cancelled without a reason. */
function readCancelReason(values: FormData) {
  const cancelReason = readText(values, 'cancelReason')
  if (!cancelReason) throw invalidField('cancelReason', 'REQUIRED')
  return { cancelReason }
}

type StatusDialogProps = { order: OwnerOrder; next: OrderStatus; save: SaveOrder; onClose: () => void }

/** Asks before a change of status, because none of them can be undone. */
function StatusDialog({ order, next, save, onClose }: StatusDialogProps) {
  const { onSubmit, error } = useSubmit(async (values) => {
    const shipping = next === 'SHIPPED' ? readShipping(values) : {}
    const cancellation = next === 'CANCELLED' ? readCancelReason(values) : {}
    const returnToStock = values.has('returnToStock') ? values.get('returnToStock') === 'yes' : undefined
    try {
      await save('status', { status: next, returnToStock, ...shipping, ...cancellation })
      onClose()
    } catch (e) {
      if (isOutdated(e)) onClose()
      throw e
    }
  })
  const form = useRef<HTMLFormElement>(null)
  // Otherwise the focus would start on the button that cannot be undone.
  useEffect(() => form.current?.querySelector<HTMLElement>('input, textarea, [type=button]')?.focus(), [])

  const email = useCustomerEmail(order)
  const copies = order.items.reduce((sum, item) => sum + item.quantity, 0)
  const cancelling = next === 'CANCELLED'
  const { title, text, confirm, keep } = describe(order, next, copies)

  return (
    <Dialog title={title} onClose={onClose}>
      <form ref={form} className="stack" onSubmit={onSubmit}>
        <p>{text} Không thể hoàn tác.</p>
        {next === 'SHIPPED' && (
          <>
            <ShippingFields error={error} />
            <p className="muted small own-lines">
              {email ? `Khách sẽ nhận email có mã này tại ${email}.` : 'Khách xem mã này khi tra cứu đơn.'}
            </p>
          </>
        )}
        {cancelling && (
          <TextAreaField
            label="Lý do hủy"
            name="cancelReason"
            placeholder="Ví dụ: Sách bị hỏng khi đóng gói"
            hint={email ? `Khách sẽ nhận email có lý do này tại ${email}.` : 'Khách xem lý do này khi tra cứu đơn.'}
            error={fieldMessage(error, 'cancelReason', {
              REQUIRED: 'Nhập lý do hủy đơn.',
              LENGTH: 'Lý do có tối đa 300 ký tự.',
            })}
          />
        )}
        {cancelling && order.status === 'SHIPPED' && <ReturnChoice copies={copies} />}
        {cancelling && order.paymentStatus === 'PAID' && (
          <Message kind="warning">
            <strong>Khách đã thanh toán {formatPrice(order.total)}.</strong>
            <br />
            Bạn cần tự hoàn tiền cho khách ngoài hệ thống.
          </Message>
        )}
        <OtherProblem error={error} />
        <div className="row">
          <button className={cancelling ? 'button danger' : 'button'}>{confirm}</button>
          <button type="button" className="button outline" onClick={onClose}>
            {keep}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

type Description = { title: string; text: ReactNode; confirm: string; keep: string }

function describe({ code, status }: OwnerOrder, next: OrderStatus, copies: number): Description {
  if (next === 'CONFIRMED') {
    return { title: `Xác nhận đơn ${code}?`, text: 'Khách sẽ thấy đơn đã được xác nhận.', confirm: 'Xác nhận đơn', keep: 'Quay lại' }
  }
  if (next === 'SHIPPED') {
    return {
      title: 'Chuyển sang Đang giao?',
      text: `Sau đó bạn không thể sửa thông tin nhận hàng của đơn ${code}.`,
      confirm: 'Chuyển sang Đang giao',
      keep: 'Quay lại',
    }
  }
  if (next === 'COMPLETED') {
    return { title: `Hoàn thành đơn ${code}?`, text: 'Khách đã nhận sách và đã thanh toán.', confirm: 'Hoàn thành đơn', keep: 'Quay lại' }
  }
  if (status === 'SHIPPED') {
    return { title: 'Giao không thành công?', text: `Đơn ${code} sẽ bị hủy.`, confirm: 'Hủy đơn', keep: 'Quay lại' }
  }
  return { title: `Hủy đơn ${code}?`, text: `${copies} cuốn sách sẽ trở lại kho.`, confirm: 'Hủy đơn', keep: 'Giữ đơn' }
}

function ReturnChoice({ copies }: { copies: number }) {
  return (
    <>
      <fieldset>
        <legend>{copies} cuốn sách trong đơn</legend>
        <label className="choice">
          <input type="radio" name="returnToStock" value="yes" defaultChecked />
          Đã nhận lại đủ, đưa trở lại kho
        </label>
        <label className="choice">
          <input type="radio" name="returnToStock" value="no" />
          Không đưa trở lại kho
        </label>
      </fieldset>
      <p className="muted small">
        Nếu chỉ nhận lại một phần, chọn “Không đưa trở lại kho” rồi sửa số lượng từng cuốn.
      </p>
    </>
  )
}
