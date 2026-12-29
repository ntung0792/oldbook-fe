import { expect, test } from 'vitest'
import { readDay, showDay } from './day.ts'

test('shows a day in the Vietnamese order', () => {
  expect(showDay('2026-12-29')).toBe('29/12/2026')
})

test.each([
  ['29/12/2026', '2026-12-29'],
  [' 1/2/2026 ', '2026-02-01'],
  ['01-02-2026', '2026-02-01'],
  ['1.2.2026', '2026-02-01'],
  ['29122026', '2026-12-29'],
  ['29/02/2028', '2028-02-29'],
  ['29/02/2026', undefined],
  ['31/04/2026', undefined],
  ['12/29/2026', undefined],
  ['29/12/26', undefined],
  ['2026-12-29', undefined],
  ['hôm nay', undefined],
  ['', undefined],
])('reads "%s"', (text, day) => {
  expect(readDay(text)).toBe(day)
})
