import type { components } from '../../api/schema.d.ts'
import { ApiError } from '../../lib/api.ts'

export type OwnerOrder = components['schemas']['OwnerOrder']

/** Saves a change to one part of the order, and shows the order as it is afterwards. */
export type SaveOrder = (part: 'status' | 'payment' | 'delivery' | 'shipping' | 'note', change: object) => Promise<void>

/** Somebody changed the order after this page had loaded it, so nothing was saved. */
export const isOutdated = (error: unknown): error is ApiError =>
  error instanceof ApiError && error.code === 'ORDER_CHANGED'
