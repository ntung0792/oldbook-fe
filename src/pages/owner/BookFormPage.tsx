import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { components } from '../../api/schema.d.ts'
import { ConditionBar } from '../../components/ConditionBar.tsx'
import { SelectField, TextAreaField, TextField } from '../../components/Field.tsx'
import { LoadingFailed } from '../../components/LoadingFailed.tsx'
import { Message } from '../../components/Message.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { formatNumber } from '../../lib/format.ts'
import { readAmount, useSubmit } from '../../lib/forms.ts'
import { conditions, type Condition } from '../../lib/labels.ts'
import { errorMessage, fieldMessage } from '../../lib/messages.ts'
import { useApi } from '../../lib/useApi.ts'
import { PhotosField, type Photo } from './PhotosField.tsx'

type Book = components['schemas']['OwnerBook']
type Category = components['schemas']['CategoryWithCount']

const conditionNames = Object.keys(conditions) as Condition[]

export function AddBookPage() {
  const categories = useApi<Category[]>('/admin/categories')
  return (
    <>
      <BackToBooks />
      <h1>Thêm sách</h1>
      {categories.error !== undefined && <LoadingFailed error={categories.error} onRetry={categories.reload} />}
      {categories.data && <BookForm categories={categories.data} />}
    </>
  )
}

export function EditBookPage() {
  const { id } = useParams()
  const categories = useApi<Category[]>('/admin/categories')
  const book = useApi<Book>(`/admin/books/${id}`)
  const error = book.error ?? categories.error
  function reload() {
    if (book.error !== undefined) book.reload()
    if (categories.error !== undefined) categories.reload()
  }
  return (
    <>
      <BackToBooks />
      <h1>Sửa sách</h1>
      {error !== undefined && <LoadingFailed error={error} onRetry={reload} />}
      {categories.data && book.data && <BookForm categories={categories.data} book={book.data} />}
    </>
  )
}

function BackToBooks() {
  return (
    <p className="small back">
      <Link to="/quan-ly/sach">‹ Tất cả sách</Link>
    </p>
  )
}

