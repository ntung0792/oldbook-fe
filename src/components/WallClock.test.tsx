import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { WallClock } from './WallClock.tsx'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const angles = (page: HTMLElement) =>
  [...page.querySelectorAll('.hand, .second-hand')].map((hand) => Number(/\((\S+)/.exec(hand.getAttribute('transform')!)![1]))

test('the hands show the time and move every second', () => {
  vi.setSystemTime(new Date(2027, 0, 1, 15, 30, 0))
  const { container } = render(<WallClock />)
  // Half past three: the hour hand is between III and IV.
  expect(angles(container).map((angle) => angle % 360)).toEqual([105, 180, 0])
  act(() => vi.advanceTimersByTime(15_000))
  expect(angles(container)[1]).toBeCloseTo(181.5)
  expect(angles(container)[2]).toBe(90)
})

test('the calendar marks today and goes to the next month at midnight', () => {
  vi.setSystemTime(new Date(2027, 0, 31, 23, 59, 59))
  const { container } = render(<WallClock />)
  const shown = () => [container.querySelector('.calendar p')!.textContent, container.querySelector('.today')!.textContent]
  expect(shown()).toEqual(['Tháng 1, 2027', '31'])
  act(() => vi.advanceTimersByTime(1000))
  expect(shown()).toEqual(['Tháng 2, 2027', '1'])
})
