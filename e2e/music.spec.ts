import { expect, type Page } from '@playwright/test'
import { expectAccessible, PHOTO, signIn, silence, sql } from './helpers.ts'
import { test } from './test.ts'

const forgetMusic = () => sql('DELETE FROM music')
test.beforeEach(forgetMusic)
test.afterEach(forgetMusic)

async function addMusic(page: Page, name: string) {
  const file = { name: `${name}.mp3`, mimeType: 'audio/mpeg', buffer: silence(2) }
  await page.getByLabel(/^Tệp nhạc/).setInputFiles(file)
  await expect(page.getByLabel('Tên bản nhạc')).toHaveValue(name)
  await page.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(page.getByRole('row', { name })).toContainText('0:02')
}

test('the owner manages the music, and visitors hear it', async ({ page: owner, browser }) => {
  await signIn(owner)
  await owner.getByRole('link', { name: 'Nhạc' }).click()
  await expect(owner.getByText('Chưa có bản nhạc nào.')).toBeVisible()
  await owner.getByLabel(/^Tệp nhạc/).setInputFiles({ ...PHOTO, name: 'ảnh.mp3' })
  await owner.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(owner.getByText('Tệp này không phải nhạc MP3.')).toBeVisible()
  await owner.reload()
  await addMusic(owner, 'Mưa')
  await addMusic(owner, 'Chiều thu')
  const up = owner.getByRole('button', { name: 'Chuyển Chiều thu lên' })
  await up.click()
  await expect(owner.getByRole('row').nth(1)).toContainText('Chiều thu')
  // The same key can be pressed again.
  await expect(up).toBeFocused()
  await owner.getByRole('button', { name: 'Nghe thử Mưa' }).click()
  await expect(owner.getByRole('button', { name: 'Dừng Mưa' })).toBeVisible()

  await expectAccessible(owner, 'music')

  const visitor = await (await browser.newContext()).newPage()
  await visitor.goto('/')
  const radio = visitor.getByRole('region', { name: 'Đài nhạc' })
  await expect(radio).toBeVisible()
  await visitor.getByRole('heading', { name: 'Sách đang bán' }).click()
  await expect(radio).toContainText('Mưa')
  await expect(radio).toContainText('Chiều thu')
  await expectAccessible(visitor, 'radio')
  // Safari plays only files that it can get in parts.
  const file = await visitor.request.get(await visitor.locator('audio').evaluate((audio: HTMLAudioElement) => audio.src), {
    headers: { Range: 'bytes=0-1' },
  })
  expect(file.status()).toBe(206)
  expect(file.headers()['content-type']).toBe('audio/mpeg')

  await owner.getByRole('button', { name: 'Xóa Chiều thu' }).click()
  await owner.getByRole('button', { name: 'Xóa bản nhạc' }).click()
  await expect(owner.getByRole('row', { name: 'Chiều thu' })).toBeHidden()
  await visitor.reload()
  await visitor.getByRole('heading', { name: 'Sách đang bán' }).click()
  await expect(radio).toContainText('♪ Mưa')
})
