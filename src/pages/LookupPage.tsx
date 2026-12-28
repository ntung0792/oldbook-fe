import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import type { components } from '../api/schema.d.ts'
import { TextField } from '../components/Field.tsx'
import { Message } from '../components/Message.tsx'
import { OrderDetails } from '../components/OrderDetails.tsx'
import { api, ApiError } from '../lib/api.ts'
import { formatPhone } from '../lib/format.ts'
import { useSubmit } from '../lib/forms.ts'
import { errorMessage, fieldMessage } from '../lib/messages.ts'
import { useStore } from '../lib/store.ts'
import { useApi } from '../lib/useApi.ts'

type FoundOrder = components['schemas']['FoundOrder']

/**
 * Emails link to /tra-cuu#CODE, which opens the order directly. Browsers do not send the part after # to the server,
 * so the code never appears in its logs.
 */
export function LookupPage() {
  const { key, hash } = useLocation()
  const code = hash.slice(1)
  // Choosing "Tra cứu đơn" in the menu while an order is shown starts again with an empty form.
  return code ? <LinkedOrder key={key + code} code={code} /> : <Lookup key={key} />
}

function LinkedOrder({ code }: { code: string }) {
  const { data: order, error } = useApi<FoundOrder>('/orders/lookup', { code })
  if (order) return <Result order={order} />
  // The customer can correct the code or try again.
  if (error !== undefined) return <Lookup code={code} linkError={error} />
  return null
}

type LookupProps = {
  /** The code and the problem of a link that did not work. */
  code?: string
  linkError?: unknown
}

function Lookup(link: LookupProps) {
  const [order, setOrder] = useState<FoundOrder>()
  return order ? <Result order={order} /> : <LookupForm {...link} onFound={setOrder} />
}

function LookupForm({ code, linkError, onFound }: LookupProps & { onFound: (order: FoundOrder) => void }) {
  const { phone } = useStore()
  const form = useSubmit(async (values) => {
    onFound(await api<FoundOrder>('POST', '/orders/lookup', Object.fromEntries(values)))
  })
  const error = form.error ?? linkError
  const blocked = error instanceof ApiError && error.code === 'TOO_MANY_ATTEMPTS'

  return (
    <form className="narrow stack lookup" onSubmit={form.onSubmit}>
      <h1>Tra cứu đơn hàng</h1>
      <p>Nhập mã đơn hàng để xem tình trạng đơn.</p>
      <LookupProblem error={error} />
      <TextField
        label="Mã đơn hàng"
        name="code"
        defaultValue={code}
        placeholder="Ví dụ: 7KQ4M9XT"
        maxLength={100}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        disabled={blocked}
        error={fieldMessage(error, 'code')}
      />
      <TextField
        label="Số điện thoại"
        name="phone"
        optional
        hint="Nhập số đã dùng khi đặt nếu bạn muốn xem cả thông tin nhận hàng."
        type="tel"
        placeholder="Ví dụ: 0900 000 123"
        maxLength={100}
        autoComplete="tel"
        disabled={blocked}
        error={fieldMessage(error, 'phone')}
      />
      <button className="button phone-wide" disabled={blocked}>
        Tra cứu
      </button>
      {phone && (
        <p className="muted">
          Mất mã đơn hàng? Gọi tiệm: <strong>{formatPhone(phone)}</strong>
        </p>
      )}
    </form>
  )
}

function LookupProblem({ error }: { error: unknown }) {
  if (error === undefined) return null
  const code = error instanceof ApiError ? error.code : undefined
  if (code === 'TOO_MANY_ATTEMPTS') {
    return (
      <Message kind="warning" announce>
        <strong>Bạn đã thử quá nhiều lần.</strong>
        <br />
        Vui lòng thử lại sau 15 phút, hoặc liên hệ tiệm.
      </Message>
    )
  }
  if (code === 'NOT_FOUND') {
    return (
      <Message kind="error">
        <strong>Không tìm thấy đơn hàng khớp với thông tin này.</strong>
        <br />
        Hãy kiểm tra lại mã đơn hàng, và số điện thoại nếu bạn đã nhập.
      </Message>
    )
  }
  return (
    <Message kind="error">
      <strong>{errorMessage(error)}</strong>
    </Message>
  )
}

function Result({ order }: { order: FoundOrder }) {
  const heading = useRef<HTMLHeadingElement>(null)

  // The form is gone, so continue at the top of the order. Screen readers then read its code.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="medium stack found-order">
      <OrderDetails order={order} hidden headingRef={heading} />
    </div>
  )
}
