import { useId, type ComponentProps, type ReactNode } from 'react'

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
