import { expect } from '@playwright/test'
import { test } from './test.ts'

// The web server chooses the site by this header, so the test needs no entry in the DNS.
const headers = { Host: 'www.localhost' }

test('the second address leads to the same page of the store', async ({ request }) => {
  for (const page of ['/', '/?q=s%C3%A1ch&sort=price', '/api/books', '/photos/x.webp']) {
    const answer = await request.get(page, { headers, maxRedirects: 0 })
    expect(answer.status(), page).toBe(301)
    expect(answer.headers().location).toBe(`https://localhost${page}`)
    expect(answer.headers()['strict-transport-security']).toBeTruthy()
  }
})
