import type { ErrorDetails } from './api.ts'
import type { CartLine } from './cart.ts'
import { formatPrice } from './format.ts'
import type { Condition } from './labels.ts'

/** The books and amounts that the customer sees before ordering. */
export type Offer = {
  books: { bookId: number; title: string; condition: Condition; price: number; quantity: number }[]
  deliveryFee: number
  /** The amount that makes the delivery free. Missing when it is not the reason. */
  freeDeliveryFrom?: number
}

export const orderedBooks = (lines: CartLine[]): Offer['books'] =>
  lines.flatMap(({ bookId, title, quantity, book }) =>
    book ? [{ bookId, title, quantity, condition: book.condition, price: book.price }] : [],
  )

export const totalOf = (books: Offer['books']) => books.reduce((sum, book) => sum + book.price * book.quantity, 0)

/** The offer with the new prices from the server's refusal. */
export function applyChanges(offer: Offer, { prices = [], deliveryFee, freeDeliveryFrom }: ErrorDetails): Offer {
  return {
    books: offer.books.map((book) => ({
      ...book,
      price: prices.find((p) => p.bookId === book.bookId)?.price ?? book.price,
    })),
    deliveryFee: deliveryFee ?? offer.deliveryFee,
    freeDeliveryFrom: deliveryFee === undefined ? offer.freeDeliveryFrom : freeDeliveryFrom,
  }
}

/** One sentence for each price that changed. */
export function describeChanges(offer: Offer, changed: Offer): string[] {
  const sentence = (what: string, from: number, to: number) =>
    from === to ? [] : [`${what} đổi từ ${formatPrice(from)} thành ${formatPrice(to)}.`]
  return [
    ...offer.books.flatMap((book, i) => sentence(`“${book.title}”`, book.price, changed.books[i].price)),
    ...sentence('Phí giao hàng', offer.deliveryFee, changed.deliveryFee),
  ]
}
