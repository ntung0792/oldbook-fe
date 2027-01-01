import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type SubmitEvent } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation } from 'react-router'
import { ApiError } from '../lib/api.ts'
import { useConversation, type Turn } from '../lib/chat.ts'
import { formatPhone, formatPrice } from '../lib/format.ts'
import { errorMessage } from '../lib/messages.ts'
import { isPhone } from '../lib/phone.ts'
import { useStore } from '../lib/store.ts'
import { ConditionBar } from './ConditionBar.tsx'
import { ClosedBook } from './ClosedBook.tsx'
import { Icon } from './Icon.tsx'
import { Message } from './Message.tsx'
import { ToTop } from './ToTop.tsx'

const examples = ['Có sách nào cho thiếu nhi không?', 'Đặt hàng như thế nào?', 'Có những cách thanh toán nào?']

/** The cart, both steps of ordering, and the confirmation. */
const ordering = /^\/(gio-hang|dat-hang|don-hang)(\/|$)/

/** The buttons at the bottom right of every customer page, and the chat with the AI assistant. */
export function Corner() {
  const { chatOn } = useStore()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  // Kept here, so an answer still arrives while the window is closed.
  const conversation = useConversation()
  const button = useRef<HTMLButtonElement>(null)

  function close() {
    // The button must be visible again before it can get the focus.
    flushSync(() => setOpen(false))
    button.current?.focus({ preventScroll: true })
  }

  return (
    <>
      <div className={`corner ${open ? 'hidden' : ''} ${ordering.test(pathname) ? 'calm' : ''}`}>
        <ToTop />
        {chatOn && (
          <button ref={button} className="chat-button" aria-label="Chat với trợ lý AI" onClick={() => setOpen(true)}>
            <ClosedBook />
          </button>
        )}
      </div>
      {open && <ChatWindow conversation={conversation} onClose={close} onBookOpened={() => isPhone() && setOpen(false)} />}
    </>
  )
}

type ChatWindowProps = {
  conversation: ReturnType<typeof useConversation>
  onClose: () => void
  onBookOpened: () => void
}

/** Beside the page on a computer. On a phone it covers the page, so the keyboard has to stay inside. */
function ChatWindow({ conversation, onClose, onBookOpened }: ChatWindowProps) {
  const { turns, asked, waiting, ask, clear } = conversation
  const dialog = useRef<HTMLDialogElement>(null)
  const talk = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const refused = asked?.error instanceof ApiError && asked.error.code === 'INVALID_INPUT'

  useLayoutEffect(() => {
    const shown = dialog.current!
    if (isPhone()) {
      shown.showModal()
    } else {
      shown.show()
      field.current?.focus()
    }
    return () => shown.close()
  }, [])

  // The latest question moves to the top, so its answer is read from the beginning.
  useLayoutEffect(() => {
    const latest = [...talk.current!.querySelectorAll<HTMLElement>('.question')].at(-1)
    talk.current!.scrollTop = latest ? latest.offsetTop - 16 : 0
  }, [turns, asked])

  /** For buttons that disappear when they are used. The keyboard then continues at the conversation. */
  function fromTalk(action: () => void) {
    talk.current?.focus({ preventScroll: true })
    action()
  }

  function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = field.current!.value.trim()
    if (!question || waiting) return
    field.current!.value = ''
    void ask(question)
  }

  function sendWithEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    // While a Vietnamese keyboard is still composing a word, Enter only finishes that word.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    event.currentTarget.form!.requestSubmit()
  }

  return (
    <dialog
      ref={dialog}
      className="chat"
      aria-labelledby={`${id}-title`}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onKeyDown={(event) => {
        // Beside the page, the browser does not close the window itself.
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
        event.preventDefault()
        onClose()
      }}
    >
      <header>
        <h2 id={`${id}-title`}>Trợ lý AI</h2>
        {(turns.length > 0 || asked) && (
          <button aria-label="Xóa cuộc trò chuyện" onClick={() => fromTalk(clear)}>
            <Icon name="trash" />
          </button>
        )}
        <button aria-label="Đóng" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      <p className="notice">Trợ lý AI, có thể trả lời sai. Vui lòng không nhập thông tin cá nhân.</p>

      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard needs the focus here to scroll */}
      <div ref={talk} className="talk" role="log" aria-label="Cuộc trò chuyện" tabIndex={0}>
        {turns.length === 0 && !asked && (
          <>
            <p className="answer">Chào bạn! Mình giúp bạn tìm sách trong tiệm và giải đáp về cách mua hàng.</p>
            <div className="examples">
              {examples.map((example) => (
                <button key={example} onClick={() => fromTalk(() => void ask(example))}>
                  {example}
                </button>
              ))}
            </div>
          </>
        )}
        {turns.map((turn, i) => (
          <Answered key={i} turn={turn} onBookOpened={onBookOpened} />
        ))}
        {asked && <Question text={asked.question} />}
        {waiting && (
          <p className="answer">
            Đang tìm câu trả lời{' '}
            <span className="dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </p>
        )}
        {asked && !waiting && !refused && (
          <Failure error={asked.error} onRetry={() => fromTalk(() => void ask(asked.question))} />
        )}
      </div>

      <form onSubmit={send}>
        <textarea
          ref={field}
          className="input"
          aria-label="Câu hỏi"
          aria-invalid={refused || undefined}
          aria-describedby={refused ? `${id}-refused` : undefined}
          placeholder="Nhập câu hỏi"
          maxLength={500}
          onKeyDown={sendWithEnter}
        />
        <button className="button" aria-disabled={waiting}>
          Gửi
        </button>
      </form>
      {refused && (
        <p id={`${id}-refused`} className="field-error" role="alert">
          Câu hỏi chưa phù hợp. Hãy viết lại, tối đa 500 ký tự.
        </p>
      )}
      <ContactNote />
    </dialog>
  )
}

