import { useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import type { components } from '../api/schema.d.ts'
import { Message } from '../components/Message.tsx'
import { api } from '../lib/api.ts'
import { useSubmit } from '../lib/forms.ts'
import { errorMessage } from '../lib/messages.ts'
import { useApi } from '../lib/useApi.ts'

const customers = (
  <span>
    Khách <span className="wide-only">hàng</span>
  </span>
)

const links: { to: string; label: ReactNode }[] = [
  { to: '/quan-ly/sach', label: 'Sách' },
  { to: '/quan-ly/danh-muc', label: 'Danh mục' },
  { to: '/quan-ly/khach-hang', label: customers },
  { to: '/quan-ly/nhac', label: 'Nhạc' },
  { to: '/quan-ly/cai-dat', label: 'Cài đặt' },
]

export function OwnerLayout({ onSignedOut }: { onSignedOut: () => void | Promise<void> }) {
  const signOut = useSubmit(async () => {
    await api('DELETE', '/admin/session')
    await onSignedOut()
  })
  // Counts again on every page, and after an order was changed.
  const { key } = useLocation()
  const [orderChanges, setOrderChanges] = useState(0)
  const { latest: newOrders } = useApi<components['schemas']['NewOrders']>(
    '/admin/orders/new-count',
    undefined,
    `${key} ${orderChanges}`,
  )
  const onOrderChanged = () => setOrderChanges((n) => n + 1)

  return (
    <>
      <div className="owner">
        <header className="owner-header">
          <p className="logo">Quản lý cửa hàng</p>
          <nav aria-label="Quản lý">
            <NavLink to="/quan-ly/don-hang">
              Đơn hàng {newOrders && newOrders.count > 0 && <span className="badge">{newOrders.count}</span>}
            </NavLink>
            {links.map((link) => (
              <NavLink key={link.to} to={link.to}>
                {link.label}
              </NavLink>
            ))}
          </nav>
          <form onSubmit={signOut.onSubmit}>
            <button className="sign-out">Đăng xuất</button>
          </form>
        </header>
        <main className="owner-main">
          {signOut.error !== undefined && <Message kind="error">{errorMessage(signOut.error)}</Message>}
          <Outlet context={{ onOrderChanged }} />
        </main>
      </div>
    </>
  )
}
