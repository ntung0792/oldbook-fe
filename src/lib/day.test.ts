import { expect, test } from 'vitest'
import { monthWeeks, readDay, showDay } from './day.ts'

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

test('the weeks of a month begin on Monday', () => {
  const january = monthWeeks(2027, 0)
  expect(january).toHaveLength(5)
  expect(january[0]).toEqual([undefined, undefined, undefined, undefined, 1, 2, 3])
  expect(january[4]).toEqual([25, 26, 27, 28, 29, 30, 31])
  // A leap year, a month that fits in four weeks, and one that needs six.
  expect(monthWeeks(2028, 1).flat().filter(Boolean)).toHaveLength(29)
  expect(monthWeeks(2027, 1)).toHaveLength(4)
  expect(monthWeeks(2027, 4)).toHaveLength(6)
})
