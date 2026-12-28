import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { loadGoogle, type GoogleSettings } from '../lib/google.ts'

type GoogleButtonProps = {
  google: GoogleSettings
  text: 'signin_with' | 'signup_with' | 'continue_with'
  /** Receives Google's signed answer. Only the server can check it. */
  onCredential: (credential: string) => void
}

/** Google draws this button itself, in a frame. Shows nothing when Google sign-in is off. */
export function GoogleButton({ google: { clientId, nonce }, text, onCredential }: GoogleButtonProps) {
  const box = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const receive = useEffectEvent(onCredential)

  useEffect(() => {
    if (!clientId) return
    // An answer that arrives after the page moved on is ignored.
    let current = true
    loadGoogle().then(
      (google) => {
        if (!current || !box.current) return
        google.initialize({ client_id: clientId, nonce, callback: ({ credential }) => current && receive(credential) })
        box.current.replaceChildren()
        // Google allows at most 400 pixels.
        const width = Math.min(box.current.clientWidth, 400)
        // On a large button, Google shows the name and email address of whoever used it in this browser before.
        google.renderButton(box.current, { text, width, size: 'medium', locale: 'vi' })
      },
      () => current && setFailed(true),
    )
    return () => {
      current = false
    }
  }, [clientId, nonce, text])

  if (!clientId) return null
  if (failed) {
    return <output className="muted">Hiện không kết nối được với Google. Hãy thử lại sau.</output>
  }
  return <div className="google-button" ref={box} />
}
