import { formatPhone } from '../lib/format.ts'
import { useStore } from '../lib/store.ts'

/** The first words of a sentence about contacting the store. The owner can leave both contact details empty. */
export function StoreContact() {
  const { phone, email } = useStore()
  if (phone) {
    return (
      <>
        Gọi tiệm theo số <strong>{formatPhone(phone)}</strong>
      </>
    )
  }
  if (email) {
    return (
      <>
        Viết cho tiệm theo địa chỉ <strong>{email}</strong>
      </>
    )
  }
  return 'Liên hệ tiệm'
}
