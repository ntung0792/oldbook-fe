import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { failure, fakeServer } from '../../test-server.ts'

beforeEach(() => {
  // jsdom does not open dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

const row = {
  id: 1,
  title: 'Nhà giả kim',
  author: 'Paulo Coelho',
  condition: 'GOOD',
  price: 55000,
  quantity: 1,
  visible: true,
  coverUrl: '/photos/a-480.jpg',
}
const book = {
  ...row,
  coverUrl: undefined,
  categoryId: 7,
  photos: [
    { id: 'a', smallUrl: '/photos/a-480.jpg' },
    { id: 'b', smallUrl: '/photos/b-480.jpg' },
    { id: 'c', smallUrl: '/photos/c-480.jpg' },
  ],
}
const categories = [
  { id: 7, name: 'Thiếu nhi', bookCount: 1 },
  { id: 8, name: 'Truyện tranh', bookCount: 0 },
]
const list = (...books: object[]) => ({ body: { books, total: books.length, pages: books.length ? 1 : 0 } })
const LIST = 'GET /admin/books?q=&page=1'

function open(path: string, answers: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer({
    'GET /admin/session': { body: { username: 'chutiem' } },
    'GET /admin/categories': { body: categories },
    [LIST]: list(row),
    ...answers,
  })
  render(
    <MemoryRouter initialEntries={[`/quan-ly/${path}`]}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </MemoryRouter>,
  )
  return server
}

const image = (name: string) => new File(['x'], name, { type: 'image/jpeg' })
const photoSources = () => screen.getAllByAltText(/^Ảnh \d/).map((photo) => photo.getAttribute('src'))
const save = () => userEvent.click(screen.getByRole('button', { name: 'Lưu sách' }))

test('lists hidden and sold-out books, and shows a hidden book again', async () => {
  const hidden = { ...row, id: 2, title: 'Số đỏ', visible: false, quantity: 0 }
  const put = vi.fn(() => ({ status: 204 }))
  const server = open('sach', { [LIST]: list(row, hidden), 'PUT /admin/books/2/visibility': put })
  const hiddenRow = await screen.findByRole('row', { name: /Số đỏ/ })
  expect(hiddenRow).toHaveTextContent('Hết sách')
  expect(hiddenRow).toHaveTextContent('Đang ẩn')
  expect(screen.getByRole('row', { name: /Nhà giả kim/ })).toHaveTextContent('55.000 ₫1 cuốnĐang hiện')

  server[LIST] = list(row, { ...hidden, visible: true })
  await userEvent.click(screen.getByRole('button', { name: 'Hiện Số đỏ' }))
  expect(await screen.findByRole('button', { name: 'Ẩn Số đỏ' })).toBeInTheDocument()
  expect(put).toHaveBeenCalledWith({ visible: true })
})

test('searches, and says when nothing matches', async () => {
  open('sach', { 'GET /admin/books?q=so+do&page=1': list() })
  await userEvent.type(await screen.findByLabelText('Tìm sách'), 'so do{Enter}')
  expect(await screen.findByText(/Không tìm thấy sách phù hợp/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'Xem tất cả sách' }))
  expect(await screen.findByText('Nhà giả kim')).toBeInTheDocument()
  expect(screen.getByLabelText('Tìm sách')).toHaveValue('')
})

test('keeps the search when going to the next page', async () => {
  open('sach?q=kim', {
    'GET /admin/books?q=kim&page=1': { body: { books: [row], total: 21, pages: 2 } },
    'GET /admin/books?q=kim&page=2': { body: { books: [{ ...row, title: 'Kim Vân Kiều' }], total: 21, pages: 2 } },
  })
  await userEvent.click(await screen.findByRole('link', { name: 'Trang sau' }))
  expect(await screen.findByText('Kim Vân Kiều')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '2' })).toHaveAttribute('aria-current', 'page')
})

// Deleting

const DELETION = 'POST /admin/books/deletion'
const second = { ...row, id: 2, title: 'Số đỏ' }

