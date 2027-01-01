import { Link } from 'react-router'
import { Page } from '../components/Page.tsx'

const title = 'Không tìm thấy trang'

export function NotFoundPage() {
  return (
    <Page title={title} width="slim">
      <Explanation />
    </Page>
  )
}

/** The same inside the pages of the owner. */
export function OwnerNotFoundPage() {
  return (
    <div className="stack">
      <h1>{title}</h1>
      <Explanation />
    </div>
  )
}

function Explanation() {
  return (
    <div className="stack">
      <p>Sách này không còn được đăng, hoặc đường dẫn không đúng.</p>
      <Link className="button" to="/">
        Xem sách đang bán
      </Link>
    </div>
  )
}
