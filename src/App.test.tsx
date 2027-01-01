import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { expect, test } from 'vitest'
import { App } from './App.tsx'
import { StoreContext, type Store } from './lib/store.ts'
import { testStore, failure, fakeServer } from './test-server.ts'

function Address() {
  const { pathname, search } = useLocation()
  return <output>{pathname + search}</output>
}

const open = (path: string, store: Partial<Store> = {}, answers = {}) => {
  fakeServer({
    'GET /books?page=1': { body: { books: [], total: 0, pages: 0 } },
    'GET /categories': { body: [] },
    ...answers,
  })
  return render(
    <StoreContext value={{ store: { ...testStore, ...store }, reload: () => {} }}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <Address />
      </MemoryRouter>
    </StoreContext>,
  )
}

test('shows the name of the store', () => {
  open('/', { name: 'Tiệm A' })
  expect(screen.getByRole('link', { name: 'Tiệm A' })).toBeInTheDocument()
})

test('shows contact details only when they are known', () => {
  const { unmount } = open('/')
  expect(screen.queryByText(/Địa chỉ|Liên hệ|Email/)).not.toBeInTheDocument()
  unmount()
  open('/', { address: '12 Đường Mẫu, Hà Nội', phone: '0900000000', email: 'lienhe@example.com' })
  expect(screen.getByText('Địa chỉ: 12 Đường Mẫu, Hà Nội')).toBeInTheDocument()
  expect(screen.getByText('Liên hệ: 0900 000 000')).toBeInTheDocument()
  expect(screen.getByText('Email: lienhe@example.com')).toBeInTheDocument()
})

test('shows the policies as plain text, with a link in the footer', async () => {
  const { container } = open('/', { policies: 'Đổi trả\nTrong <b>3 ngày</b>' })
  await userEvent.click(screen.getByRole('link', { name: 'Chính sách của tiệm' }))
  expect(screen.getByRole('heading', { name: 'Chính sách của tiệm' })).toBeInTheDocument()
  expect(container.querySelector('.own-lines')).toHaveTextContent('Đổi trả\nTrong <b>3 ngày</b>', { normalizeWhitespace: false })
  expect(screen.getByRole('link', { name: 'Quay lại' })).toHaveAttribute('href', '/')
})

test('says when no policies are published, and then has no link to them', () => {
  open('/chinh-sach', { phone: '0900000000' })
  expect(screen.getByText(/Tiệm chưa công bố chính sách\./)).toHaveTextContent('Gọi tiệm theo số 0900 000 000')
  expect(screen.queryByRole('link', { name: 'Chính sách của tiệm' })).not.toBeInTheDocument()
})

test('searches from any page', async () => {
  open('/khong-co')
  await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm sách' }), ' nhà giả kim {Enter}')
  const { search } = new URL(screen.getByRole('status').textContent!, 'http://x')
  expect(new URLSearchParams(search).get('q')).toBe('nhà giả kim')
})

test('shows the "not found" page for an unknown address', () => {
  open('/khong-co')
  expect(screen.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeInTheDocument()
})

test('asks the owner to sign in at the address of the owner area', async () => {
  open('/quan-ly', {}, { 'GET /admin/session': failure(401, 'SIGN_IN_REQUIRED') })
  expect(await screen.findByLabelText('Tên đăng nhập')).toBeInTheDocument()
})

test('opens the owner area with its own layout', async () => {
  open('/quan-ly', {}, { 'GET /admin/session': { body: { username: 'chutiem' } } })
  expect(await screen.findByRole('navigation', { name: 'Quản lý' })).toBeInTheDocument()
})
