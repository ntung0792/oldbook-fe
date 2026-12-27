import { Route, Routes } from 'react-router'
import { OwnerLayout } from '../../layouts/OwnerLayout.tsx'
import { NotFoundPage } from '../NotFoundPage.tsx'

export default function OwnerArea() {
  return (
    <Routes>
      <Route element={<OwnerLayout />}>
        <Route index element={<h1>Quản lý cửa hàng</h1>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
