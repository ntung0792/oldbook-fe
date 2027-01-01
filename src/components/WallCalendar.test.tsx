import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { WallCalendar } from './WallCalendar.tsx'

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const title = () => screen.getByRole('button', { name: /, (chọn|trở lại)/ }).textContent
const marked = (page: HTMLElement) => page.querySelector('[aria-current]')?.textContent
const today = new Date(2027, 0, 31)

test('marks today and goes to the next month at midnight', () => {
  const { container, rerender } = render(<WallCalendar today={today} />)
  expect([title(), marked(container)]).toEqual(['Tháng 1, 2027', '31'])
  rerender(<WallCalendar today={new Date(2027, 1, 1)} />)
  expect([title(), marked(container)]).toEqual(['Tháng 2, 2027', '1'])
})

test('shows other months without a mark, and goes back to today', async () => {
  const { container } = render(<WallCalendar today={today} />)
  expect(screen.queryByRole('button', { name: 'Về hôm nay' })).not.toBeInTheDocument()
  await click('Tháng trước')
  expect([title(), marked(container)]).toEqual(['Tháng 12, 2026', undefined])
  await click('Tháng sau')
  await click('Tháng sau')
  expect([title(), marked(container)]).toEqual(['Tháng 2, 2027', undefined])
  expect(screen.getAllByRole('cell').filter((cell) => cell.textContent)).toHaveLength(28)
  await click('Về hôm nay')
  expect([title(), marked(container)]).toEqual(['Tháng 1, 2027', '31'])
  expect(screen.queryByRole('button', { name: 'Về hôm nay' })).not.toBeInTheDocument()
  // The clicked button is gone, so the keyboard goes on at the title.
  expect(screen.getByRole('button', { name: 'Tháng 1, 2027, chọn tháng' })).toHaveFocus()
})

test('puts a ring around any one day, and today keeps its mark', async () => {
  const { container } = render(<WallCalendar today={today} />)
  const ringed = () => screen.queryAllByRole('button', { pressed: true }).map((day) => day.textContent)
  await click('15')
  await click('20')
  expect([ringed(), marked(container)]).toEqual([['20'], '31'])
  // The ring belongs to one date, not to the same day of every month.
  await click('Tháng sau')
  expect(ringed()).toEqual([])
  await click('Tháng trước')
  expect(ringed()).toEqual(['20'])
  await click('20')
  expect(ringed()).toEqual([])
  await click('31')
  expect([ringed(), marked(container)]).toEqual([['31'], '31'])
  await click('Về hôm nay')
  expect([ringed(), marked(container)]).toEqual([[], '31'])
  expect(screen.queryByRole('button', { name: 'Về hôm nay' })).not.toBeInTheDocument()
})

test('finds a date that is far away by its year and month', async () => {
  const { container } = render(<WallCalendar today={today} />)
  await click('Tháng 1, 2027, chọn tháng')
  expect([title(), marked(container)]).toEqual(['2027', 'Th 1'])
  await click('Năm trước')
  expect([title(), marked(container)]).toEqual(['2026', undefined])
  await click('2026, chọn năm')
  expect([title(), marked(container)]).toEqual(['2016 – 2027', '2027'])
  for (let i = 0; i < 3; i++) await click('12 năm trước')
  expect([title(), marked(container)]).toEqual(['1980 – 1991', undefined])
  await click('1990')
  await click('Th 9')
  expect([title(), marked(container)]).toEqual(['Tháng 9, 1990', undefined])
  // The first of September 1990 was a Saturday.
  expect(screen.getAllByRole('row')[1].children[5]).toHaveTextContent('1')
})
