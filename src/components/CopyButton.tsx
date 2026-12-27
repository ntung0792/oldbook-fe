import { useState } from 'react'

/** Copies a text and says for the rest of the visit whether that worked. */
export function CopyButton({ text, children }: { text: string; children: string }) {
  const [label, setLabel] = useState(children)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setLabel('Đã sao chép')
    } catch {
      setLabel('Không sao chép được')
    }
  }
  return (
    <button type="button" className="button outline small" onClick={copy}>
      <span aria-live="polite">{label}</span>
    </button>
  )
}
