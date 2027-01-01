import { useEffect, useState } from 'react'
import { monthWeeks } from '../lib/day.ts'

const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const turn = (degrees: number) => `rotate(${degrees} 100 100)`

/**
 * The old clock and the calendar on the wall beside the bookcase, with the time of the visitor's device.
 * They are decoration: a screen reader would only be disturbed by a clock that changes every second.
 */
export function WallClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="wall" aria-hidden="true">
      <Clock now={now} />
      <Calendar today={now} />
    </div>
  )
}

function Clock({ now }: { now: Date }) {
  const seconds = now.getSeconds()
  const minutes = now.getMinutes() + seconds / 60
  const hours = now.getHours() + minutes / 60

  return (
    <div className="clock">
      <svg viewBox="0 0 200 200">
        <circle className="ring" cx="100" cy="100" r="91" />
        <circle className="ring" cx="100" cy="100" r="84" />
        {Array.from({ length: 60 }, (_, minute) => (
          <path key={minute} className={minute % 5 ? 'mark' : 'mark hour'} d="M100 9v7" transform={turn(minute * 6)} />
        ))}
        {numerals.map((numeral, hour) => (
          // The long numerals are narrower, so they do not touch each other.
          <text key={numeral} transform={`${turn(hour * 30)} translate(100 36) scale(${numeral.length > 2 ? 0.72 : 0.88} 1)`}>
            {numeral}
          </text>
        ))}
        <path className="hand" d="M97 108V74l-5-7 8-16 8 16-5 7v34z" transform={turn(hours * 30)} />
        <path className="hand" d="M98 112V52l-3-6 5-25 5 25-3 6v60z" transform={turn(minutes * 6)} />
        <path className="second-hand" d="M100 120V22" transform={turn(seconds * 6)} />
        <circle className="pin" cx="100" cy="100" r="6" />
      </svg>
    </div>
  )
}

function Calendar({ today }: { today: Date }) {
  return (
    <div className="calendar">
      <p>
        Tháng {today.getMonth() + 1}, {today.getFullYear()}
      </p>
      <table>
        <thead>
          <tr>
            {weekdays.map((weekday) => (
              <th key={weekday}>{weekday}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthWeeks(today.getFullYear(), today.getMonth()).map((week, i) => (
            <tr key={i}>
              {week.map((day, weekday) => (
                <td key={weekday}>{day === today.getDate() ? <span className="today">{day}</span> : day}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
