import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { expect, test } from 'vitest'
import { App } from './App.tsx'
import { StoreContext, type Store } from './lib/store.ts'
import { demoStore, failure, fakeServer } from './test-server.ts'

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
    <StoreContext value={{ store: { ...demoStore, ...store }, reload: () => {} }}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <Address />
      </MemoryRouter>
    </StoreContext>,
  )
}

test('shows the demo bar only in demo mode', () => {
  const { unmount } = open('/')
  expect(screen.getByText('Trang demo.')).toBeInTheDocument()
  unmount()
  open('/', { name: 'Tiệm thật', mode: 'REAL' })
  expect(screen.queryByText('Trang demo.')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Tiệm thật' })).toBeInTheDocument()
})

test('shows contact details only when they are known', () => {
  const { unmount } = open('/')
  expect(screen.queryByText(/Liên hệ/)).not.toBeInTheDocument()
  unmount()
  open('/', { phone: '0900000000' })
  expect(screen.getByText('Liên hệ: 0900 000 000')).toBeInTheDocument()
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

test('leads the owner from the footer to the sign-in form', async () => {
  open('/', {}, { 'GET /admin/session': failure(401, 'SIGN_IN_REQUIRED') })
  await userEvent.click(screen.getByRole('link', { name: 'Dành cho chủ tiệm' }))
  expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('/quan-ly')
})

test('opens the owner area with its own layout and the demo bar', async () => {
  open('/quan-ly', {}, { 'GET /admin/session': { body: { username: 'chutiem' } } })
  expect(await screen.findByRole('navigation', { name: 'Quản lý' })).toBeInTheDocument()
  expect(screen.getByText('Trang demo.')).toBeInTheDocument()
})
