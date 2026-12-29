import { useRef, useState } from 'react'
import type { components } from '../api/schema.d.ts'
import { api } from './api.ts'

type ChatInput = components['schemas']['ChatInput']
type ChatAnswer = components['schemas']['ChatAnswer']

/** One question with its answer. */
export type Turn = { question: string } & ChatAnswer

const KEY = 'chat'
/** The server accepts this many earlier turns with a question. */
const TURNS_SENT = 4

function load(): Turn[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    // The browser does not allow storage, or the saved text is damaged.
    return []
  }
}

function save(turns: Turn[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(turns))
  } catch {
    // Without storage, the conversation works until the page is loaded again.
  }
}

/**
 * The conversation with the AI assistant. The browser keeps it until the tab is closed, and the server saves nothing.
 */
export function useConversation() {
  const [turns, setTurns] = useState(load)
  /** The question that has no answer yet, or that failed. */
  const [asked, setAsked] = useState<{ question: string; error?: unknown }>()
  const latest = useRef(0)

  function change(changed: Turn[]) {
    setTurns(changed)
    save(changed)
    setAsked(undefined)
  }

  async function ask(question: string) {
    const number = ++latest.current
    // An answer that arrives after the conversation was cleared is ignored.
    const isCurrent = () => number === latest.current
    setAsked({ question })
    const history = turns.slice(-TURNS_SENT).map((turn) => ({
      question: turn.question,
      answer: turn.answer,
      bookIds: turn.books.map((book) => book.id),
    }))
    try {
      const { answer, books } = await api<ChatAnswer>('POST', '/chat', { question, history } satisfies ChatInput)
      if (isCurrent()) change([...turns, { question, answer, books }])
    } catch (error) {
      if (isCurrent()) setAsked({ question, error })
    }
  }

  function clear() {
    latest.current++
    change([])
  }

  return { turns, asked, waiting: asked !== undefined && asked.error === undefined, ask, clear }
}
