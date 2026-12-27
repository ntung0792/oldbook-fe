import { ApiError } from '../lib/api.ts'
import { errorMessage } from '../lib/messages.ts'
import { Message } from './Message.tsx'

/** Explains an error that does not belong to a field. Mistakes in fields are explained next to the field. */
export function OtherProblem({ error }: { error: unknown }) {
  if (error === undefined || (error instanceof ApiError && error.fields.length > 0)) return null
  return (
    <Message kind="error">
      <strong>{errorMessage(error)}</strong>
    </Message>
  )
}
