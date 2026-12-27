import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { CustomerLayout } from './layouts/CustomerLayout.tsx'
import { BookPage } from './pages/BookPage.tsx'
import { CataloguePage } from './pages/CataloguePage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'

// Owner screens are a separate download, so customers do not wait for them.
const OwnerArea = lazy(() => import('./pages/owner/OwnerArea.tsx'))

export function App() {
  return (
    <Suspense>
      <Routes>
        <Route path="/quan-ly/*" element={<OwnerArea />} />
        <Route element={<CustomerLayout />}>
          <Route index element={<CataloguePage />} />
          <Route path="sach/:id" element={<BookPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
