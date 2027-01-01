import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { App } from '../App.tsx'
import { StoreProvider } from '../components/StoreProvider.tsx'
import { failure, fakeServer } from '../test-server.ts'

const card = {
  id: 1,
  title: 'Mắt biếc',
  author: 'Nguyễn Nhật Ánh',
  condition: 'FAIR',
  price: 48000,
  coverUrl: '/photos/a-480.jpg',
}
const list = (total: number, pages = 1) => ({ body: { books: total ? [card] : [], total, pages } })
const book = {
  ...card,
  category: 'Văn học',
  conditionNotes: 'Gáy sờn.',
  quantity: 2,
  photos: [
    { smallUrl: '/photos/a-480.jpg', largeUrl: '/photos/a-1600.jpg' },
    { smallUrl: '/photos/b-480.jpg', largeUrl: '/photos/b-1600.jpg' },
  ],
}
const categories = [
  { id: 7, name: 'Văn học', bookCount: 13 },
  { id: 8, name: 'Khoa học', bookCount: 3 },
]

function open(path: string, answers: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer({ 'GET /categories': { body: categories }, ...answers })
  render(
    <MemoryRouter initialEntries={[path]}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </MemoryRouter>,
  )
  return server
}

test('lists books with everything a customer needs to choose', async () => {
  open('/', { 'GET /books?page=1': list(34, 3) })
  const link = await screen.findByRole('link', { name: /Mắt biếc/ })
  expect(link).toHaveTextContent('Mắt biếcNguyễn Nhật Ánh48.000 ₫Khá')
  expect(link).toHaveAttribute('href', '/sach/1')
  expect(screen.getByText('34 tựa sách, mới đăng trước')).toBeInTheDocument()
  expect(await screen.findByRole('checkbox', { name: 'Văn học 13' })).toBeInTheDocument()
})

test('combines filters with the search, and keeps them on the next page', async () => {
  const filtered = 'q=anh&category=7&condition=LIKE_NEW&condition=FAIR&maxPrice=50000'
  open('/?q=anh', {
    'GET /books?q=anh&page=1': list(5),
    [`GET /books?${filtered}&page=1`]: list(20, 2),
    [`GET /books?${filtered}&page=2`]: list(20, 2),
  })
  expect(await screen.findByRole('heading', { name: 'Kết quả cho “anh”' })).toBeInTheDocument()
  await userEvent.click(await screen.findByRole('checkbox', { name: /Văn học/ }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Như mới' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Khá' }))
  await userEvent.type(screen.getByLabelText('Đến'), '50.000 ₫')
  await userEvent.click(screen.getByRole('button', { name: 'Lọc sản phẩm' }))
  expect(await screen.findByText(/20 tựa sách/)).toHaveTextContent(
    /^20 tựa sách trong Văn học, Như mới, Khá, đến 50.000 ₫$/,
  )
  // The button "Bỏ lọc" does this.
  expect(screen.queryByRole('link', { name: 'Xóa tìm kiếm và bộ lọc' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'Trang sau' }))
  expect(await screen.findByRole('link', { name: '2' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('checkbox', { name: /Văn học/ })).toBeChecked()
  expect(screen.getByLabelText('Đến')).toHaveValue('50.000\u00a0₫')
})

test('explains a price that is not a number', async () => {
  open('/', { 'GET /books?page=1': list(1) })
  await userEvent.type(await screen.findByLabelText('Từ'), 'rẻ')
  await userEvent.click(screen.getByRole('button', { name: 'Lọc sản phẩm' }))
  expect(await screen.findByText('Nhập số tiền, ví dụ 50.000.')).toBeInTheDocument()
})

test('offers to clear the search and filters when nothing matches', async () => {
  open('/?q=thiên+văn&danh-muc=8&tinh-trang=LIKE_NEW&gia-den=50000', {
    [`GET /books?${new URLSearchParams({ q: 'thiên văn' })}&category=8&condition=LIKE_NEW&maxPrice=50000&page=1`]: list(0),
    'GET /books?page=1': list(1),
  })
  expect(await screen.findByRole('heading', { name: 'Không tìm thấy sách phù hợp' })).toBeInTheDocument()
  await waitFor(() =>
    expect(screen.getByText(/Chưa có sách/)).toHaveTextContent(
      'Chưa có sách “thiên văn” khớp với các bộ lọc: Khoa học, Như mới, đến 50.000 ₫.',
    ),
  )
  await userEvent.click(screen.getByRole('link', { name: 'Quay lại' }))
  expect(await screen.findByRole('heading', { name: 'Sách đang bán' })).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: /Khoa học/ })).not.toBeChecked()
})

