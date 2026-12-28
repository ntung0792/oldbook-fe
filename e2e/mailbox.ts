import { expect } from '@playwright/test'

const MAILBOX = 'http://localhost:8089/api/v1'

type Found = { ID: string; To: { Address: string }[]; Subject: string }

/** An address that no other test uses. */
export const newEmail = () => `khach-${crypto.randomUUID().slice(0, 8)}@example.com`

async function ask<T>(path: string): Promise<T> {
  const answer = await fetch(MAILBOX + path)
  if (!answer.ok) throw new Error(`The mailbox answered ${answer.status}`)
  return (await answer.json()) as T
}

/** The emails about one order in the mailbox of the test store, oldest first. */
async function emailsAbout(code: string) {
  const { messages } = await ask<{ messages: Found[] }>(`/search?query=${encodeURIComponent(`subject:"${code}"`)}`)
  return messages.reverse()
}

/** Waits until exactly these emails about the order have arrived at the address. */
export async function expectEmails(code: string, address: string, subjects: string[]) {
  const arrived = async () =>
    (await emailsAbout(code)).filter((email) => email.To[0].Address === address).map((email) => email.Subject)
  await expect.poll(arrived, { timeout: 30_000 }).toEqual(subjects)
}

/** The newest email about the order for this address, as plain text and as HTML. */
export async function lastEmail(code: string, address: string) {
  const email = (await emailsAbout(code)).filter(({ To }) => To[0].Address === address).at(-1)
  return ask<{ Text: string; HTML: string }>(`/message/${email?.ID}`)
}

/** Waits for the link to set a new password, and returns it. Every test uses its own address. */
export async function passwordLink(address: string) {
  const search = `/search?query=${encodeURIComponent(`to:"${address}" subject:"Đặt lại mật khẩu"`)}`
  const find = async () => (await ask<{ messages: Found[] }>(search)).messages
  await expect.poll(async () => (await find()).length, { timeout: 30_000 }).toBe(1)
  const { HTML } = await ask<{ HTML: string }>(`/message/${(await find())[0].ID}`)
  return /href="([^"]+dat-lai-mat-khau[^"]+)"/.exec(HTML)![1]
}
