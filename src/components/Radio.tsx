import { useRadio } from '../lib/radio.ts'

/** An old radio that stands on the bookcase. It is only shown when the store has music. */
export function Radio() {
  const radio = useRadio()
  if (!radio) return null
  const { on, name, turnOn, turnOff, skip } = radio

  return (
    <section className={on ? 'radio' : 'radio off'} aria-label="Đài nhạc">
      <div className="antenna">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="joint" />
      <div className="cabinet">
        <div className="speaker" />
        <div>
          <p className="scale" title={on ? name : undefined}>
            <span>{on ? `♪ ${name}` : 'OFF'}</span>
          </p>
          <div className="keys">
            <button className="key" aria-label="Bản nhạc trước" onClick={() => skip(-1)}>
              <svg viewBox="0 0 16 12" aria-hidden="true">
                <path d="M1 0h2v12H1zM15 0v12L4 6z" />
              </svg>
            </button>
            <button className="knob" role="switch" aria-checked={on} aria-label="Bật nhạc" onClick={on ? turnOff : turnOn} />
            {/* Only for the mouse. Screen readers already say whether the switch is on. */}
            <span className="knob-tip" aria-hidden="true">
              {on ? 'Tắt' : 'Bật'}
            </span>
            <button className="key" aria-label="Bản nhạc sau" onClick={() => skip(1)}>
              <svg viewBox="0 0 16 12" aria-hidden="true">
                <path d="M13 0h2v12h-2zM1 0v12l11-6z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