test('"Bỏ lọc" removes all filters and the search', async () => {
  open('/?q=anh&danh-muc=8&gia-den=50000', {
    'GET /books?q=anh&category=8&maxPrice=50000&page=1': list(5),
    'GET /books?page=1': list(34, 3),
  })
  expect(await screen.findByRole('checkbox', { name: /Khoa học/ })).toBeChecked()
  await userEvent.click(screen.getByRole('button', { name: 'Bỏ lọc' }))
  expect(await screen.findByText('34 tựa sách, mới đăng trước')).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: /Khoa học/ })).not.toBeChecked()
  expect(screen.getByLabelText('Đến')).toHaveValue('')

  // It also empties choices that were not applied yet.
  await userEvent.click(screen.getByRole('checkbox', { name: 'Khá' }))
  await userEvent.click(screen.getByRole('button', { name: 'Bỏ lọc' }))
  expect(screen.getByRole('checkbox', { name: 'Khá' })).not.toBeChecked()
})

test('sorts the books, and keeps the order with filters and pages', async () => {
  const sorted = 'maxPrice=50000&sort=PRICE_ASC'
  open('/?gia-den=50000&trang=2', {
    'GET /books?maxPrice=50000&page=2': list(20, 2),
    [`GET /books?${sorted}&page=1`]: list(20, 2),
    [`GET /books?${sorted}&page=2`]: list(20, 2),
    'GET /books?sort=PRICE_ASC&page=1': list(34, 3),
    'GET /books?page=1': list(34, 3),
  })
  const choice = await screen.findByRole('combobox', { name: 'Sắp xếp theo:' })
  expect(choice).toHaveValue('')
  expect(within(choice).getAllByRole('option').map((option) => option.textContent)).toEqual([
    'Mặc định',
    'A -> Z',
    'Z -> A',
    'Giá tăng dần',
    'Giá giảm dần',
    'Tình trạng tốt nhất',
  ])
  await userEvent.selectOptions(choice, 'Giá tăng dần')
  // The first page opens, and the list keeps the focus for the next choice.
  expect(await screen.findByRole('link', { name: '1' })).toHaveAttribute('aria-current', 'page')
  expect(choice).toHaveFocus()
  await userEvent.click(screen.getByRole('link', { name: 'Trang sau' }))
  expect(await screen.findByRole('link', { name: '2' })).toHaveAttribute('aria-current', 'page')

  await userEvent.click(screen.getByRole('button', { name: 'Bỏ lọc' }))
  expect(await screen.findByText('34 tựa sách')).toBeInTheDocument()
  expect(choice).toHaveValue('gia-tang')
  await userEvent.selectOptions(choice, 'Mặc định')
  expect(await screen.findByText('34 tựa sách, mới đăng trước')).toBeInTheDocument()
})

test('ignores filters in the address that make no sense', async () => {
  open('/?danh-muc=abc&tinh-trang=NEW&gia-tu=-5&sap-xep=x&trang=x', { 'GET /books?page=1': list(1) })
  expect(await screen.findByRole('link', { name: /Mắt biếc/ })).toBeInTheDocument()
})

