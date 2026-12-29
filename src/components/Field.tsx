import { useId, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { readDay, showDay } from '../lib/day.ts'
import { Icon } from './Icon.tsx'

type FieldProps = {
  label: string
  error?: string
  hint?: ReactNode
  optional?: boolean
}

type ControlProps = {
  id: string
  className: string
  'aria-invalid'?: true
  'aria-describedby'?: string
}

/** The label, hint and error around one form control. */
function Field({ label, error, hint, optional, children }: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="optional"> (không bắt buộc)</span>}
      </label>
      {children({
        id,
        className: 'input',
        'aria-invalid': error ? true : undefined,
        'aria-describedby': note ? `${id}-note` : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>
          {note}
        </p>
      )}
    </div>
  )
}

export function TextField({ label, error, hint, optional, ...input }: FieldProps & ComponentProps<'input'>) {
  return (
    <Field label={label} error={error} hint={hint} optional={optional}>
      {(control) => <input {...input} {...control} />}
    </Field>
  )
}

export function TextAreaField({ label, error, hint, optional, ...input }: FieldProps & ComponentProps<'textarea'>) {
  return (
    <Field label={label} error={error} hint={hint} optional={optional}>
      {(control) => <textarea rows={3} {...input} {...control} />}
    </Field>
  )
}

export function SelectField({ label, error, hint, optional, ...input }: FieldProps & ComponentProps<'select'>) {
  return (
    <Field label={label} error={error} hint={hint} optional={optional}>
      {(control) => <select {...input} {...control} />}
    </Field>
  )
}

type DateFieldProps = FieldProps & {
  name: string
  /** Such as "2026-12-29". */
  defaultValue?: string
  onChange?: () => void
}

/**
 * A day as dd/mm/yyyy. The date field of the browser follows the language of the browser, so it is only used for its
 * calendar. The form gets the text, see `readDay`.
 */
export function DateField({ label, error, hint, optional, name, defaultValue = '', onChange }: DateFieldProps) {
  const [text, setText] = useState(showDay(defaultValue))
  const calendar = useRef<HTMLInputElement>(null)
  const day = readDay(text)

  function change(value: string) {
    setText(value)
    onChange?.()
  }

  return (
    <Field label={label} error={error} hint={hint} optional={optional}>
      {(control) => (
        <div className="date">
          <input
            {...control}
            name={name}
            inputMode="numeric"
            autoComplete="off"
            placeholder="dd/mm/yyyy"
            maxLength={10}
            value={text}
            onChange={(event) => change(event.target.value)}
            // 29122026 becomes 29/12/2026.
            onBlur={() => day && setText(showDay(day))}
          />
          <input
            ref={calendar}
            type="date"
            tabIndex={-1}
            aria-hidden="true"
            max="9999-12-31"
            value={day ?? ''}
            onChange={(event) => change(showDay(event.target.value))}
          />
          <button type="button" aria-label={`Mở lịch: ${label}`} onClick={() => calendar.current?.showPicker()}>
            <Icon name="calendar" />
          </button>
        </div>
      )}
    </Field>
  )
}
