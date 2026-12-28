import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { ToTop } from './ToTop.tsx'

test('appears after scrolling down and goes back to the top', () => {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  render(<ToTop />)
  const button = screen.getByRole('button', { name: 'Lên đầu trang' })
  expect(button).toHaveClass('hidden')

  vi.stubGlobal('scrollY', 900)
  fireEvent.scroll(window)
  expect(button).not.toHaveClass('hidden')

  fireEvent.click(button)
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })

  vi.stubGlobal('scrollY', 0)
  fireEvent.scroll(window)
  expect(button).toHaveClass('hidden')
  vi.unstubAllGlobals()
})
