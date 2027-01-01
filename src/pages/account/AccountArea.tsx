import { NavLink, Outlet, useNavigate, useOutletContext } from 'react-router'
import { Message } from '../../components/Message.tsx'
import { Page } from '../../components/Page.tsx'
import { api } from '../../lib/api.ts'
import { useDelivery } from '../../lib/checkout.ts'
import { useCustomer } from '../../lib/customer.ts'
import { useSubmit } from '../../lib/forms.ts'
import { errorMessage } from '../../lib/messages.ts'
import { SignInForm } from './SignInPage.tsx'

/**
 * Shows the sign-in form instead of an account page while nobody is signed in. The address stays the same, so the
 * page that was asked for opens right after signing in.
 */
export function CustomersOnly() {
  const { signedIn } = useCustomer()
  const context = useOutletContext()
  if (signedIn === undefined) return null
  return signedIn ? <Outlet context={context} /> : <SignInForm />
}

/** The heading and the two tabs of the account. */
export function AccountLayout() {
  const { setSignedIn } = useCustomer()
  const delivery = useDelivery()
  const navigate = useNavigate()
  const signOut = useSubmit(async () => {
    await api('DELETE', '/customer/session')
    // The next person at this device must not see the address at checkout.
    delivery.setDelivery(undefined)
    await navigate('/')
    setSignedIn(false)
  })

  return (
    <Page
      title="Tài khoản"
      side={
        <form onSubmit={signOut.onSubmit}>
          <button className="link">Đăng xuất</button>
        </form>
      }
      width="mid"
    >
      {signOut.error !== undefined && <Message kind="error">{errorMessage(signOut.error)}</Message>}
      <nav className="tabs" aria-label="Tài khoản">
        <NavLink to="/tai-khoan" end>
          Thông tin tài khoản
        </NavLink>
        <NavLink to="/tai-khoan/don-hang">Đơn của tôi</NavLink>
      </nav>
      <Outlet context={delivery} />
    </Page>
  )
}
