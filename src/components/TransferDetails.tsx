import type { components } from '../api/schema.d.ts'
import { formatPrice } from '../lib/format.ts'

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
      {bank.qrCode && (
        <p>
          Quét mã bằng ứng dụng ngân hàng, rồi nhập <strong>số tiền</strong> và <strong>nội dung</strong> bên dưới. Bạn cũng
          có thể tự nhập số tài khoản.
        </p>
      )}
      <div className="transfer">
        {bank.qrCode && (
          <figure>
            <img src={bank.qrCode} alt="Mã QR để chuyển khoản" />
            {/* On a phone, customers cannot scan their own screen. Many bank apps can read a saved picture. */}
            <a className="button outline small" href={bank.qrCode} download="ma-qr.png">
              Lưu ảnh mã QR
            </a>
          </figure>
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
      </div>
      <p className="muted small">Tiệm có thể hủy đơn nếu chưa nhận được tiền sau 48 giờ.</p>
    </section>
  )
}
