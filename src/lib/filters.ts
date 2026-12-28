import { formatPrice } from './format.ts'
import { conditions, type Condition } from './labels.ts'

/** The ways to sort books, by their name in the page address. Without one, the newest books are first. */
export const sorts = {
  'ten-a-z': { label: 'A -> Z', server: 'TITLE_ASC' },
  'ten-z-a': { label: 'Z -> A', server: 'TITLE_DESC' },
  'gia-tang': { label: 'Giá tăng dần', server: 'PRICE_ASC' },
  'gia-giam': { label: 'Giá giảm dần', server: 'PRICE_DESC' },
  'tinh-trang': { label: 'Tình trạng tốt nhất', server: 'CONDITION' },
} as const
export type Sort = keyof typeof sorts

export type Filters = {
  search: string
  categories: number[]
  conditions: Condition[]
  minPrice?: number
  maxPrice?: number
  sort?: Sort
}

const isCondition = (value: string): value is Condition => Object.hasOwn(conditions, value)
export const isSort = (value: string | null): value is Sort => value !== null && Object.hasOwn(sorts, value)
const isNumber = (value: string | null) => value !== null && /^\d{1,9}$/.test(value)

/** Reads the filters from the page address. Values that make no sense are ignored. */
export function readFilters(params: URLSearchParams): Filters {
  const price = (name: string) => (isNumber(params.get(name)) ? Number(params.get(name)) : undefined)
  const sort = params.get('sap-xep')
  return {
    search: params.get('q')?.trim() ?? '',
    categories: params.getAll('danh-muc').filter(isNumber).map(Number),
    conditions: params.getAll('tinh-trang').filter(isCondition),
    minPrice: price('gia-tu'),
    maxPrice: price('gia-den'),
    sort: isSort(sort) ? sort : undefined,
  }
}

function toParams(filters: Filters, names: Record<Exclude<keyof Filters, 'sort'>, string>) {
  const params = new URLSearchParams()
  if (filters.search) params.set(names.search, filters.search)
  filters.categories.forEach((id) => params.append(names.categories, String(id)))
  filters.conditions.forEach((condition) => params.append(names.conditions, condition))
  if (filters.minPrice) params.set(names.minPrice, String(filters.minPrice))
  if (filters.maxPrice !== undefined) params.set(names.maxPrice, String(filters.maxPrice))
  return params
}

/** The filters for the page address. */
export function pageParams(filters: Filters) {
  const params = toParams(filters, {
    search: 'q',
    categories: 'danh-muc',
    conditions: 'tinh-trang',
    minPrice: 'gia-tu',
    maxPrice: 'gia-den',
  })
  if (filters.sort) params.set('sap-xep', filters.sort)
  return params
}

/** The filters for the server. */
export function serverParams(filters: Filters) {
  const params = toParams(filters, {
    search: 'q',
    categories: 'category',
    conditions: 'condition',
    minPrice: 'minPrice',
    maxPrice: 'maxPrice',
  })
  if (filters.sort) params.set('sort', sorts[filters.sort].server)
  return params
}

/** The chosen conditions and prices in words, for example ["Như mới", "đến 50.000 ₫"]. */
export function describeFilters({ conditions: chosen, minPrice, maxPrice }: Filters): string[] {
  const words = chosen.map((condition) => conditions[condition].label)
  if (minPrice) words.push(`từ ${formatPrice(minPrice)}`)
  if (maxPrice !== undefined) words.push(`đến ${formatPrice(maxPrice)}`)
  return words
}
