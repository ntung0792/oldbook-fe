import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { CustomerProvider } from './components/CustomerProvider.tsx'
import { RadioProvider } from './components/RadioProvider.tsx'
import { CustomerLayout } from './layouts/CustomerLayout.tsx'
import { AccountLayout, CustomersOnly } from './pages/account/AccountArea.tsx'
import { AccountPage } from './pages/account/AccountPage.tsx'
import { AccountDeletedPage } from './pages/account/DeleteAccount.tsx'
import { ForgotPasswordPage } from './pages/account/ForgotPasswordPage.tsx'
import { MyOrderPage } from './pages/account/MyOrderPage.tsx'
import { MyOrdersPage } from './pages/account/MyOrdersPage.tsx'
import { RegisterPage } from './pages/account/RegisterPage.tsx'
import { ResetPasswordPage } from './pages/account/ResetPasswordPage.tsx'
import { SignInPage } from './pages/account/SignInPage.tsx'
import { VerifyEmailPage } from './pages/account/VerifyEmailPage.tsx'
import { BookPage } from './pages/BookPage.tsx'
import { CartPage } from './pages/CartPage.tsx'
import { CataloguePage } from './pages/CataloguePage.tsx'
import { CheckoutPage } from './pages/CheckoutPage.tsx'
import { ConfirmationPage } from './pages/ConfirmationPage.tsx'
import { LookupPage } from './pages/LookupPage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { PoliciesPage } from './pages/PoliciesPage.tsx'
import { ReviewPage } from './pages/ReviewPage.tsx'

// Owner screens are a separate download, so customers do not wait for them.
const OwnerArea = lazy(() => import('./pages/owner/OwnerArea.tsx'))

export function App() {
  return (
    <Suspense>
      <Routes>
        <Route path="/quan-ly/*" element={<OwnerArea />} />
        <Route
          element={
            <CustomerProvider>
              <RadioProvider>
                <CustomerLayout />
              </RadioProvider>
            </CustomerProvider>
          }
        >
          <Route index element={<CataloguePage />} />
          <Route path="sach/:id" element={<BookPage />} />
          <Route path="gio-hang" element={<CartPage />} />
          <Route path="dat-hang" element={<CheckoutPage />} />
          <Route path="dat-hang/xem-lai" element={<ReviewPage />} />
          <Route path="don-hang/:code" element={<ConfirmationPage />} />
          <Route path="tra-cuu" element={<LookupPage />} />
          <Route path="chinh-sach" element={<PoliciesPage />} />
          <Route path="dang-nhap" element={<SignInPage />} />
          <Route path="dang-ky" element={<RegisterPage />} />
          <Route path="quen-mat-khau" element={<ForgotPasswordPage />} />
          <Route path="dat-lai-mat-khau" element={<ResetPasswordPage />} />
          <Route path="xac-nhan-email" element={<VerifyEmailPage />} />
          <Route path="tai-khoan" element={<CustomersOnly />}>
            <Route element={<AccountLayout />}>
              <Route index element={<AccountPage />} />
              <Route path="don-hang" element={<MyOrdersPage />} />
            </Route>
            <Route path="don-hang/:code" element={<MyOrderPage />} />
          </Route>
          <Route path="da-xoa-tai-khoan" element={<AccountDeletedPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
