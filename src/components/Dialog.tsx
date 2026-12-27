import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'

type DialogProps = {
  title: string
  /** Fills the phone screen from the bottom, with its own close button. */
  sheet?: boolean
  onClose: () => void
  children: ReactNode
}

/** A dialog that is open for as long as it is on the page. The browser handles focus and the Escape key. */
export function Dialog({ title, sheet, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  // Closes the dialog while it is still on the page. Otherwise the browser cannot return the focus.
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`dialog stack ${sheet ? 'sheet' : ''}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="row between">
        <h2 id={titleId}>{title}</h2>
        {sheet && (
          <button className="link" onClick={onClose}>
            Đóng
          </button>
        )}
      </div>
      {children}
    </dialog>
  )
}
