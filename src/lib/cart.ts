import { useSyncExternalStore } from 'react'
import type { components } from '../api/schema.d.ts'
import { useApi } from './useApi.ts'

/** What the browser remembers about a book. The title is only shown when the store has hidden the book. */
export type CartEntry = { bookId: number; title: string; quantity: number }

type CheckedCart = components['schemas']['Cart']
export type CartLine = CartEntry & CheckedCart['items'][number]

const KEY = 'cart'

function load(): CartEntry[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]') as CartEntry[]
    return saved.filter((entry) => Number.isInteger(entry.bookId) && entry.quantity > 0)
  } catch {
    // The browser does not allow storage, or the saved text is damaged.
    return []
  }
}

let cart = load()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function show(changed: CartEntry[]) {
  cart = changed
  listeners.forEach((listener) => listener())
}

// Another tab changed the cart.
window.addEventListener('storage', () => show(load()))

/** The cart is kept in the browser, so it is still there after the page was closed. */
export const useCart = () => useSyncExternalStore(subscribe, () => cart)

function saveCart(changed: CartEntry[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(changed))
  } catch {
    // Without storage, the cart works until the page is closed.
  }
  show(changed)
}

/** Changes the number of copies, or adds the book when it is not in the cart yet. */
export function setQuantity(bookId: number, title: string, quantity: number) {
  const entry = { bookId, title, quantity }
  const known = cart.some((e) => e.bookId === bookId)
  saveCart(known ? cart.map((e) => (e.bookId === bookId ? entry : e)) : [...cart, entry])
}

export function removeFromCart(...bookIds: number[]) {
  saveCart(cart.filter((entry) => !bookIds.includes(entry.bookId)))
}

export const countCopies = (entries: { quantity: number }[]) => entries.reduce((sum, e) => sum + e.quantity, 0)

/** Asks the server for the current price and number of copies of every book in the cart. */
export function useCheckedCart(entries: CartEntry[]) {
  // While a change is being checked, the last answer stays visible.
  const { latest: checked, error, reload } = useApi<CheckedCart>('/cart/check', {
    items: entries.map(({ bookId, quantity }) => ({ bookId, quantity })),
  })
  const lines = entries.flatMap((entry): CartLine[] => {
    const item = checked?.items.find((i) => i.bookId === entry.bookId)
    return item ? [{ ...entry, ...item }] : []
  })
  return { checked, lines, error, reload }
}

/** Whether the cart must be changed before it can be ordered. */
export const needsChange = (lines: CartLine[], maxCopies: number) =>
  lines.some((line) => line.available < line.quantity) || countCopies(lines) > maxCopies
