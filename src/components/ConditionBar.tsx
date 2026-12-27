import { conditions, type Condition } from '../lib/labels.ts'

/** A four-step bar with a word. The word carries the meaning, so nobody depends on the colour. */
export function ConditionBar({ value }: { value: Condition }) {
  const { label, steps } = conditions[value]
  return (
    <span className="condition">
      <span className="condition-bar" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span key={step} className={step <= steps ? 'on' : ''} />
        ))}
      </span>
      {label}
    </span>
  )
}
