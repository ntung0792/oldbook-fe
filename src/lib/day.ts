/** Shows a day such as "2026-12-29" as "29/12/2026". */
export const showDay = (day: string) => day.split('-').reverse().join('/')

/**
 * Reads what a person typed, such as "29/12/2026", "1-2-2026" or "29122026", and returns the day as "2026-12-29".
 * Returns undefined for a day that does not exist.
 */
export function readDay(text: string): string | undefined {
  const parts = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text.trim()) ?? /^(\d{2})(\d{2})(\d{4})$/.exec(text.trim())
  if (!parts) return undefined
  const day = `${parts[3]}-${parts[2].padStart(2, '0')}-${parts[1].padStart(2, '0')}`
  const time = new Date(`${day}T00:00:00Z`)
  // 31/02 would otherwise become a day in March.
  return !Number.isNaN(time.getTime()) && time.toISOString().startsWith(day) ? day : undefined
}

/** The weeks of a month, from Monday to Sunday. Places before the first and after the last day are undefined. */
export function monthWeeks(year: number, /** 0 is January. */ month: number): (number | undefined)[][] {
  // getDay() is 0 on a Sunday, but here Sunday is the last day of the week.
  const before = (new Date(year, month, 1).getDay() + 6) % 7
  // Day 0 of the next month is the last day of this month.
  const days = new Date(year, month + 1, 0).getDate()
  return Array.from({ length: Math.ceil((before + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = week * 7 + weekday - before + 1
      return day >= 1 && day <= days ? day : undefined
    }),
  )
}
