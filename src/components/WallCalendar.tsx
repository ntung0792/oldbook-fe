import { useRef, useState } from 'react'
import { monthWeeks } from '../lib/day.ts'
import { Icon } from './Icon.tsx'

const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const twelve = Array.from({ length: 12 }, (_, i) => i)

// What the sheet shows, how many months an arrow moves, and what the buttons do.
const views = {
  days: { step: 1, unit: 'Tháng', next: 'months', choose: 'chọn tháng' },
  months: { step: 12, unit: 'Năm', next: 'years', choose: 'chọn năm' },
  years: { step: 144, unit: '12 năm', next: 'days', choose: 'trở lại lịch tháng' },
} as const

/** The calendar on the wall. Visitors can look at any month, but only today has a mark. */
export function WallCalendar({ today }: { today: Date }) {
  // Months are counted from year 0, so the next month is always + 1.
  const thisMonth = today.getFullYear() * 12 + today.getMonth()
  // Undefined is the month of today. So an open page also goes to the next month at midnight.
  const [chosen, setChosen] = useState<number>()
  const [view, setView] = useState<keyof typeof views>('days')
  const title = useRef<HTMLButtonElement>(null)

  const shown = chosen ?? thisMonth
  const year = Math.floor(shown / 12)
  const month = shown % 12
  const firstYear = year - (year % 12)
  const { step, unit, next, choose } = views[view]
  const name = { days: `Tháng ${month + 1}, ${year}`, months: `${year}`, years: `${firstYear} – ${firstYear + 11}` }[view]

  function show(month: number | undefined, view: keyof typeof views) {
    setChosen(month)
    setView(view)
    // The button that was clicked disappears. Without this, the keyboard would begin at the top of the page again.
    title.current?.focus()
  }

  return (
    <section className="calendar" aria-label="Lịch">
      <div className="calendar-head">
        <button type="button" aria-label={`${unit} trước`} onClick={() => setChosen(shown - step)}>
          <Icon name="back" />
        </button>
        <button type="button" className="title" ref={title} aria-label={`${name}, ${choose}`} onClick={() => setView(next)}>
          {name}
        </button>
        <button type="button" aria-label={`${unit} sau`} onClick={() => setChosen(shown + step)}>
          <Icon name="next" />
        </button>
      </div>

      <div className="sheet">
        {view === 'days' && <Days year={year} month={month} today={shown === thisMonth ? today.getDate() : undefined} />}
        {view === 'months' && (
          <div className="choices">
            {twelve.map((i) => (
              <button
                key={i}
                type="button"
                aria-current={year * 12 + i === thisMonth ? 'date' : undefined}
                onClick={() => show(year * 12 + i, 'days')}
              >
                Th {i + 1}
              </button>
            ))}
          </div>
        )}
        {view === 'years' && (
          <div className="choices">
            {twelve.map((i) => (
              <button
                key={i}
                type="button"
                aria-current={firstYear + i === today.getFullYear() ? 'date' : undefined}
                onClick={() => show((firstYear + i) * 12 + month, 'months')}
              >
                {firstYear + i}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="calendar-foot">
        {shown !== thisMonth && (
          <button type="button" aria-label="Về hôm nay" title="Về hôm nay" onClick={() => show(undefined, 'days')}>
            <Icon name="undo" />
          </button>
        )}
      </div>
    </section>
  )
}

function Days({ year, month, today }: { year: number; month: number; today?: number }) {
  return (
    <table>
      <thead>
        <tr>
          {weekdays.map((weekday) => (
            <th key={weekday} scope="col">
              {weekday}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {monthWeeks(year, month).map((week, i) => (
          <tr key={i}>
            {week.map((day, weekday) => (
              <td key={weekday} aria-current={day && day === today ? 'date' : undefined}>
                {day && day === today ? <span className="today">{day}</span> : day}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
