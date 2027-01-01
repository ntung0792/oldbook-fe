import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { components } from '../api/schema.d.ts'
import { ConditionBar } from '../components/ConditionBar.tsx'
import { Dialog } from '../components/Dialog.tsx'
import { FilterForm, type Category } from '../components/FilterForm.tsx'
import { LoadingFailed } from '../components/LoadingFailed.tsx'
import { Page } from '../components/Page.tsx'
import { Pages, usePage } from '../components/Pages.tsx'
import { Radio } from '../components/Radio.tsx'
import { WallClock } from '../components/WallClock.tsx'
import { describeFilters, isSort, pageParams, readFilters, serverParams, sorts, type Filters } from '../lib/filters.ts'
import { formatPrice } from '../lib/format.ts'
import { useRestoredScroll } from '../lib/scroll.ts'
import { useApi } from '../lib/useApi.ts'

type BookList = components['schemas']['BookList']
type Book = components['schemas']['BookCard']

export function CataloguePage() {
  const [params, setParams] = useSearchParams()
  const [filterPanel, setFilterPanel] = useState(false)
  const [timesCleared, setTimesCleared] = useState(0)
  const filters = readFilters(params)
  const query = serverParams(filters)
  query.set('page', String(usePage()))

  const books = useApi<BookList>(`/books?${query}`)
  const categories = useApi<Category[]>('/categories').data ?? []
  useRestoredScroll(books.data !== undefined)

  const categoryNames = categories.filter((c) => filters.categories.includes(c.id)).map((c) => c.name)
  const otherFilters = describeFilters(filters)
  const hasPrice = filters.minPrice !== undefined || filters.maxPrice !== undefined
  const filterCount = filters.categories.length + filters.conditions.length + (hasPrice ? 1 : 0)
  // Everything is shown again, in the order that the customer chose.
  const cleared = pageParams({ search: '', categories: [], conditions: [], sort: filters.sort })
  const narrowed = filters.search !== '' || filterCount > 0

  function apply(next: Filters) {
    setFilterPanel(false)
    setParams(pageParams(next))
  }
  function clear() {
    setFilterPanel(false)
    setTimesCleared(timesCleared + 1)
    if (String(params) !== String(cleared)) setParams(cleared)
  }
  // A new key shows the right choices after the Back button or after clearing the filters. The count also empties
  // choices that were not applied yet.
  const filterForm = (
    <FilterForm
      key={`${timesCleared} ${params}`}
      categories={categories}
      filters={filters}
      onApply={apply}
      onClear={clear}
    />
  )

  const nothingFound = books.data?.total === 0 && narrowed
  const noBooksYet = books.data?.total === 0 && !narrowed
  // The heading also stays while books load, so the list for sorting keeps the keyboard focus.
  const heading = filters.search ? `Kết quả cho “${filters.search}”` : 'Sách đang bán'

  return (
    <Page
      bare
      width="wide"
      title={nothingFound ? 'Không tìm thấy sách phù hợp' : heading}
      below={
        noBooksYet ? (
          'Tiệm đang chuẩn bị sách. Mời bạn quay lại sau.'
        ) : books.data && !nothingFound ? (
          <>
            {books.data.total} tựa sách
            {narrowed ? (
              <>
                {categoryNames.length > 0 && ` trong ${categoryNames.join(', ')}`}
                {otherFilters.map((filter) => `, ${filter}`)}
              </>
            ) : (
              !filters.sort && ', mới đăng trước'
            )}
          </>
        ) : (
          !nothingFound && books.error === undefined && <output>Đang tải sách…</output>
        )
      }
      side={
        books.error === undefined &&
        !nothingFound && (
          <>
            <button className="button outline small phone-only" onClick={() => setFilterPanel(true)}>
              Bộ lọc{filterCount > 0 && ` (${filterCount})`}
            </button>
            <label className="sort">
              Sắp xếp theo:
              <select
                className="input"
                value={filters.sort ?? ''}
                onChange={({ target: { value } }) => apply({ ...filters, sort: isSort(value) ? value : undefined })}
              >
                <option value="">Mặc định</option>
                {Object.entries(sorts).map(([name, { label }]) => (
                  <option key={name} value={name}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </>
        )
      }
    >
      <div className="catalogue">
        <aside aria-label="Bộ lọc">{filterForm}</aside>
        <section>
          {books.error === undefined && !nothingFound && <Radio />}
          {books.error !== undefined && (
            <div className="paper">
              <LoadingFailed error={books.error} onRetry={books.reload} />
            </div>
          )}
          {nothingFound && (
            <NoResults search={filters.search} filters={[...categoryNames, ...otherFilters]} all={`/?${cleared}`} />
          )}
          {books.error === undefined && !books.data && <EmptyShelves />}
          {noBooksYet && (
            <div className="no-books">
              <EmptyShelves />
            </div>
          )}
          {books.data && books.data.total > 0 && (
            <>
              <Shelves>
                {books.data.books.map((book, i) => (
                  <li key={book.id}>
                    {/* The first row is visible at once. Other covers load when they come near the screen. */}
                    <BookCard book={book} loading={i < 4 ? 'eager' : 'lazy'} />
                  </li>
                ))}
              </Shelves>
              <Pages total={books.data.pages} />
            </>
          )}
        </section>
        <WallClock />
      </div>
      {filterPanel && (
        <Dialog title="Bộ lọc" sheet onClose={() => setFilterPanel(false)}>
          {filterForm}
        </Dialog>
      )}
    </Page>
  )
}

type NoResultsProps = { search: string; filters: string[]; /** The address of all books. */ all: string }

function NoResults({ search, filters, all }: NoResultsProps) {
  return (
    <div className="paper">
      <div className="stack">
        <p>
          Chưa có sách{search && ` “${search}”`}
          {filters.length > 0 && ` khớp với các bộ lọc: ${filters.join(', ')}`}.
        </p>
        <Link className="button outline" to={all}>
          Quay lại
        </Link>
      </div>
    </div>
  )
}

function Shelves({ children }: { children: ReactNode }) {
  return (
    <div className="case">
      <ul className="book-grid">{children}</ul>
    </div>
  )
}

/** Shown while the books are loading, and without the places for books in a store that has none yet. */
function EmptyShelves() {
  return (
    <div aria-hidden="true">
      <Shelves>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((place) => (
          <li key={place}>
            <div className="book-card empty">
              <span className="photo" />
              <span className="plank" />
              <span className="label">
                <i />
                <i />
                <i />
              </span>
            </div>
          </li>
        ))}
      </Shelves>
    </div>
  )
}

function BookCard({ book, loading }: { book: Book; loading: 'eager' | 'lazy' }) {
  return (
    <Link className="book-card" to={`/sach/${book.id}`} state={{ fromCatalogue: true }}>
      <img className="photo" src={book.coverUrl} alt="" loading={loading} />
      <span className="plank" />
      <span className="label">
        <strong>{book.title}</strong>
        <span className="muted author">{book.author}</span>
        <span className="buy">
          <span className="card-price">{formatPrice(book.price)}</span>
          <ConditionBar value={book.condition} />
        </span>
      </span>
    </Link>
  )
}
