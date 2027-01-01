import { useSyncExternalStore } from 'react'

/** The same width as in styles.css. */
const phoneWidth = '(max-width: 760px)'

export const isPhone = () => window.matchMedia(phoneWidth).matches

function subscribe(onChange: () => void) {
  const media = window.matchMedia(phoneWidth)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** For pages with other content on a phone. Where only the arrangement differs, styles.css is enough. */
export const useIsPhone = () => useSyncExternalStore(subscribe, isPhone)
