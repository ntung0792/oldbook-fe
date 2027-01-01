import { useRef, useState, type SubmitEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { ConditionBar } from '../../components/ConditionBar.tsx'
import { TextField } from '../../components/Field.tsx'
import { LoadingFailed } from '../../components/LoadingFailed.tsx'
import { Message } from '../../components/Message.tsx'
import { Icon } from '../../components/Icon.tsx'
import { Pages, usePage } from '../../components/Pages.tsx'
import { api } from '../../lib/api.ts'
import { formatPrice } from '../../lib/format.ts'
import { errorMessage } from '../../lib/messages.ts'
import { useApi } from '../../lib/useApi.ts'
import { DeleteBooks, type Deletion } from './DeleteBooks.tsx'

type BookList = components['schemas']['OwnerBookList']
type Book = components['schemas']['OwnerBookRow']

export function BooksPage() {
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  const page = usePage()
  const { data, error, reload } = useApi<BookList>(`/admin/books?${new URLSearchParams({ q: search, page: String(page) })}`)
  const [changeError, setChangeError] = useState<unknown>()
  const [deleted, setDeleted] = useState<number>()
  const heading = useRef<HTMLHeadingElement>(null)

  function onSearch(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = String(new FormData(event.currentTarget).get('q')).trim()
    setParams(text ? { q: text } : {})
  }

  async function setVisible(book: Book, visible: boolean) {
    setChangeError(undefined)
    setDeleted(undefined)
    try {
      await api('PUT', `/admin/books/${book.id}/visibility`, { visible })
      reload()
    } catch (e) {
      setChangeError(e)
    }
  }

  function onDeleted(count: number, pageIsEmpty: boolean) {
    setDeleted(count)
    // The button that was pressed is gone.
    heading.current?.focus()
    if (pageIsEmpty && page > 1) setParams(search ? { q: search } : {})
    else reload()
  }

  const empty = data?.total === 0 && !search
  return (
    <>
      <div className="row between">
        <h1 ref={heading} tabIndex={-1}>
          Sách
        </h1>
        <Link className="button manage small" to="/quan-ly/sach/them">
          Thêm sách
        </Link>
      </div>
      {empty ? (
        <FirstSteps />
      ) : (
        <search>
          <form className="book-search" onSubmit={onSearch}>
            <TextField
              // A new key shows the right text after the Back button.
              key={search}
              label="Tìm sách"
              name="q"
              type="search"
              enterKeyHint="search"
              maxLength={200}
              placeholder="Tên sách hoặc tác giả"
              defaultValue={search}
            />
          </form>
        </search>
      )}
      {error !== undefined && <LoadingFailed error={error} onRetry={reload} />}
      {error === undefined && changeError !== undefined && (
        <Message kind="error">{errorMessage(changeError)}</Message>
      )}
      {deleted !== undefined && (
        <Message kind="success" announce>
          <strong>Đã xóa {deleted} tựa sách.</strong>
        </Message>
      )}
      {data && !empty && data.books.length === 0 && (
        <p>
          Không tìm thấy sách phù hợp. <Link to="/quan-ly/sach">Xem tất cả sách</Link>
        </p>
      )}
      {data && data.books.length > 0 && (
        // A new key forgets which books were selected.
        <BookTable
          key={`${page} ${search}`}
          books={data.books}
          total={data.total}
          search={search}
          setVisible={setVisible}
          onDeleted={onDeleted}
        />
      )}
      {data && <Pages total={data.pages} />}
    </>
  )
}

function FirstSteps() {
  return (
    <div className="panel stack first-steps">
      <h2>Chưa có cuốn sách nào</h2>
      <p>
        Để bắt đầu bán: nhập phí giao hàng và thông tin liên hệ trong Cài đặt, tạo danh mục, rồi thêm cuốn sách đầu
        tiên.
      </p>
      <div className="row">
        <Link className="button manage small" to="/quan-ly/cai-dat">
          Mở Cài đặt
        </Link>
        <Link className="button outline small" to="/quan-ly/danh-muc">
          Tạo danh mục
        </Link>
      </div>
    </div>
  )
}

type BookTableProps = {
  books: Book[]
  /** All books that the search finds, also on other pages. */
  total: number
  search: string
  setVisible: (book: Book, visible: boolean) => void
  onDeleted: (count: number, pageIsEmpty: boolean) => void
}

function BookTable({ books, total, search, setVisible, onDeleted }: BookTableProps) {
  // "All" includes the books on the other pages, which are not known here.
  const [selected, setSelected] = useState<number[] | 'all'>([])
  const [deletion, setDeletion] = useState<Deletion>()
  const ids = selected === 'all' ? books.map((book) => book.id) : selected
  const count = selected === 'all' ? total : selected.length

  const select = (id: number, on: boolean) => setSelected(on ? [...ids, id] : ids.filter((other) => other !== id))

  function deleteSelected() {
    const title = books.find((book) => book.id === ids[0])!.title
    setDeletion({ title, count, which: selected === 'all' ? { allFound: search } : { ids: selected } })
  }

  return (
    <>
      <div className="row between select-books">
        <label className="choice">
          <input
            type="checkbox"
            checked={count === total}
            onChange={(event) => setSelected(event.target.checked ? 'all' : [])}
          />
          Chọn tất cả {total} tựa sách
        </label>
        {count > 0 && (
          <button className="button danger small" onClick={deleteSelected}>
            Xóa {count} tựa sách đã chọn
          </button>
        )}
      </div>
      {deletion && (
        <DeleteBooks
          deletion={deletion}
          onClose={() => setDeletion(undefined)}
          onDeleted={() => {
            const gone = deletion.which.ids
            setDeletion(undefined)
            setSelected([])
            onDeleted(deletion.count, !gone || books.every((book) => gone.includes(book.id)))
          }}
        />
      )}
      <table className="table books">
        <thead>
          <tr>
            <th aria-label="Chọn" />
            <th aria-label="Ảnh bìa" />
            <th>Sách</th>
            <th>Tình trạng</th>
            <th className="right">Giá</th>
            <th className="right">Còn bán</th>
            <th>Hiển thị</th>
            <th aria-label="Thao tác" />
          </tr>
        </thead>
        <tbody>
          {books.map((book) => (
            <tr key={book.id}>
              <td className="select">
                <input
                  type="checkbox"
                  aria-label={`Chọn ${book.title}`}
                  checked={ids.includes(book.id)}
                  onChange={(event) => select(book.id, event.target.checked)}
                />
              </td>
              <td className="cover">
                <img className="photo" src={book.coverUrl} alt={`Bìa ${book.title}`} loading="lazy" />
              </td>
              <td className="title">
                <strong>{book.title}</strong>
                <div className="muted small">{book.author}</div>
              </td>
              <td className="state">
                <ConditionBar value={book.condition} />
              </td>
              <td className="price right">{formatPrice(book.price)}</td>
              <td className="right">
                {book.quantity > 0 ? `${book.quantity} cuốn` : <span className="problem">Hết sách</span>}
              </td>
              <td className="shown">
                {book.visible ? <span className="muted">Đang hiện</span> : <span className="pill cancelled">Đang ẩn</span>}
              </td>
              <td>
                <div className="actions">
                  <Link className="link" to={`/quan-ly/sach/${book.id}`} aria-label={`Sửa ${book.title}`}>
                    Sửa
                  </Link>
                  <button
                    className="link"
                    aria-label={`${book.visible ? 'Ẩn' : 'Hiện'} ${book.title}`}
                    onClick={() => setVisible(book, !book.visible)}
                  >
                    {book.visible ? 'Ẩn' : 'Hiện'}
                  </button>
                  <button
                    className="link"
                    aria-label={`Xóa ${book.title}`}
                    title="Xóa sách"
                    onClick={() => setDeletion({ title: book.title, count: 1, which: { ids: [book.id] } })}
                  >
                    <Icon name="trash" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
