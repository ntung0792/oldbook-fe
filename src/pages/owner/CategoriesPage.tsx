import { useState } from 'react'
import type { components } from '../../api/schema.d.ts'
import { TextField } from '../../components/Field.tsx'
import { LoadingFailed } from '../../components/LoadingFailed.tsx'
import { Message } from '../../components/Message.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { useSubmit } from '../../lib/forms.ts'
import { errorMessage, fieldMessage } from '../../lib/messages.ts'
import { useApi } from '../../lib/useApi.ts'

type Category = components['schemas']['CategoryWithCount']

export function CategoriesPage() {
  const { data, error, reload } = useApi<Category[]>('/admin/categories')
  const [deleteError, setDeleteError] = useState<unknown>()

  async function remove(category: Category) {
    setDeleteError(undefined)
    try {
      await api('DELETE', `/admin/categories/${category.id}`)
    } catch (e) {
      setDeleteError(e)
    }
    // Also after an error, because a book may have been added to the category in the meantime.
    reload()
  }

  return (
    <>
      <h1>Danh mục</h1>
      <div className="new-category">
        <NameForm
          label="Tên danh mục mới"
          placeholder="Ví dụ: Truyện tranh"
          button="Thêm"
          save={async (name) => {
            await api('POST', '/admin/categories', { name })
            reload()
          }}
        />
      </div>
      {error !== undefined && <LoadingFailed error={error} onRetry={reload} />}
      {error === undefined && deleteError !== undefined && (
        <Message kind="error">{errorMessage(deleteError)}</Message>
      )}
      {data?.length === 0 && <p>Chưa có danh mục nào.</p>}
      {data && data.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>Danh mục</th>
              <th>Số tựa sách</th>
              <th aria-label="Thao tác" />
            </tr>
          </thead>
          <tbody>
            {data.map((category) => (
              <CategoryRow key={category.id} category={category} onRenamed={reload} onDelete={() => remove(category)} />
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}

type CategoryRowProps = { category: Category; onRenamed: () => void; onDelete: () => void }

function CategoryRow({ category, onRenamed, onDelete }: CategoryRowProps) {
  const [form, setForm] = useState<'unused' | 'open' | 'closed'>('unused')

  if (form === 'open') {
    return (
      <tr>
        <td colSpan={3} className="full">
          <NameForm
            label={`Đổi tên “${category.name}”`}
            name={category.name}
            button="Lưu"
            save={async (name) => {
              await api('PUT', `/admin/categories/${category.id}`, { name })
              setForm('closed')
              onRenamed()
            }}
            onCancel={() => setForm('closed')}
          />
        </td>
      </tr>
    )
  }
  return (
    <tr>
      <td>
        <strong>{category.name}</strong>
      </td>
      <td className="muted">{category.bookCount} tựa</td>
      <td className="full">
        <div className="actions">
          <button
            className="link"
            aria-label={`Đổi tên ${category.name}`}
            // The focus returns here when the form closes.
            // oxlint-disable-next-line jsx-a11y/no-autofocus
            autoFocus={form === 'closed'}
            onClick={() => setForm('open')}
          >
            Đổi tên
          </button>
          {category.bookCount > 0 ? (
            <span className="muted">Đang có sách, không thể xóa</span>
          ) : (
            <button className="link danger" aria-label={`Xóa ${category.name}`} onClick={onDelete}>
              Xóa
            </button>
          )}
        </div>
      </td>
    </tr>
  )
}

type NameFormProps = {
  label: string
  /** The current name, when renaming. */
  name?: string
  placeholder?: string
  button: string
  save: (name: FormDataEntryValue | null) => Promise<void>
  onCancel?: () => void
}

function NameForm({ label, name, placeholder, button, save, onCancel }: NameFormProps) {
  const { onSubmit, error } = useSubmit(async (values, form) => {
    await save(values.get('name'))
    form.reset()
  })
  const taken = error instanceof ApiError && error.code === 'CATEGORY_NAME_TAKEN'
  const nameError = taken
    ? 'Tên này đã được dùng.'
    : fieldMessage(error, 'name', { LENGTH: 'Tên danh mục có tối đa 100 ký tự.' })
  const size = onCancel ? 'small' : ''

  return (
    <form onSubmit={onSubmit}>
      <div className="name-form">
        <TextField
          label={label}
          name="name"
          defaultValue={name}
          placeholder={placeholder}
          // The owner just pressed "Đổi tên", so the focus moves on to the name.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={name !== undefined}
          error={nameError}
        />
        <button className={`button ${size}`}>{button}</button>
        {onCancel && (
          <button type="button" className={`button outline ${size}`} onClick={onCancel}>
            Hủy
          </button>
        )}
      </div>
      {error !== undefined && !nameError && <Message kind="error">{errorMessage(error)}</Message>}
    </form>
  )
}
