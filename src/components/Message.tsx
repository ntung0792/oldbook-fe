import type { ReactNode } from 'react'

type MessageProps = {
  kind?: 'info' | 'success' | 'warning' | 'error'
  /** Set for a message that appears after an action, so screen readers announce it. Errors always are. */
  announce?: boolean
  children: ReactNode
}

/** A highlighted note. */
export function Message({ kind = 'info', announce = kind === 'error', children }: MessageProps) {
  return (
    <div className={`message ${kind}`} role={announce ? (kind === 'info' || kind === 'success' ? 'status' : 'alert') : undefined}>
      {children}
    </div>
  )
}
