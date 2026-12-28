import { useOutletContext } from 'react-router'
import type { components } from '../api/schema.d.ts'
import type { FieldError } from './api.ts'
import { formatPhone } from './format.ts'

type Account = components['schemas']['Account']
type Province = components['schemas']['OrderInput']['province']

/** Who receives an order, and where. */
export type Recipient = {
  recipientName: string
  phone: string
  /**
   * Optional. Empty when a signed-in customer wants no emails. Undefined when a guest left it empty, so signing in can
   * still fill it in, or when the page did not ask. The server then uses the address of the account or of Google.
   */
  email?: string
  province: string
  ward: string
  street: string
  deliveryNote: string
}

/** What the customer enters in the first step. */
export type Delivery = Recipient & { paymentMethod: string }

export type DeliveryState = {
  delivery?: Delivery
  setDelivery: (delivery?: Delivery) => void
}

/**
 * The delivery details, also after visiting the cart or another page. They are only kept in memory, so nothing
 * personal stays in the browser after it is closed. CustomerLayout supplies them.
 */
export const useDelivery = () => useOutletContext<DeliveryState>()

export const readText = (values: FormData, field: string) =>
  String(values.get(field) ?? '')
    .trim()
    .normalize('NFC')

/** Reads the form. The texts are cleaned like on the server. */
export function readRecipient(values: FormData): Recipient {
  const text = (field: string) => readText(values, field)
  return {
    recipientName: text('recipientName'),
    phone: text('phone'),
    email: text('email'),
    province: text('province'),
    ward: text('ward'),
    street: text('street'),
    deliveryNote: text('deliveryNote'),
  }
}

export const readDelivery = (values: FormData): Delivery => ({
  ...readRecipient(values),
  paymentMethod: readText(values, 'paymentMethod'),
})

/** Fills in what the customer has not entered yet. The address is one whole, so it is never mixed from two places. */
export function fillIn(delivery: Delivery | undefined, account: Account): Delivery {
  const { name, address } = account
  // The same order as on the server: a verified address, then what the customer entered last.
  const saved = account.emailVerified ? account.email : (account.pendingEmail ?? account.email)
  const phone = account.phone ?? account.contactPhone ?? ''
  const entered = delivery?.province || delivery?.ward || delivery?.street
  const { province, ward, street } = (entered ? delivery : address) ?? { province: '', ward: '', street: '' }
  return {
    recipientName: delivery?.recipientName || name,
    phone: delivery?.phone || formatPhone(phone),
    // A signed-in customer who removed the address does not get it back.
    email: delivery?.email ?? saved ?? account.google?.email ?? '',
    province,
    ward,
    street,
    deliveryNote: delivery?.deliveryNote ?? '',
    paymentMethod: delivery?.paymentMethod ?? '',
  }
}

/** "+84 900.000.123" becomes "0900000123". */
export const normalizePhone = (phone: string) => phone.replace(/[\s.]/g, '').replace(/^\+84/, '0')

/** Whether a normalized number is a Vietnamese mobile number. */
export const isPhone = (phone: string) => /^0[35789]\d{8}$/.test(phone)

export const invalidPhone = 'Số di động phải có 10 chữ số và bắt đầu bằng 03, 05, 07, 08 hoặc 09.'

/** Whether the text looks like an email address. The server checks the same. */
export const isEmail = (email: string) =>
  email.length <= 254 && /^[\w%+'-]+(\.[\w%+'-]+)*@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/.test(email)

/** Checks the same rules as the server, so mistakes are shown before the second step. */
export function checkDelivery(delivery: Delivery): FieldError[] {
  const errors = checkRecipient(delivery)
  if (!delivery.paymentMethod) errors.push({ field: 'paymentMethod', code: 'REQUIRED' })
  return errors
}

export function checkRecipient(recipient: Recipient): FieldError[] {
  const errors: FieldError[] = []
  const checkLength = (field: Exclude<keyof Recipient, 'email'>, min: number, max: number) => {
    const { length } = recipient[field]
    if (length === 0 && min > 0) errors.push({ field, code: 'REQUIRED' })
    else if (length < min || length > max) errors.push({ field, code: 'LENGTH' })
  }
  checkLength('recipientName', 2, 100)
  if (!isPhone(normalizePhone(recipient.phone))) errors.push({ field: 'phone', code: 'INVALID' })
  if (recipient.email && !isEmail(recipient.email)) errors.push({ field: 'email', code: 'INVALID' })
  if (!provinces.includes(recipient.province)) errors.push({ field: 'province', code: 'REQUIRED' })
  checkLength('ward', 1, 100)
  checkLength('street', 5, 200)
  checkLength('deliveryNote', 0, 500)
  return errors
}

// As an object, because TypeScript then reports a province that is missing or misspelled.
const allProvinces: Record<Province, true> = {
  'An Giang': true,
  'Bắc Ninh': true,
  'Cà Mau': true,
  'Cần Thơ': true,
  'Cao Bằng': true,
  'Đà Nẵng': true,
  'Đắk Lắk': true,
  'Điện Biên': true,
  'Đồng Nai': true,
  'Đồng Tháp': true,
  'Gia Lai': true,
  'Hà Nội': true,
  'Hà Tĩnh': true,
  'Hải Phòng': true,
  Huế: true,
  'Hưng Yên': true,
  'Khánh Hòa': true,
  'Lai Châu': true,
  'Lâm Đồng': true,
  'Lạng Sơn': true,
  'Lào Cai': true,
  'Nghệ An': true,
  'Ninh Bình': true,
  'Phú Thọ': true,
  'Quảng Ngãi': true,
  'Quảng Ninh': true,
  'Quảng Trị': true,
  'Sơn La': true,
  'Tây Ninh': true,
  'Thái Nguyên': true,
  'Thanh Hóa': true,
  'Thành phố Hồ Chí Minh': true,
  'Tuyên Quang': true,
  'Vĩnh Long': true,
}

export const provinces = Object.keys(allProvinces)