function Question({ text }: { text: string }) {
  return (
    <p className="question own-lines">
      <span className="only-heard">Bạn hỏi: </span>
      {text}
    </p>
  )
}

function Answered({ turn, onBookOpened }: { turn: Turn; onBookOpened: () => void }) {
  return (
    <>
      <Question text={turn.question} />
      <p className="answer own-lines">
        <span className="only-heard">Trợ lý trả lời: </span>
        {turn.answer}
      </p>
      {turn.books.map((book) => (
        <Link key={book.id} className="book" to={`/sach/${book.id}`} onClick={onBookOpened}>
          <img className="photo" src={book.coverUrl} alt="" />
          <strong>{book.title}</strong>
          <span className="muted small">{book.author}</span>
          <span className="row between">
            <strong>{formatPrice(book.price)}</strong>
            <ConditionBar value={book.condition} />
          </span>
        </Link>
      ))}
    </>
  )
}

function Failure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  // The general message for this code is about signing in.
  if (error instanceof ApiError && error.code === 'TOO_MANY_ATTEMPTS') {
    return (
      <Message kind="warning" announce>
        Bạn đã hỏi khá nhiều. Vui lòng thử lại sau.
      </Message>
    )
  }
  const offline = error instanceof ApiError && error.code === 'NETWORK'
  return (
    <>
      <Message kind="error">{offline ? errorMessage(error) : <ChatProblem />}</Message>
      <button className="button outline small" onClick={onRetry}>
        Thử lại
      </button>
    </>
  )
}

function ChatProblem() {
  const { phone } = useStore()
  if (!phone) return 'Hệ thống chat đang gặp sự cố. Vui lòng thử lại sau.'
  return (
    <>
      Hệ thống chat đang gặp sự cố. Vui lòng liên hệ <PhoneLink phone={phone} /> để được tư vấn.
    </>
  )
}

/** The owner can write the number with spaces. */
function PhoneLink({ phone }: { phone: string }) {
  return (
    <a className="phone" href={`tel:${phone.replaceAll(' ', '')}`}>
      {formatPhone(phone)}
    </a>
  )
}

/** Always visible, because the assistant cannot help with everything. */
function ContactNote() {
  const { phone } = useStore()
  if (!phone) return null
  return (
    <p className="contact">
      Chưa hài lòng với câu trả lời hoặc cần tư vấn thêm? Gọi <PhoneLink phone={phone} />.
      <br />
      Bạn có thể tìm và liên hệ cửa hàng trên Zalo bằng số điện thoại này.
    </p>
  )
}
