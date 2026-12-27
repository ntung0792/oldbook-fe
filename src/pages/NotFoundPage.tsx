import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <div className="narrow stack">
      <h1>Không tìm thấy trang</h1>
      <p>Sách này không còn được đăng, hoặc đường dẫn không đúng.</p>
      <Link className="button" to="/">
        Xem sách đang bán
      </Link>
    </div>
  )
}
