import { NavLink, Outlet } from 'react-router'
import { DemoBar } from '../components/DemoBar.tsx'
import { Message } from '../components/Message.tsx'
import { api } from '../lib/api.ts'
import { useSubmit } from '../lib/forms.ts'
import { errorMessage } from '../lib/messages.ts'

const links = [
  { to: '/quan-ly/don-hang', label: 'Đơn hàng' },
  { to: '/quan-ly/sach', label: 'Sách' },
  { to: '/quan-ly/danh-muc', label: 'Danh mục' },
  { to: '/quan-ly/cai-dat', label: 'Cài đặt' },
]

export function OwnerLayout({ onSignedOut }: { onSignedOut: () => void }) {
  const signOut = useSubmit(async () => {
    await api('DELETE', '/admin/session')
    onSignedOut()
  })
  return (
    <>
      <DemoBar />
      <div className="owner">
        <header className="owner-header">
          <p className="logo">Quản lý cửa hàng</p>
          <nav aria-label="Quản lý">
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
          <Outlet />
        </main>
      </div>
    </>
  )
}
