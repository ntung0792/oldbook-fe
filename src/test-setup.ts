import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no layout, so it cannot scroll.
window.scrollTo = () => {}
// It has no window size either. Tests see a computer, unless they say otherwise.
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
