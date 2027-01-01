import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { isSwitchedOff, RadioContext, rememberSwitch, type Music } from '../lib/radio.ts'
import { useApi } from '../lib/useApi.ts'

/**
 * Plays the music of the store. It is outside the pages, so the music goes on when the visitor opens another page.
 *
 * Browsers play no sound before the visitor has clicked, tapped or pressed a key. So the music starts at once where
 * that is allowed, and otherwise with the first click or key.
 */
export function RadioProvider({ children }: { children: ReactNode }) {
  const music = useApi<Music[]>('/music').latest ?? []
  const audio = useRef<HTMLAudioElement>(null)
  const [on, setOn] = useState(false)
  const [current, setCurrent] = useState(0)
  /** How many files in a row could not be played. */
  const failures = useRef(0)
  /** When the piece was started. */
  const startedAt = useRef(0)
  const hasMusic = music.length > 0

  /** Goes round: after the last piece comes the first one, and before the first one the last. */
  function play(index: number) {
    const next = (index + music.length) % music.length
    setCurrent(next)
    startedAt.current = Date.now()
    audio.current!.src = music[next].url
    start()
  }

  function start() {
    // The browser refuses before the first click. A damaged file is reported by onError as well.
    audio.current!.play().catch(() => {})
  }

  function turnOn() {
    rememberSwitch(true)
    failures.current = 0
    // After a pause it goes on at the same place.
    if (audio.current!.src && !audio.current!.error) start()
    else play(current)
  }

  function turnOff() {
    rememberSwitch(false)
    audio.current!.pause()
  }

  function skip(step: 1 | -1) {
    // Only the red knob turns the radio on.
    if (!on) return
    failures.current = 0
    play(current + step)
  }

  function onError() {
    failures.current += 1
    if (failures.current < music.length) play(current + 1)
    else setOn(false)
  }

  function onEnded() {
    // Firefox "plays" a piece in a moment when the computer has no sound. Without this, the radio would ask the server
    // for the next piece again and again.
    if (Date.now() - startedAt.current < 1000) return onError()
    failures.current = 0
    play(current + 1)
  }

  const startByItself = useEffectEvent((event?: Event) => {
    // The buttons of the radio do their own work.
    const onRadio = event?.target instanceof Element && event.target.closest('.radio')
    if (!onRadio && audio.current!.paused && !isSwitchedOff()) play(current)
  })

  useEffect(() => {
    if (!hasMusic) return
    startByItself()
    const first = new AbortController()
    for (const kind of ['click', 'keydown']) {
      window.addEventListener(kind, (event) => startByItself(event), { signal: first.signal })
    }
    // From now on only the radio itself starts or stops the music.
    audio.current!.addEventListener('playing', () => first.abort(), { signal: first.signal })
    return () => first.abort()
  }, [hasMusic])

  const radio = hasMusic ? { on, name: music[current].name, turnOn, turnOff, skip } : undefined
  return (
    <RadioContext value={radio}>
      {children}
      {/* Instrumental music has no words to show. */}
      {/* oxlint-disable-next-line jsx-a11y/media-has-caption */}
      <audio
        ref={audio}
        preload="none"
        onPlay={() => setOn(true)}
        // At the end of a piece the next one follows at once, so the radio stays on.
        onPause={(event) => !event.currentTarget.ended && setOn(false)}
        onEnded={onEnded}
        onError={onError}
      />
    </RadioContext>
  )
}
