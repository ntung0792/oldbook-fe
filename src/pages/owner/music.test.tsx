import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { App } from '../../App.tsx'
import { StoreProvider } from '../../components/StoreProvider.tsx'
import { failure, fakeServer } from '../../test-server.ts'

beforeEach(() => {
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
})

const piece = (id: string, name: string, seconds: number) => ({ id, name, seconds, url: `/photos/music/${id}.mp3` })
const music = [piece('a', 'Chiều thu', 222), piece('b', 'Mưa', 65)]

function open(answers: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer({
    'GET /admin/session': { body: { username: 'chutiem' } },
    'GET /music': { body: music },
    ...answers,
  })
  render(
    <MemoryRouter initialEntries={['/quan-ly/nhac']}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </MemoryRouter>,
  )
  return server
}

const mp3 = (name: string, size = 3) => {
  const file = new File(['abc'], name, { type: 'audio/mpeg' })
  Object.defineProperty(file, 'size', { value: size })
  return file
}
const names = () => screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[1].textContent)
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

test('adds music, with the name of the file as a suggestion', async () => {
  const post = vi.fn<(body: unknown) => { status: number }>(() => ({ status: 201 }))
  const server = open({ 'GET /music': { body: [] }, 'POST /admin/music': post })
  expect(await screen.findByText('Chưa có bản nhạc nào.')).toBeInTheDocument()
  await userEvent.upload(screen.getByLabelText(/^Tệp nhạc/), mp3('Chiều thu.mp3'))
  expect(screen.getByLabelText('Tên bản nhạc')).toHaveValue('Chiều thu')
  server['GET /music'] = { body: music }
  await press('Thêm')
  expect(await screen.findByRole('row', { name: /Chiều thu/ })).toHaveTextContent('3:42')
  expect(screen.getByRole('row', { name: /Mưa/ })).toHaveTextContent('1:05')
  expect((post.mock.calls[0][0] as FormData).get('name')).toBe('Chiều thu')
  expect(screen.getByLabelText('Tên bản nhạc')).toHaveValue('')
})

test('explains what is wrong with a file', async () => {
  const post = vi.fn(() => failure(400, 'MUSIC_INVALID'))
  open({ 'POST /admin/music': post })
  const file = await screen.findByLabelText(/^Tệp nhạc/)
  await press('Thêm')
  expect(await screen.findByText('Hãy chọn một tệp nhạc.')).toBeInTheDocument()
  await userEvent.upload(file, mp3('dài.mp3', 10 * 1024 * 1024 + 1))
  await press('Thêm')
  expect(await screen.findByText('Tệp này lớn hơn 10 MB.')).toBeInTheDocument()
  expect(post).not.toHaveBeenCalled()
  await userEvent.upload(file, mp3('ảnh.mp3'))
  await press('Thêm')
  expect(await screen.findByText('Tệp này không phải nhạc MP3.')).toBeInTheDocument()
})

test('changes the order', async () => {
  const put = vi.fn<(body: unknown) => { status: number; body?: unknown }>(() => ({ status: 204 }))
  const server = open({ 'PUT /admin/music-order': put })
  await screen.findByRole('row', { name: /Mưa/ })
  // The first piece cannot go up.
  await press('Chuyển Chiều thu lên')
  expect(put).not.toHaveBeenCalled()
  server['GET /music'] = { body: music.toReversed() }
  await press('Chuyển Mưa lên')
  expect(put).toHaveBeenCalledWith({ ids: ['b', 'a'] })
  await vi.waitFor(() => expect(names()).toEqual(['Mưa', 'Chiều thu']))

  put.mockReturnValue(failure(409, 'MUSIC_CHANGED'))
  await press('Chuyển Mưa xuống')
  expect(await screen.findByRole('alert')).toHaveTextContent('Danh sách nhạc vừa được thay đổi ở nơi khác.')
})

test('renames and deletes', async () => {
  const put = vi.fn(() => ({ status: 204 }))
  const server = open({ 'PUT /admin/music/a': put, 'DELETE /admin/music/b': { status: 204 } })
  await screen.findByRole('row', { name: /Mưa/ })
  await press('Đổi tên Chiều thu')
  const name = screen.getByLabelText('Đổi tên “Chiều thu”')
  expect(name).toHaveFocus()
  await userEvent.clear(name)
  await userEvent.type(name, 'Chiều đông{Enter}')
  expect(put).toHaveBeenCalledWith({ name: 'Chiều đông' })
  expect(await screen.findByRole('button', { name: 'Đổi tên Chiều thu' })).toHaveFocus()

  await press('Xóa Mưa')
  await userEvent.click(within(screen.getByRole('dialog', { name: 'Xóa “Mưa”?', hidden: true })).getByText('Không xóa'))
  expect(names()).toContain('Mưa')
  await press('Xóa Mưa')
  server['GET /music'] = { body: [music[0]] }
  await userEvent.click(screen.getByText('Xóa bản nhạc'))
  await vi.waitFor(() => expect(names()).toEqual(['Chiều thu']))
})

test('plays a piece for the owner', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
    fireEvent.pause(this)
  })
  open({})
  await userEvent.click(await screen.findByRole('button', { name: 'Nghe thử Mưa' }))
  expect(play).toHaveBeenCalledOnce()
  expect(document.querySelector('audio')).toHaveAttribute('src', '/photos/music/b.mp3')
  await press('Dừng Mưa')
  expect(pause).toHaveBeenCalledOnce()
  expect(screen.getByRole('button', { name: 'Nghe thử Mưa' })).toBeInTheDocument()

  await press('Nghe thử Chiều thu')
  fireEvent.error(document.querySelector('audio')!)
  expect(await screen.findByRole('alert')).toHaveTextContent('Không phát được bản nhạc này.')
})
