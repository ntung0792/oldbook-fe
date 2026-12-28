import { provinces, type Recipient } from '../lib/checkout.ts'
import { fieldMessage } from '../lib/messages.ts'
import { SelectField, TextAreaField, TextField } from './Field.tsx'

type DeliveryFieldsProps = {
  /** The values to start with. */
  values?: Recipient
  error: unknown
  phoneHint: string
  /** Shows the field for the email address. */
  withEmail: boolean
  emailHint?: string
  /** Lets the browser suggest the customer's own details. */
  suggest?: boolean
}

/** Where to deliver an order. Used at checkout and when the owner corrects an order. */
export function DeliveryFields(props: DeliveryFieldsProps) {
  const { values, error, phoneHint, withEmail, emailHint, suggest = false } = props
  const message = (field: string, own: Record<string, string>) => fieldMessage(error, field, own)
  return (
    <>
      <div className="two-columns">
        <TextField
          label="Họ tên người nhận"
          name="recipientName"
          autoComplete={suggest ? 'name' : 'off'}
          defaultValue={values?.recipientName}
          error={message('recipientName', {
            REQUIRED: 'Nhập họ tên người nhận.',
            LENGTH: 'Họ tên cần từ 2 đến 100 ký tự.',
          })}
        />
        <TextField
          label="Số điện thoại"
          name="phone"
          type="tel"
          autoComplete={suggest ? 'tel' : 'off'}
          defaultValue={values?.phone}
          hint={phoneHint}
          error={message('phone', { INVALID: 'Nhập số di động Việt Nam gồm 10 chữ số, ví dụ 0900 000 123.' })}
        />
      </div>
      {withEmail && (
        <TextField
          label="Email"
          name="email"
          type="email"
          optional
          autoComplete={suggest ? 'email' : 'off'}
          placeholder="Ví dụ: ten@example.com"
          defaultValue={values?.email}
          hint={emailHint}
          error={message('email', { INVALID: 'Email chưa đúng. Hãy sửa hoặc để trống.', LENGTH: 'Email chưa đúng. Hãy sửa hoặc để trống.' })}
        />
      )}
      <div className="two-columns">
        <SelectField
          label="Tỉnh hoặc thành phố"
          name="province"
          defaultValue={values?.province ?? ''}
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
          defaultValue={values?.ward}
          error={message('ward', { REQUIRED: 'Nhập tên phường hoặc xã.', LENGTH: 'Tên phường hoặc xã quá dài.' })}
        />
      </div>
      <TextField
        label="Số nhà, tên đường"
        name="street"
        autoComplete={suggest ? 'street-address' : 'off'}
        defaultValue={values?.street}
        error={message('street', {
          REQUIRED: 'Nhập số nhà và tên đường.',
          LENGTH: 'Địa chỉ cần từ 5 đến 200 ký tự.',
        })}
      />
      <TextAreaField
        label="Ghi chú giao hàng"
        name="deliveryNote"
        optional
        defaultValue={values?.deliveryNote}
        error={message('deliveryNote', { LENGTH: 'Ghi chú có tối đa 500 ký tự.' })}
      />
    </>
  )
}