test('deletes one book after asking', async () => {
  const post = vi.fn(() => ({ status: 204 }))
  const server = open('sach', { [LIST]: list(row, second), [DELETION]: post })
  await userEvent.click(await screen.findByRole('button', { name: 'Xóa Số đỏ' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Xóa “Số đỏ”?' }))
  expect(dialog.getByText(/không thể khôi phục/)).toBeInTheDocument()
  await userEvent.click(dialog.getByRole('button', { name: 'Không xóa' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(post).not.toHaveBeenCalled()

  await userEvent.click(screen.getByRole('button', { name: 'Xóa Số đỏ' }))
  server[LIST] = list(row)
  await userEvent.click(screen.getByRole('button', { name: 'Xóa sách' }))
  expect(await screen.findByText('Đã xóa 1 tựa sách.')).toBeInTheDocument()
  expect(post).toHaveBeenCalledExactlyOnceWith({ ids: [2] })
  await waitFor(() => expect(screen.queryByText('Số đỏ')).not.toBeInTheDocument())
  expect(screen.getByRole('heading', { name: 'Sách' })).toHaveFocus()
})

test('deletes the selected books, or all books on every page', async () => {
  const post = vi.fn(() => ({ status: 204 }))
  const page = (number: number) => `GET /admin/books?q=kim&page=${number}`
  const server = open('sach?q=kim&trang=2', { [page(2)]: { body: { books: [row, second], total: 22, pages: 2 } }, [DELETION]: post })
  const all = await screen.findByRole('checkbox', { name: 'Chọn tất cả 22 tựa sách' })
  expect(screen.queryByRole('button', { name: /đã chọn/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Chọn Nhà giả kim' }))
  expect(screen.getByRole('button', { name: 'Xóa 1 tựa sách đã chọn' })).toBeInTheDocument()

  // Without one book, only the others on this page are left. The other pages cannot be seen here.
  await userEvent.click(all)
  expect(screen.getByRole('checkbox', { name: 'Chọn Số đỏ' })).toBeChecked()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Chọn Số đỏ' }))
  expect(all).not.toBeChecked()
  await userEvent.click(screen.getByRole('button', { name: 'Xóa 1 tựa sách đã chọn' }))
  server[page(2)] = { body: { books: [second], total: 21, pages: 2 } }
  await userEvent.click(screen.getByRole('button', { name: 'Xóa sách' }))
  await waitFor(() => expect(post).toHaveBeenLastCalledWith({ ids: [1] }))

  // This page is empty afterwards, so the first one opens.
  server[page(1)] = list()
  await userEvent.click(await screen.findByRole('checkbox', { name: 'Chọn tất cả 21 tựa sách' }))
  await userEvent.click(screen.getByRole('button', { name: 'Xóa 21 tựa sách đã chọn' }))
  await userEvent.click(screen.getByRole('button', { name: 'Xóa 21 tựa sách' }))
  expect(await screen.findByText(/Không tìm thấy sách phù hợp/)).toBeInTheDocument()
  expect(post).toHaveBeenLastCalledWith({ allFound: 'kim' })
})

test('keeps the dialog open when deleting fails', async () => {
  open('sach', { [DELETION]: failure(500, 'INTERNAL_ERROR') })
  await userEvent.click(await screen.findByRole('button', { name: 'Xóa Nhà giả kim' }))
  await userEvent.click(screen.getByRole('button', { name: 'Xóa sách' }))
  expect(await within(screen.getByRole('dialog')).findByRole('alert')).toBeInTheDocument()
})

test('guides a new store to its first steps', async () => {
  open('sach', { [LIST]: list() })
  expect(await screen.findByRole('heading', { name: 'Chưa có cuốn sách nào' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Mở Cài đặt' })).toHaveAttribute('href', '/quan-ly/cai-dat')
  expect(screen.getByRole('link', { name: 'Tạo danh mục' })).toHaveAttribute('href', '/quan-ly/danh-muc')
})

test('adds a book with a photo and returns to the list', async () => {
  const post = vi.fn(() => ({ status: 201, body: { id: 5 } }))
  open('sach/them', {
    'POST /admin/photos': { status: 201, body: { id: 'n', smallUrl: '/photos/n-480.jpg' } },
    'POST /admin/books': post,
  })
  await userEvent.upload(await screen.findByLabelText('Thêm ảnh'), image('bia.jpg'))
  expect(await screen.findByText('Ảnh bìa')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Tên sách'), 'Dế Mèn phiêu lưu ký')
  await userEvent.type(screen.getByLabelText('Tác giả'), 'Tô Hoài')
  await userEvent.selectOptions(screen.getByLabelText('Danh mục'), 'Thiếu nhi')
  await userEvent.click(screen.getByRole('radio', { name: /Tốt/ }))
  await userEvent.type(screen.getByLabelText('Giá bán (₫)'), '45.000')
  await save()
  expect(await screen.findByRole('heading', { name: 'Sách' })).toBeInTheDocument()
  expect(post).toHaveBeenCalledWith({
    title: 'Dế Mèn phiêu lưu ký',
    author: 'Tô Hoài',
    categoryId: 7,
    condition: 'GOOD',
    conditionNotes: '',
    price: 45000,
    quantity: 1,
    visible: true,
    photoIds: ['n'],
    publisher: '',
    publishedYear: null,
    description: '',
  })
})

test('names each refused photo and the reason, and keeps the good ones', async () => {
  const answers = [failure(400, 'PHOTO_INVALID'), { status: 201, body: { id: 'n', smallUrl: '/photos/n-480.jpg' } }]
  open('sach/them', { 'POST /admin/photos': () => answers.shift()! })
  const large = image('lon.jpg')
  Object.defineProperty(large, 'size', { value: 11 * 1024 * 1024 })
  await userEvent.upload(await screen.findByLabelText('Thêm ảnh'), [image('hong.jpg'), image('tot.jpg'), large])
  expect(await screen.findByText('“hong.jpg” không phải ảnh JPEG, PNG hoặc WebP.')).toBeInTheDocument()
  expect(await screen.findByText('“lon.jpg” lớn hơn 10 MB.')).toBeInTheDocument()
  expect(photoSources()).toEqual(['/photos/n-480.jpg'])
})

test('accepts six photos at most', async () => {
  let number = 0
  open('sach/1', {
    'GET /admin/books/1': { body: book },
    'POST /admin/photos': () => ({ status: 201, body: { id: `n${++number}`, smallUrl: `/photos/n${number}-480.jpg` } }),
  })
  const files = ['1.jpg', '2.jpg', '3.jpg', '4.jpg'].map(image)
  await userEvent.upload(await screen.findByLabelText('Thêm ảnh'), files)
  expect(await screen.findByText('“4.jpg” chưa được thêm vì mỗi sách có tối đa 6 ảnh.')).toBeInTheDocument()
  expect(photoSources()).toHaveLength(6)
  expect(screen.queryByLabelText('Thêm ảnh')).not.toBeInTheDocument()
})

test('moves photos with the keyboard, and the first one is the cover', async () => {
  open('sach/1', { 'GET /admin/books/1': { body: book } })
  const button = await screen.findByRole('button', { name: 'Chuyển ảnh 3 sang trái' })
  button.focus()
  // The third press does nothing, because the photo is already the first.
  await userEvent.keyboard('{Enter}{Enter}{Enter}')
  expect(photoSources()).toEqual(['/photos/c-480.jpg', '/photos/a-480.jpg', '/photos/b-480.jpg'])
  expect(button).toHaveFocus()
  expect(button).toHaveAccessibleName('Chuyển ảnh 1 sang trái')
  expect(within(screen.getAllByRole('listitem')[0]).getByText('Ảnh bìa')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Xóa ảnh 1' }))
  expect(photoSources()).toEqual(['/photos/a-480.jpg', '/photos/b-480.jpg'])
})

test('explains a changed quantity and keeps everything else that was entered', async () => {
  const conflict = { status: 409, body: { code: 'QUANTITY_CHANGED', fields: [], details: { quantity: 0 } } }
  const answers = [conflict, { status: 204 }]
  const put = vi.fn<(body: unknown) => object>(() => answers.shift()!)
  open('sach/1', { 'GET /admin/books/1': { body: book }, 'PUT /admin/books/1': put })
  const title = await screen.findByLabelText('Tên sách')
  await userEvent.clear(title)
  await userEvent.type(title, 'Tên mới')
  await userEvent.click(screen.getByRole('button', { name: 'Xóa ảnh 2' }))
  await save()

  expect(await screen.findByText(/Hiện còn 0 cuốn, trước đó là 1/)).toBeInTheDocument()
  expect(title).toHaveValue('Tên mới')
  expect(photoSources()).toHaveLength(2)
  expect(screen.getByLabelText('Số lượng còn bán')).toHaveValue('0')

  await save()
  expect(await screen.findByRole('heading', { name: 'Sách' })).toBeInTheDocument()
  expect(put.mock.calls[0][0]).toMatchObject({ loadedQuantity: 1, quantity: 1 })
  expect(put.mock.calls[1][0]).toMatchObject({ loadedQuantity: 0, quantity: 0, title: 'Tên mới', photoIds: ['a', 'c'] })
})

test('shows field errors, and asks for notes only when the condition needs them', async () => {
  open('sach/them', {
    'POST /admin/books': failure(400, 'INVALID_INPUT', [
      { field: 'photoIds', code: 'REQUIRED' },
      { field: 'condition', code: 'REQUIRED' },
      { field: 'conditionNotes', code: 'REQUIRED' },
    ]),
  })
  expect(await screen.findByLabelText('Ghi chú tình trạng (không bắt buộc)')).toBeInTheDocument()
  await save()
  expect(await screen.findByText('Cần ít nhất một ảnh.')).toBeInTheDocument()
  expect(screen.getByLabelText('Thêm ảnh')).toHaveFocus()
  expect(screen.getByText('Hãy chọn tình trạng sách.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('radio', { name: /Khá/ }))
  expect(screen.getByLabelText('Ghi chú tình trạng')).toHaveAccessibleDescription(
    'Sách Khá hoặc Cũ nhiều cần có ghi chú tình trạng.',
  )
})

test('adds, renames and deletes categories', async () => {
  const post = vi.fn(() => ({ status: 201 }))
  const put = vi.fn(() => failure(409, 'CATEGORY_NAME_TAKEN'))
  const server = open('danh-muc', {
    'POST /admin/categories': post,
    'PUT /admin/categories/7': put,
    'DELETE /admin/categories/8': { status: 204 },
  })
  expect(await screen.findByRole('row', { name: /Thiếu nhi/ })).toHaveTextContent('Đang có sách, không thể xóa')
  expect(screen.queryByRole('button', { name: 'Xóa Thiếu nhi' })).not.toBeInTheDocument()

  server['GET /admin/categories'] = { body: [...categories, { id: 9, name: 'Lịch sử', bookCount: 0 }] }
  await userEvent.type(screen.getByLabelText('Tên danh mục mới'), 'Lịch sử{Enter}')
  expect(await screen.findByText('Lịch sử')).toBeInTheDocument()
  expect(post).toHaveBeenCalledWith({ name: 'Lịch sử' })
  expect(screen.getByLabelText('Tên danh mục mới')).toHaveValue('')

  await userEvent.click(screen.getByRole('button', { name: 'Đổi tên Thiếu nhi' }))
  const name = screen.getByLabelText('Đổi tên “Thiếu nhi”')
  expect(name).toHaveFocus()
  await userEvent.clear(name)
  await userEvent.type(name, 'Lịch sử{Enter}')
  expect(await screen.findByText('Tên này đã được dùng.')).toBeInTheDocument()
  expect(name).toHaveValue('Lịch sử')
  await userEvent.click(screen.getByRole('button', { name: 'Hủy' }))
  expect(screen.getByRole('button', { name: 'Đổi tên Thiếu nhi' })).toHaveFocus()

  server['GET /admin/categories'] = { body: [categories[0]] }
  await userEvent.click(screen.getByRole('button', { name: 'Xóa Truyện tranh' }))
  await waitFor(() => expect(screen.queryByText('Truyện tranh')).not.toBeInTheDocument())
})

test('explains why a category that is now in use was not deleted', async () => {
  open('danh-muc', { 'DELETE /admin/categories/8': failure(409, 'CATEGORY_IN_USE') })
  await userEvent.click(await screen.findByRole('button', { name: 'Xóa Truyện tranh' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Danh mục này đang có sách nên không thể xóa.')
})
