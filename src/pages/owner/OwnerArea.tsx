import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router'
import { LoadingFailed } from '../../components/LoadingFailed.tsx'
import { Page } from '../../components/Page.tsx'
import { OwnerLayout } from '../../layouts/OwnerLayout.tsx'
import { SIGNED_OUT } from '../../lib/api.ts'
import { useApi } from '../../lib/useApi.ts'
import { OwnerNotFoundPage } from '../NotFoundPage.tsx'
import { AddBookPage, EditBookPage } from './BookFormPage.tsx'
import { BooksPage } from './BooksPage.tsx'
import { CategoriesPage } from './CategoriesPage.tsx'
import { MusicPage } from './MusicPage.tsx'
import { OrderPage } from './OrderPage.tsx'
import { OrdersPage } from './OrdersPage.tsx'
import { CustomerPage } from './CustomerPage.tsx'
import { CustomersPage } from './CustomersPage.tsx'
import { SettingsPage } from './SettingsPage.tsx'
import { SignInPage } from './SignInPage.tsx'

/**
 * Shows the sign-in form instead of any owner page until the owner has signed in. The address stays the same, so
 * the page that was asked for opens right after signing in.
 */
export default function OwnerArea() {
  const navigate = useNavigate()
  const session = useApi('/admin/session')
  // Unknown until the owner signs in here, or a request says that the session has ended.
  const [changed, setChanged] = useState<boolean>()

  useEffect(() => {
    const signedOut = () => setChanged(false)
    window.addEventListener(SIGNED_OUT, signedOut)
    return () => window.removeEventListener(SIGNED_OUT, signedOut)
  }, [])

  if (changed === false) return <SignInPage onSignedIn={() => setChanged(true)} />
  if (!changed && session.error) {
    return (
      <main className="site-main">
        <Page title="Quản lý cửa hàng" width="slim">
          <LoadingFailed error={session.error} onRetry={session.reload} />
        </Page>
      </main>
    )
  }
  if (!changed && !session.data) return null

  const goHome = () => navigate('/')

  return (
    <Routes>
      <Route element={<OwnerLayout onSignedOut={goHome} />}>
        <Route index element={<Navigate to="don-hang" replace />} />
        <Route path="don-hang" element={<OrdersPage />} />
        <Route path="don-hang/:code" element={<OrderPage />} />
        <Route path="sach" element={<BooksPage />} />
        <Route path="sach/them" element={<AddBookPage />} />
        <Route path="sach/:id" element={<EditBookPage />} />
        <Route path="danh-muc" element={<CategoriesPage />} />
        <Route path="khach-hang" element={<CustomersPage />} />
        <Route path="khach-hang/:id" element={<CustomerPage />} />
        <Route path="nhac" element={<MusicPage />} />
        <Route path="cai-dat" element={<SettingsPage onSignedOut={goHome} />} />
        <Route path="*" element={<OwnerNotFoundPage />} />
      </Route>
    </Routes>
  )
}
