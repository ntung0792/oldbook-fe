import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/** How far each visited page was scrolled, by its key in the browser history. */
const positions = new Map<string, number>()

/** Opens every new page at the top, and remembers how far it was scrolled. */
export function useScrollPositions() {
  const { key } = useLocation()
  const isBack = useNavigationType() === 'POP'

  useLayoutEffect(() => {
    // The browser would restore the position too early, before the page has loaded its content.
    window.history.scrollRestoration = 'manual'
    if (!isBack) window.scrollTo(0, 0)
    const remember = () => positions.set(key, window.scrollY)
    window.addEventListener('scroll', remember)
    return () => window.removeEventListener('scroll', remember)
  }, [key, isBack])
}

/** After the Back button, returns to the earlier position as soon as the page has its content. */
export function useRestoredScroll(loaded: boolean) {
  const { key } = useLocation()
  const isBack = useNavigationType() === 'POP'

  useLayoutEffect(() => {
    if (loaded && isBack) window.scrollTo(0, positions.get(key) ?? 0)
  }, [loaded, key, isBack])
}
