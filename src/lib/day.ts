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
