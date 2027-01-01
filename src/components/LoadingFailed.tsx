import type { ReactNode } from 'react'
import { errorMessage } from '../lib/messages.ts'
import { Message } from './Message.tsx'

type LoadingFailedProps = {
  error: unknown
  onRetry: () => void
  /** Replaces the general message. */
  children?: ReactNode
}

/** Takes the place of content that did not arrive from the server. */
export function LoadingFailed({ error, onRetry, children }: LoadingFailedProps) {
  return (
    <div className="stack loading-failed">
      <Message kind="error">{children ?? errorMessage(error)}</Message>
      <button className="button outline small" onClick={onRetry}>
        Thử lại
      </button>
    </div>
  )
}
