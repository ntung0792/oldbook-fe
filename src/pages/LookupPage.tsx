import { useEffect, useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import type { components } from '../api/schema.d.ts'
import { BackHome } from '../components/BackHome.tsx'
import { Dialog } from '../components/Dialog.tsx'
import { TextField } from '../components/Field.tsx'
import { Message } from '../components/Message.tsx'
import { OrderDetails } from '../components/OrderDetails.tsx'
import { Page } from '../components/Page.tsx'
import { api, ApiError } from '../lib/api.ts'
import { useCustomer } from '../lib/customer.ts'
import { formatPhone } from '../lib/format.ts'
import { invalidField, useSubmit } from '../lib/forms.ts'
import { errorMessage, fieldMessage } from '../lib/messages.ts'
import { useStore } from '../lib/store.ts'
import { useApi } from '../lib/useApi.ts'

type FoundOrder = components['schemas']['FoundOrder']

/**
 * Emails link to /tra-cuu#CODE, which works as if the customer had entered the code. Browsers do not send the part
 * after # to the server, so the code never appears in its logs.
 */
export function LookupPage() {
  const { key, hash } = useLocation()
  // Choosing "Tra cứu đơn" in the menu while an order is shown starts again with an empty form.
  return <Lookup key={key + hash} linkedCode={cleanCode(hash.slice(1))} />
}

const cleanCode = (entered: string) => entered.trim().toUpperCase()

function Lookup({ linkedCode }: { linkedCode: string }) {
  const { signedIn } = useCustomer()
  // Empty until there is a code to look up.
  const [code, setCode] = useState(linkedCode)
  const [order, setOrder] = useState<FoundOrder>()
  if (order) return <Result order={order} />

  const phoneDialog = <PhoneDialog code={code} onFound={setOrder} onClose={() => setCode('')} />
  return (
    <>
      <CodeForm linkedCode={linkedCode} onCode={setCode} />
      {code && signedIn === true && <OwnOrder code={code} otherwise={phoneDialog} />}
      {code && signedIn === false && phoneDialog}
    </>
  )
}

function CodeForm({ linkedCode, onCode }: { linkedCode: string; onCode: (code: string) => void }) {
  const { phone } = useStore()
  const [error, setError] = useState<unknown>()
  const input = useRef<HTMLInputElement>(null)

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = cleanCode(input.current?.value ?? '')
    setError(code ? undefined : invalidField('code', 'REQUIRED'))
    if (code) onCode(code)
    else input.current?.focus()
  }

  return (
    <Page above={<BackHome />} title="Tra cứu đơn hàng" width="slim">
      <form className="stack lookup" onSubmit={onSubmit}>
        <p>Nhập mã đơn hàng để xem tình trạng đơn.</p>
        <TextField
          ref={input}
          label="Mã đơn hàng"
          name="code"
          defaultValue={linkedCode}
          placeholder="Ví dụ: 7KQ4M9XT"
          maxLength={100}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          error={fieldMessage(error, 'code')}
        />
        <button className="button phone-wide">Tra cứu</button>
        {phone && (
          <p className="muted">
            Mất mã đơn hàng? Gọi tiệm: <strong>{formatPhone(phone)}</strong>
          </p>
        )}
      </form>
    </Page>
  )
}

/** Opens the order in the account of the signed-in customer. For any other order, it shows `otherwise`. */
function OwnOrder({ code, otherwise }: { code: string; otherwise: ReactNode }) {
  const path = encodeURIComponent(code)
  const { data, error } = useApi(`/customer/orders/${path}`)
  if (data) return <Navigate to={`/tai-khoan/don-hang/${path}`} replace />
  return error === undefined ? null : otherwise
}

type PhoneDialogProps = {
  code: string
  onFound: (order: FoundOrder) => void
  onClose: () => void
}

/** The phone number shows that the visitor is the customer. The server refuses a code alone. */
function PhoneDialog({ code, onFound, onClose }: PhoneDialogProps) {
  const { onSubmit, error } = useSubmit(async (values) => {
    const phone = String(values.get('phone')).trim()
    if (!phone) throw invalidField('phone', 'REQUIRED')
    onFound(await api<FoundOrder>('POST', '/orders/lookup', { code, phone }))
  })
  const blocked = error instanceof ApiError && error.code === 'TOO_MANY_ATTEMPTS'

  return (
    <Dialog title="Nhập số điện thoại" onClose={onClose}>
      <form className="stack" onSubmit={onSubmit}>
        <p>
          Để xem đơn <strong>{code}</strong>, hãy nhập số điện thoại đã dùng khi đặt.
        </p>
        <LookupProblem error={error} />
        <TextField
          label="Số điện thoại"
          name="phone"
          type="tel"
          placeholder="Ví dụ: 0900 000 123"
          maxLength={100}
          autoComplete="tel"
          disabled={blocked}
          error={fieldMessage(error, 'phone')}
        />
        <div className="row">
          <button className="button" disabled={blocked}>
            Xem đơn hàng
          </button>
          <button type="button" className="button outline" onClick={onClose}>
            Quay lại
          </button>
        </div>
      </form>
    </Dialog>
  )
}

function LookupProblem({ error }: { error: unknown }) {
  // A missing phone number is explained next to the field.
  if (error === undefined || (error instanceof ApiError && error.fields.length > 0)) return null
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
        <strong>Số điện thoại hoặc mã đơn hàng không đúng.</strong>
        <br />
        Hãy kiểm tra lại cả hai.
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

  return <OrderDetails order={order} hidden headingRef={heading} />
}
