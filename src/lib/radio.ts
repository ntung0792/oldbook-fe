import { createContext, useContext } from 'react'
import type { components } from '../api/schema.d.ts'

export type Music = components['schemas']['Music']

type Radio = {
  on: boolean
  /** The name of the piece that plays. */
  name: string
  turnOn: () => void
  turnOff: () => void
  /** One piece further with 1, one back with -1. Does nothing while the radio is off. */
  skip: (step: 1 | -1) => void
}

/** Without music there is no radio. RadioProvider supplies it. */
export const RadioContext = createContext<Radio | undefined>(undefined)

export const useRadio = () => useContext(RadioContext)

const KEY = 'radio'

/** Whether the visitor switched the radio off, now or at an earlier visit. */
export function isSwitchedOff() {
  try {
    return localStorage.getItem(KEY) === 'off'
  } catch {
    // The browser does not allow storage.
    return false
  }
}

export function rememberSwitch(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, 'off')
  } catch {
    // Without storage, the radio starts again at the next visit.
  }
}
