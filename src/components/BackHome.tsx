import { Link } from 'react-router'
import { Icon } from './Icon.tsx'

/** Stands above the title of a page and opens the home page. */
export function BackHome() {
  return (
    <Link className="link back-to-list" to="/">
      <Icon name="back" /> Quay lại
    </Link>
  )
}
