import type { components } from '../api/schema.d.ts'
import { formatPrice } from '../lib/format.ts'
import { useStore } from '../lib/store.ts'
import { Message } from './Message.tsx'

type TransferDetailsProps = {
  title: string
  bank: components['schemas']['BankDetails']
  total: number
  code: string
}

/** Where to send the money for an order. */
export function TransferDetails({ title, bank, total, code }: TransferDetailsProps) {
  return (
    <section className="box important stack">
      <h2>{title}</h2>
      {useStore().mode === 'DEMO' && (
        <Message kind="error" announce={false}>
          <strong>Không chuyển tiền.</strong> Đây là tài khoản giả của trang demo.
        </Message>
      )}
      <dl className="details">
        <dt>Ngân hàng</dt>
        <dd>{bank.bankName}</dd>
        <dt>Số tài khoản</dt>
        <dd>
          <strong>{bank.accountNumber}</strong>
        </dd>
        <dt>Chủ tài khoản</dt>
        <dd>{bank.accountHolder}</dd>
        <dt>Số tiền</dt>
        <dd>
          <strong>{formatPrice(total)}</strong>
        </dd>
        <dt>Nội dung</dt>
        <dd>
          <strong>{code}</strong>
        </dd>
      </dl>
      <p className="muted small">Tiệm có thể hủy đơn nếu chưa nhận được tiền sau 48 giờ.</p>
    </section>
  )
}
