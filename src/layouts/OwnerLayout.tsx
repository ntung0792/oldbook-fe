import { NavLink, Outlet } from 'react-router'
import { DemoBar } from '../components/DemoBar.tsx'

const links = [
  { to: '/quan-ly/don-hang', label: 'Đơn hàng' },
  { to: '/quan-ly/sach', label: 'Sách' },
  { to: '/quan-ly/danh-muc', label: 'Danh mục' },
  { to: '/quan-ly/cai-dat', label: 'Cài đặt' },
]

export function OwnerLayout() {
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
        </header>
        <main className="owner-main">
          <Outlet />
        </main>
      </div>
    </>
  )
}
