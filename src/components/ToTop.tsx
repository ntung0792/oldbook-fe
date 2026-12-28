import { useEffect, useState } from 'react'
import { Icon } from './Icon.tsx'

/** Appears after scrolling down. It stays at the bottom right, but never covers the footer. */
export function ToTop() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 400)
    window.addEventListener('scroll', update)
    return () => window.removeEventListener('scroll', update)
  }, [])

  function goToTop() {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' })
    // The button disappears, so the keyboard continues at the first link of the page.
    document.querySelector<HTMLElement>('.site-header a')?.focus({ preventScroll: true })
  }

  return (
    // Always on the page, because appearing would change the height of the page.
    <button className={scrolled ? 'to-top' : 'to-top hidden'} aria-label="Lên đầu trang" onClick={goToTop}>
      <Icon name="up" />
    </button>
  )
}
