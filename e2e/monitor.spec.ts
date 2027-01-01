import { expect, type APIRequestContext } from '@playwright/test'
import { test } from './test.ts'

// The web server chooses the site by this header, so the test needs no entry in the DNS.
const monitor = (request: APIRequestContext, address: string, headers = {}) =>
  request.get(address, { headers: { Host: 'monitor.localhost', ...headers } })

const login = (text: string) => ({ Authorization: `Basic ${Buffer.from(text).toString('base64')}` })

test('strangers see nothing of the monitoring', async ({ request }) => {
  for (const headers of [{}, login('owner:wrong'), login(''), { Authorization: 'Basic' }, { Authorization: 'Basic *' }]) {
    for (const address of ['/', '/login', '/api/health', '/public/build/app.js']) {
      const answer = await monitor(request, address, headers)
      expect(answer.status(), address).toBe(401)
      expect(answer.headers()['www-authenticate']).toContain('Basic')
      expect(await answer.text()).not.toContain('Dashboards')
    }
  }
})

test('the owner opens the monitoring, and Grafana does not get the first password', async ({ request }) => {
  const answer = await monitor(request, '/', login('owner:local-only-password'))
  expect(answer.status()).toBe(200)
  expect(await answer.text()).toBe("Dashboards, login: ''")
  expect(answer.headers()['strict-transport-security']).toBeTruthy()
  expect(answer.headers().server).toBeUndefined()
})

test('the store does not publish its measurements or the monitoring', async ({ request }) => {
  const addresses = ['/api/prometheus', '/api/prometheus/', '/api/prometheus/x', '/api/%70rometheus', '/API/Prometheus', '/api//prometheus']
  for (const address of addresses) {
    const answer = await request.get(address, { headers: { Authorization: 'Bearer local-only-metrics-key-for-the-browser-tests' } })
    expect(answer.status(), address).toBe(404)
    expect(await answer.text(), address).not.toContain('jvm_')
  }
  const home = await request.get('/', { headers: login('owner:local-only-password') })
  expect(await home.text()).not.toContain('Dashboards')
  expect(home.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
})
