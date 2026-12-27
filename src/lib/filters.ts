import { formatPrice } from './format.ts'
import { conditions, type Condition } from './labels.ts'

export type Filters = {
  search: string
  categories: number[]
  conditions: Condition[]
  minPrice?: number
  maxPrice?: number
}

const isCondition = (value: string): value is Condition => Object.hasOwn(conditions, value)
const isNumber = (value: string | null) => value !== null && /^\d{1,9}$/.test(value)

/** Reads the filters from the page address. Values that make no sense are ignored. */
export function readFilters(params: URLSearchParams): Filters {
  const price = (name: string) => (isNumber(params.get(name)) ? Number(params.get(name)) : undefined)
  return {
    search: params.get('q')?.trim() ?? '',
    categories: params.getAll('danh-muc').filter(isNumber).map(Number),
    conditions: params.getAll('tinh-trang').filter(isCondition),
    minPrice: price('gia-tu'),
    maxPrice: price('gia-den'),
  }
}

function toParams(filters: Filters, names: Record<keyof Filters, string>) {
  const params = new URLSearchParams()
  if (filters.search) params.set(names.search, filters.search)
  filters.categories.forEach((id) => params.append(names.categories, String(id)))
  filters.conditions.forEach((condition) => params.append(names.conditions, condition))
  if (filters.minPrice) params.set(names.minPrice, String(filters.minPrice))
  if (filters.maxPrice !== undefined) params.set(names.maxPrice, String(filters.maxPrice))
  return params
}

/** The filters for the page address. */
export const pageParams = (filters: Filters) =>
  toParams(filters, {
    search: 'q',
    categories: 'danh-muc',
    conditions: 'tinh-trang',
    minPrice: 'gia-tu',
    maxPrice: 'gia-den',
  })

/** The filters for the server. */
export const serverParams = (filters: Filters) =>
  toParams(filters, {
    search: 'q',
    categories: 'category',
    conditions: 'condition',
    minPrice: 'minPrice',
    maxPrice: 'maxPrice',
  })

/** The chosen conditions and prices in words, for example ["Như mới", "đến 50.000 ₫"]. */
export function describeFilters({ conditions: chosen, minPrice, maxPrice }: Filters): string[] {
  const words = chosen.map((condition) => conditions[condition].label)
  if (minPrice) words.push(`từ ${formatPrice(minPrice)}`)
  if (maxPrice !== undefined) words.push(`đến ${formatPrice(maxPrice)}`)
  return words
}
