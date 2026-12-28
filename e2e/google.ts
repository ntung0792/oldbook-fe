import { randomUUID, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { BrowserContext, Page } from '@playwright/test'

export type GoogleUser = { sub: string; email: string; name: string }

export const newGoogleUser = (name = 'Trần Văn Mẫu'): GoogleUser => {
  const sub = randomUUID()
  return { sub, email: `${sub.slice(0, 8)}@example.com`, name }
}

/** Draws a plain button, and asks for a token when it is pressed. Uses only addresses that the store's policy allows. */
const SCRIPT = `
  let options
  window.google = { accounts: { id: {
    initialize: (o) => { options = o },
    renderButton: (box) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = 'Google'
      button.onclick = async () => {
        const address = 'https://accounts.google.com/gsi/token?' + new URLSearchParams({ client: options.client_id, nonce: options.nonce })
        options.callback({ credential: await (await fetch(address)).text() })
      }
      box.append(button)
    },
  } } }`

/** Who chooses an account in Google's window, and changes to the token for tests that must fail. */
const answers = new WeakMap<BrowserContext, { user: GoogleUser; changed?: Record<string, unknown> }>()

/** The next answers from Google in this window. */
export function chooseGoogleAccount(page: Page, user: GoogleUser, changed?: Record<string, unknown>) {
  answers.set(page.context(), { user, changed })
}

export async function pressGoogle(page: Page, user: GoogleUser, changed?: Record<string, unknown>) {
  chooseGoogleAccount(page, user, changed)
  await googleButton(page).click()
}

export const googleButton = (page: Page) => page.getByRole('button', { name: 'Google', exact: true })

/** Answers every request to Google, so no test depends on the internet. */
export async function standInForGoogle(context: BrowserContext) {
  await context.route('https://accounts.google.com/**', async (route) => {
    const { pathname, searchParams } = new URL(route.request().url())
    if (pathname === '/gsi/client') return route.fulfill({ contentType: 'text/javascript', body: SCRIPT })
    const answer = answers.get(context)
    if (pathname !== '/gsi/token' || !answer) return route.abort()
    const now = Math.floor(Date.now() / 1000)
    const token = {
      iss: 'https://accounts.google.com',
      aud: searchParams.get('client'),
      nonce: searchParams.get('nonce'),
      iat: now,
      exp: now + 3600,
      email_verified: true,
      ...answer.user,
      ...answer.changed,
    }
    await route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'text/plain', body: signed(token) })
  })
}

function signed(token: object) {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const content = `${part({ alg: 'RS256', kid: 'test' })}.${part(token)}`
  const key = readFileSync(new URL('google-key.pem', import.meta.url))
  return `${content}.${sign('RSA-SHA256', Buffer.from(content), key).toString('base64url')}`
}