/** Adds a book, or changes `book` when it is given. */
function BookForm({ categories, book }: { categories: Category[]; book?: Book }) {
  const navigate = useNavigate()
  const [photos, setPhotos] = useState<Photo[]>(book?.photos ?? [])
  const [uploading, setUploading] = useState(false)
  const [condition, setCondition] = useState(book?.condition)
  const [quantity, setQuantity] = useState(String(book?.quantity ?? 1))
  // The server refuses to save when an order has changed the quantity since the form showed this number.
  const [loadedQuantity, setLoadedQuantity] = useState(book?.quantity)
  const [conflict, setConflict] = useState<{ before?: number; now: number }>()
  const conflictMessage = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // The message is at the top of a long form, and the focus also scrolls to it.
    if (conflict) conflictMessage.current?.focus()
  }, [conflict])

  const { onSubmit, error } = useSubmit(async (values) => {
    setConflict(undefined)
    const input = {
      title: values.get('title'),
      author: values.get('author'),
      categoryId: Number(values.get('categoryId')) || null,
      condition,
      conditionNotes: values.get('conditionNotes'),
      price: readAmount(values, 'price'),
      quantity: readAmount(values, 'quantity'),
      loadedQuantity,
      visible: values.has('visible'),
      photoIds: photos.map((photo) => photo.id),
      publisher: values.get('publisher'),
      publishedYear: readAmount(values, 'publishedYear'),
      description: values.get('description'),
    }
    try {
      await (book ? api('PUT', `/admin/books/${book.id}`, input) : api('POST', '/admin/books', input))
    } catch (e) {
      if (e instanceof ApiError && e.details.quantity !== undefined) {
        setConflict({ before: loadedQuantity, now: e.details.quantity })
        setLoadedQuantity(e.details.quantity)
        setQuantity(String(e.details.quantity))
      }
      throw e
    }
    await navigate('/quan-ly/sach')
  })

  const notesRequired = condition === 'FAIR' || condition === 'WORN'
  const conditionError = fieldMessage(error, 'condition', { REQUIRED: 'Hãy chọn tình trạng sách.' })

  return (
    <form className="stack book-form" onSubmit={onSubmit}>
      {conflict && (
        <div ref={conflictMessage} tabIndex={-1}>
          <Message kind="warning" announce>
            <strong>Chưa lưu: số lượng vừa thay đổi vì có đơn hàng mới.</strong>
            <br />
            Hiện còn {conflict.now} cuốn, trước đó là {conflict.before}. Kiểm tra lại số lượng rồi lưu.
          </Message>
        </div>
      )}
      <PhotosField
        photos={photos}
        setPhotos={setPhotos}
        uploading={uploading}
        setUploading={setUploading}
        error={photos.length === 0 ? fieldMessage(error, 'photoIds', { REQUIRED: 'Cần ít nhất một ảnh.' }) : undefined}
      />
      <TextField
        label="Tên sách"
        name="title"
        defaultValue={book?.title}
        error={fieldMessage(error, 'title', { LENGTH: 'Tên sách có tối đa 200 ký tự.' })}
      />
      <div className="two-columns">
        <TextField
          label="Tác giả"
          name="author"
          defaultValue={book?.author}
          hint="Có thể ghi “Nhiều tác giả” hoặc “Không rõ”."
          error={fieldMessage(error, 'author', { LENGTH: 'Tên tác giả có tối đa 200 ký tự.' })}
        />
        <SelectField
          label="Danh mục"
          name="categoryId"
          defaultValue={book?.categoryId ?? ''}
          hint={
            categories.length === 0 && (
              <>
                Chưa có danh mục nào. <Link to="/quan-ly/danh-muc">Tạo danh mục</Link>
              </>
            )
          }
          error={fieldMessage(error, 'categoryId', {
            REQUIRED: 'Hãy chọn danh mục.',
            INVALID: 'Danh mục này không còn nữa. Hãy chọn danh mục khác.',
          })}
        >
          <option value="" disabled>
            Chọn danh mục
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </SelectField>
      </div>
      <fieldset
        role="radiogroup"
        tabIndex={-1}
        aria-invalid={conditionError ? true : undefined}
        aria-describedby={conditionError ? 'condition-error' : undefined}
      >
        <legend>Tình trạng</legend>
        {conditionNames.map((name) => (
          <label key={name} className="choice">
            <input
              type="radio"
              name="condition"
              checked={condition === name}
              onChange={() => setCondition(name)}
            />
            <span>
              <ConditionBar value={name} />
              <small>{conditions[name].description}</small>
            </span>
          </label>
        ))}
        {conditionError && (
          <p id="condition-error" className="field-error">
            {conditionError}
          </p>
        )}
      </fieldset>
      <TextAreaField
        label="Ghi chú tình trạng"
        name="conditionNotes"
        optional={!notesRequired}
        placeholder={notesRequired ? 'Mô tả chỗ hư hao' : undefined}
        defaultValue={book?.conditionNotes}
        error={fieldMessage(error, 'conditionNotes', {
          REQUIRED: 'Sách Khá hoặc Cũ nhiều cần có ghi chú tình trạng.',
          LENGTH: 'Ghi chú có tối đa 1.000 ký tự.',
        })}
      />
      <div className="two-columns">
        <TextField
          label="Giá bán (₫)"
          name="price"
          inputMode="numeric"
          defaultValue={book && formatNumber(book.price)}
          error={fieldMessage(error, 'price', {
            INVALID: 'Nhập số tiền, ví dụ 45.000.',
            RANGE: 'Giá bán từ 1.000 ₫ đến 100.000.000 ₫.',
          })}
        />
        <TextField
          label="Số lượng còn bán"
          name="quantity"
          inputMode="numeric"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          hint="Không tính sách đã nằm trong đơn."
          error={fieldMessage(error, 'quantity', {
            INVALID: 'Nhập số từ 0 đến 999.',
            RANGE: 'Nhập số từ 0 đến 999.',
          })}
        />
      </div>
      <div className="two-columns">
        <TextField
          label="Nhà xuất bản"
          name="publisher"
          optional
          defaultValue={book?.publisher}
          error={fieldMessage(error, 'publisher', { LENGTH: 'Tên nhà xuất bản có tối đa 200 ký tự.' })}
        />
        <TextField
          label="Năm xuất bản"
          name="publishedYear"
          inputMode="numeric"
          optional
          defaultValue={book?.publishedYear}
          error={fieldMessage(error, 'publishedYear', {
            INVALID: 'Nhập năm gồm bốn chữ số.',
            RANGE: 'Nhập năm gồm bốn chữ số.',
          })}
        />
      </div>
      <TextAreaField
        label="Giới thiệu"
        name="description"
        optional
        defaultValue={book?.description}
        error={fieldMessage(error, 'description', { LENGTH: 'Phần giới thiệu có tối đa 5.000 ký tự.' })}
      />
      <label className="choice">
        <input type="checkbox" name="visible" defaultChecked={book?.visible ?? true} />
        Hiện sách này trên trang bán
      </label>
      {error !== undefined && !conflict && <Message kind="error">{errorMessage(error)}</Message>}
      <div className="row">
        <button className="button" disabled={uploading}>
          Lưu sách
        </button>
        <Link className="button outline" to="/quan-ly/sach">
          Hủy
        </Link>
      </div>
    </form>
  )
}
