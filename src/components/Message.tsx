import type { ReactNode } from 'react'

/** A highlighted note. Problems are announced to screen readers as soon as they appear. */
export function Message({ kind = 'info', children }: { kind?: 'info' | 'warning' | 'error'; children: ReactNode }) {
  return (
    <div className={`message ${kind}`} role={kind === 'error' ? 'alert' : undefined}>
      {children}
    </div>
  )
}
