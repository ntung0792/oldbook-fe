import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import type { components } from '../api/schema.d.ts'
import { ConditionBar } from '../components/ConditionBar.tsx'
import { Icon } from '../components/Icon.tsx'
import { Message } from '../components/Message.tsx'
import { ApiError } from '../lib/api.ts'
import { setQuantity, useCart } from '../lib/cart.ts'
import { formatPrice } from '../lib/format.ts'
import { conditions } from '../lib/labels.ts'
import { errorMessage } from '../lib/messages.ts'
import { useRestoredScroll } from '../lib/scroll.ts'
import { useApi } from '../lib/useApi.ts'
import { NotFoundPage } from './NotFoundPage.tsx'

type Book = components['schemas']['BookPage']

export function BookPage() {
  const { id } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { data: book, error } = useApi<Book>(`/books/${id}`)
  useRestoredScroll(book !== undefined)

  // 400 means that the address does not contain a book number.
  if (error instanceof ApiError && [400, 404].includes(error.status)) return <NotFoundPage />
  if (error !== undefined) return <Message kind="error">{errorMessage(error)}</Message>
  if (!book) return null

  const back = (
    <>
      <Icon name="back" /> Quay lại
    </>
  )
  return (
    <>
      <p className="back-to-list">
        {/* From the list it really goes back, so the list has the same search, page and position. */}
        {state?.fromCatalogue ? (
          <button className="link" onClick={() => navigate(-1)}>
            {back}
          </button>
        ) : (
          <Link className="link" to="/">
            {back}
          </Link>
        )}
      </p>
      <article className="book-page">
        <Photos photos={book.photos} title={book.title} />
        <div className="stack">
          <div>
            <h1>{book.title}</h1>
            <p className="muted author">{book.author}</p>
          </div>
          <p className="price">{formatPrice(book.price)}</p>
          <div className="panel stack condition-panel">
            <ConditionBar value={book.condition} />
            <p>{conditions[book.condition].description}</p>
            {book.conditionNotes && (
              <p className="own-lines">
                <strong>Ghi chú của tiệm:</strong> {book.conditionNotes}
              </p>
            )}
          </div>
          {book.quantity > 0 ? (
            <AddToCart book={book} />
          ) : (
            <>
              <Message>
                <strong>Sách này đã bán.</strong>
                <br />
                Tiệm không còn cuốn nào ở tình trạng này.
              </Message>
              <Link className="button outline" to="/">
                Xem sách đang bán
              </Link>
            </>
          )}
          <dl className="details">
            <dt>Danh mục</dt>
            <dd>{book.category}</dd>
            {book.publisher && (
              <>
                <dt>Nhà xuất bản</dt>
                <dd>{book.publisher}</dd>
              </>
            )}
            {book.publishedYear && (
              <>
                <dt>Năm xuất bản</dt>
                <dd>{book.publishedYear}</dd>
              </>
            )}
          </dl>
          {book.description && (
            <div>
              <h2>Giới thiệu</h2>
              <p className="own-lines">{book.description}</p>
            </div>
          )}
        </div>
      </article>
    </>
  )
}

function AddToCart({ book }: { book: Book }) {
  const inCart = useCart().find((entry) => entry.bookId === book.id)?.quantity ?? 0
  return (
    <div className="add-to-cart">
      <strong>Còn {book.quantity} cuốn</strong>
      <button
        className="button phone-wide"
        disabled={inCart >= book.quantity}
        onClick={() => setQuantity(book.id, book.title, inCart + 1)}
      >
        <Icon name="cart" /> Thêm vào giỏ
      </button>
      <output>
        {inCart > 0 && (
          <>
            Trong giỏ có {inCart} cuốn. <Link to="/gio-hang">Xem giỏ hàng</Link>
          </>
        )}
      </output>
    </div>
  )
}

function Photos({ photos, title }: { photos: Book['photos']; title: string }) {
  const [shown, setShown] = useState(0)
  return (
    <div>
      <img
        className="photo whole"
        src={photos[shown].largeUrl}
        alt={`${title}, ảnh ${shown + 1}`}
        // The small photo shows until the large one has arrived, which takes seconds on a slow connection.
        style={{ backgroundImage: `url(${photos[shown].smallUrl})` }}
      />
      {photos.length > 1 && (
        <div className="thumbnails">
          {photos.map((photo, i) => (
            <button
              key={photo.smallUrl}
              aria-label={`Xem ảnh ${i + 1}`}
              aria-pressed={i === shown}
              onClick={() => setShown(i)}
            >
              <img src={photo.smallUrl} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