test('shows the complete home page of a new store without books', async () => {
  // The test browser cannot play anything.
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  const music = [{ id: 'a', name: 'Mưa', seconds: 200, url: '/photos/music/a.mp3' }]
  open('/', { 'GET /books?page=1': list(0), 'GET /categories': { body: [] }, 'GET /music': { body: music } })
  expect(await screen.findByText('Tiệm đang chuẩn bị sách. Mời bạn quay lại sau.')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Sách đang bán' })).toBeInTheDocument()
  expect(screen.getByText('Tình trạng')).toBeInTheDocument()
  expect(screen.getByLabelText('Sắp xếp theo:')).toBeInTheDocument()
  expect(await screen.findByRole('region', { name: 'Đài nhạc' })).toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Lịch' })).toBeInTheDocument()
  expect(screen.queryByText('Đang tải sách…')).not.toBeInTheDocument()
})

test('returns from a book to the same results and position', async () => {
  const scrollTo = vi.spyOn(window, 'scrollTo')
  open('/?q=anh&trang=2', { 'GET /books?q=anh&page=2': list(20, 2), 'GET /books/1': { body: book } })
  const link = await screen.findByRole('link', { name: /Mắt biếc/ })
  vi.stubGlobal('scrollY', 640)
  window.dispatchEvent(new Event('scroll'))
  await userEvent.click(link)
  await screen.findByRole('heading', { name: 'Mắt biếc' })
  expect(scrollTo).toHaveBeenLastCalledWith(0, 0)

  await userEvent.click(screen.getByRole('button', { name: 'Quay lại' }))
  expect(await screen.findByRole('heading', { name: 'Kết quả cho “anh”' })).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: '2' })).toHaveAttribute('aria-current', 'page')
  expect(scrollTo).toHaveBeenLastCalledWith(0, 640)
})

test('shows a book with all its photos', async () => {
  open('/sach/1', { 'GET /books/1': { body: book } })
  expect(await screen.findByRole('heading', { name: 'Mắt biếc' })).toBeInTheDocument()
  expect(screen.getByText('Còn 2 cuốn')).toBeInTheDocument()
  expect(screen.getByText('Gáy sờn.')).toBeInTheDocument()
  expect(screen.queryByText('Nhà xuất bản')).not.toBeInTheDocument()
  // Opened directly, so there is no list to go back to.
  expect(screen.getByRole('link', { name: 'Quay lại' })).toHaveAttribute('href', '/')
  await userEvent.click(screen.getByRole('button', { name: 'Xem ảnh 2' }))
  expect(screen.getByRole('img', { name: 'Mắt biếc, ảnh 2' })).toHaveAttribute('src', '/photos/b-1600.jpg')
})

test('marks a sold book', async () => {
  open('/sach/1', { 'GET /books/1': { body: { ...book, quantity: 0 } } })
  expect(await screen.findByText('Sách này đã bán.')).toBeInTheDocument()
  expect(screen.queryByText(/^Còn/)).not.toBeInTheDocument()
  expect(within(screen.getByRole('article')).getByRole('link', { name: 'Xem sách đang bán' })).toBeInTheDocument()
})

test.each([failure(404, 'NOT_FOUND'), failure(400, 'INVALID_INPUT')])('shows "not found" for a hidden or wrong book', async (answer) => {
  open('/sach/x', { 'GET /books/x': answer })
  expect(await screen.findByRole('heading', { name: 'Không tìm thấy trang' })).toBeInTheDocument()
})

test('says that books are loading, and tries again after an error', async () => {
  const server = open('/', { 'GET /books?page=1': failure(500, 'UNEXPECTED') })
  // These words stay only for a moment, so they are not looked up a second time.
  await screen.findByText('Đang tải sách…')
  expect(await screen.findByRole('alert')).toHaveTextContent('Có lỗi xảy ra.')
  expect(screen.queryByText('Đang tải sách…')).not.toBeInTheDocument()
  server['GET /books?page=1'] = list(1)
  await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByRole('link', { name: /Mắt biếc/ })).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('says that a book is loading, and tries again after an error', async () => {
  const server = open('/sach/1', { 'GET /books/1': failure(500, 'UNEXPECTED') })
  await screen.findByText('Đang tải sách…')
  await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  server['GET /books/1'] = { body: book }
  await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByRole('heading', { name: 'Mắt biếc' })).toBeInTheDocument()
})
