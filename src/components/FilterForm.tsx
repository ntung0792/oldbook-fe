import type { components } from '../api/schema.d.ts'
import type { Filters } from '../lib/filters.ts'
import { formatPrice } from '../lib/format.ts'
import { readAmount, useSubmit } from '../lib/forms.ts'
import { conditions, type Condition } from '../lib/labels.ts'
import { fieldMessage } from '../lib/messages.ts'
import { ConditionBar } from './ConditionBar.tsx'
import { TextField } from './Field.tsx'

export type Category = components['schemas']['CategoryWithCount']

type FilterFormProps = {
  categories: Category[]
  filters: Filters
  onApply: (filters: Filters) => void
  onClear: () => void
}

export function FilterForm({ categories, filters, onApply, onClear }: FilterFormProps) {
  const { onSubmit, error } = useSubmit(async (values) => {
    onApply({
      search: filters.search,
      categories: values.getAll('category').map(Number),
      conditions: values.getAll('condition') as Condition[],
      minPrice: readAmount(values, 'minPrice') ?? undefined,
      maxPrice: readAmount(values, 'maxPrice') ?? undefined,
    })
  })
  const priceMessages = { INVALID: 'Nhập số tiền, ví dụ 50.000.', RANGE: 'Số tiền quá lớn.' }

  return (
    <form className="stack filters" onSubmit={onSubmit}>
      <fieldset>
        <legend>Danh mục</legend>
        {categories.map((category) => (
          <label key={category.id} className="choice">
            <input
              type="checkbox"
              name="category"
              value={category.id}
              defaultChecked={filters.categories.includes(category.id)}
            />
            {category.name}{' '}
            <span className="count">{category.bookCount}</span>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Tình trạng</legend>
        {(Object.keys(conditions) as Condition[]).map((name) => (
          <label key={name} className="choice">
            <input
              type="checkbox"
              name="condition"
              value={name}
              defaultChecked={filters.conditions.includes(name)}
            />
            <ConditionBar value={name} />
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Giá</legend>
        <div className="prices">
          <TextField
            label="Từ"
            name="minPrice"
            inputMode="numeric"
            placeholder="0 ₫"
            defaultValue={filters.minPrice && formatPrice(filters.minPrice)}
            error={fieldMessage(error, 'minPrice', priceMessages)}
          />
          <TextField
            label="Đến"
            name="maxPrice"
            inputMode="numeric"
            placeholder="Tối đa"
            defaultValue={filters.maxPrice === undefined ? '' : formatPrice(filters.maxPrice)}
            error={fieldMessage(error, 'maxPrice', priceMessages)}
          />
        </div>
      </fieldset>
      <div className="filter-buttons">
        <button className="button small">Áp dụng bộ lọc</button>
        <button type="button" className="button outline small" onClick={onClear}>
          Bỏ lọc
        </button>
      </div>
    </form>
  )
}
