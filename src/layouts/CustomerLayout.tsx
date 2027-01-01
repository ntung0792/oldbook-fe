import { useState } from 'react'
import { Link, Outlet, useNavigate, useSearchParams } from 'react-router'
import logo from '../assets/logo.webp'
import { Corner } from '../components/Chat.tsx'
import { Icon } from '../components/Icon.tsx'
import { countCopies, useCart } from '../lib/cart.ts'
import type { Delivery, DeliveryState } from '../lib/checkout.ts'
import { useCustomer, useReturnState } from '../lib/customer.ts'
import { formatPhone } from '../lib/format.ts'
import { useScrollPositions } from '../lib/scroll.ts'
import { useStore } from '../lib/store.ts'

export function CustomerLayout() {
  const store = useStore()
  const copies = countCopies(useCart())
  const [delivery, setDelivery] = useState<Delivery>()
  useScrollPositions()
  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <Link className="logo" to="/">
            <Logo />
          </Link>
          <SearchForm />
          <nav aria-label="Chính">
            <Link to="/tra-cuu">Tra cứu đơn</Link>
            <AccountLink />
            <Link className="icon-link" to="/gio-hang">
              <Icon name="cart" /> <span className="icon-name">Giỏ hàng</span>{' '}
              {copies > 0 && <span className="badge">{copies}</span>}
            </Link>
          </nav>
        </div>
      </header>
      <main className="site-main">
        <Outlet context={{ delivery, setDelivery } satisfies DeliveryState} />
      </main>
      <Corner />
      <footer className="site-footer">
        <div className="wrap">
          <p className="store-name">{store.name}</p>
          <address>
            {store.address && <div>Địa chỉ: {store.address}</div>}
            {store.phone && <div>Liên hệ: {formatPhone(store.phone)}</div>}
            {store.email && <div>Email: {store.email}</div>}
            {store.policies && (
              <div>
                <Link to="/chinh-sach">Chính sách của tiệm</Link>
              </div>
            )}
          </address>
        </div>
      </footer>
    </>
  )
}

/** The size reserves the space before the picture arrives. The styles make it smaller. */
function Logo() {
  return <img className="store-logo" src={logo} alt={useStore().name} width={633} height={405} />
}

function AccountLink() {
  const { signedIn } = useCustomer()
  const returnState = useReturnState()
  if (signedIn) {
    return (
      <Link className="icon-link" to="/tai-khoan">
        <Icon name="user" filled /> <span className="icon-name">Tài khoản</span>
      </Link>
    )
  }
  return (
    // Until the server has answered, only the space is reserved. Otherwise the wrong name would appear for a moment.
    <Link className={signedIn === undefined ? 'icon-link unknown' : 'icon-link'} to="/dang-nhap" state={returnState}>
      <Icon name="user" /> <span className="icon-name">Đăng nhập</span>
    </Link>
  )
}

function SearchForm() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const query = params.get('q') ?? ''

  function search(form: FormData) {
    const text = String(form.get('q')).trim()
    navigate(text ? `/?${new URLSearchParams({ q: text })}` : '/')
  }

  return (
    <search>
      <form className="search" action={search}>
        <input
          key={query}
          name="q"
          type="search"
          maxLength={200}
          aria-label="Tìm sách"
          placeholder="Tìm theo tên sách hoặc tác giả"
          defaultValue={query}
        />
        <button type="submit" aria-label="Tìm">
          <Icon name="search" />
        </button>
      </form>
    </search>
  )
}
