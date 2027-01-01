import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import type { components } from '../api/schema.d.ts'
import { ConditionBar } from '../components/ConditionBar.tsx'
import { Icon } from '../components/Icon.tsx'
import { LoadingFailed } from '../components/LoadingFailed.tsx'
import { Message } from '../components/Message.tsx'
import { Page } from '../components/Page.tsx'
import { ApiError } from '../lib/api.ts'
import { setQuantity, useCart } from '../lib/cart.ts'
import { formatPrice } from '../lib/format.ts'
import { conditions } from '../lib/labels.ts'
import { useRestoredScroll } from '../lib/scroll.ts'
import { useApi } from '../lib/useApi.ts'
import { NotFoundPage } from './NotFoundPage.tsx'

type Book = components['schemas']['BookPage']

export function BookPage() {
  const { id } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const { data: book, error, reload } = useApi<Book>(`/books/${id}`)
  useRestoredScroll(book !== undefined)

  // 400 means that the address does not contain a book number.
  if (error instanceof ApiError && [400, 404].includes(error.status)) return <NotFoundPage />

  const backText = (
    <>
      <Icon name="back" /> Quay lại
    </>
  )
  // From the list it really goes back, so the list has the same search, page and position.
  const back = state?.fromCatalogue ? (
    <button className="link back-to-list" onClick={() => navigate(-1)}>
      {backText}
    </button>
  ) : (
    <Link className="link back-to-list" to="/">
      {backText}
    </Link>
  )
  if (error !== undefined) {
    return (
      <Page above={back}>
        <LoadingFailed error={error} onRetry={reload} />
      </Page>
    )
  }
  return (
    <Page above={back} bare>
      {book ? <OpenBook book={book} /> : <LoadingBook />}
    </Page>
  )
}

/** The same book without text, so the page does not jump when the text arrives. */
function LoadingBook() {
  return (
    <div className="book-page loading">
      <div className="book-photos" />
      <div className="book-facts">
        <output className="muted">Đang tải sách…</output>
      </div>
    </div>
  )
}

/** The photos on the left page, and everything else on the right page. */
function OpenBook({ book }: { book: Book }) {
  const condition = conditions[book.condition]
  return (
    <article className="book-page">
      <Photos photos={book.photos} title={book.title} />
      <div className="stack book-facts">
        <div>
          <h1>{book.title}</h1>
          <p className="muted author">{book.author}</p>
        </div>
        <div className="price-row">
          <p className="price">{formatPrice(book.price)}</p>
          <ConditionBar value={book.condition} />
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
        <div className="slip">
          <h2>Phiếu sách</h2>
          <dl>
            <dt>Tình trạng</dt>
            <dd>
              <strong>{condition.label}.</strong> <span>{condition.description}</span>
            </dd>
            {book.conditionNotes && (
              <>
                <dt>Ghi chú của tiệm</dt>
                <dd className="own-lines">{book.conditionNotes}</dd>
              </>
            )}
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
        </div>
        {book.description && (
          <div>
            <h2>Giới thiệu</h2>
            <p className="own-lines">{book.description}</p>
          </div>
        )}
      </div>
    </article>
  )
}

/** On a phone this is a bar at the bottom of the screen, which repeats the price. */
function AddToCart({ book }: { book: Book }) {
  const inCart = useCart().find((entry) => entry.bookId === book.id)?.quantity ?? 0
  return (
    <div className="add-to-cart">
      <span className="card-price" aria-hidden="true">
        {formatPrice(book.price)}
      </span>
      <span className="left">Còn {book.quantity} cuốn</span>
      <button
        className="button"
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
    <div className="book-photos">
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
