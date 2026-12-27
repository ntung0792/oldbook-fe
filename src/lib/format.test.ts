import { expect, test } from 'vitest'
import { formatDate, formatDateTime, formatPhone, formatPrice } from './format.ts'

test('formats prices in the Vietnamese way', () => {
  expect(formatPrice(45000)).toBe('45.000\u00a0₫')
  expect(formatPrice(0)).toBe('0\u00a0₫')
  expect(formatPrice(100000000)).toBe('100.000.000\u00a0₫')
})

test('formats times in Vietnam time, also when that is already the next day', () => {
  expect(formatDateTime('2026-12-27T04:20:00Z')).toBe('27/12/2026 11:20')
  expect(formatDateTime('2026-12-31T17:05:00Z')).toBe('01/01/2027 00:05')
  expect(formatDate('2026-12-31T17:05:00Z')).toBe('01/01/2027')
})

test('groups the digits of a phone number', () => {
  expect(formatPhone('0900000123')).toBe('0900 000 123')
})
