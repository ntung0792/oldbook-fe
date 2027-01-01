import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { fakeServer } from '../test-server.ts'
import { Radio } from './Radio.tsx'
import { RadioProvider } from './RadioProvider.tsx'

const piece = (id: string, name: string) => ({ id, name, seconds: 200, url: `/photos/music/${id}.mp3` })
const music = [piece('a', 'Chiều thu'), piece('b', 'Mưa'), piece('c', 'Dạo khúc')]

/** The browser plays nothing before the first click, unless a test says so. */
let allowed: boolean

beforeEach(() => {
  allowed = false
  localStorage.clear()
  // jsdom cannot play anything.
  let paused = true
  vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockImplementation(() => paused)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
    if (!allowed) return Promise.reject(new DOMException('', 'NotAllowedError'))
    paused = false
    fireEvent.play(this)
    fireEvent.playing(this)
    return Promise.resolve()
  })
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
    paused = true
    fireEvent.pause(this)
  })
})

async function open(pieces = music) {
  fakeServer({ 'GET /music': { body: pieces } })
  const { container } = render(
    <RadioProvider>
      <Radio />
      <button>Trang khác</button>
    </RadioProvider>,
  )
  // Until the answer of the server has arrived.
  await act(async () => {})
  return container.querySelector('audio')!
}

const radio = () => screen.getByRole('region', { name: 'Đài nhạc' })
const knob = () => screen.getByRole('switch', { name: 'Bật nhạc' })
/** The piece has played to its end. */
function finish(audio: HTMLAudioElement) {
  const now = Date.now()
  vi.spyOn(Date, 'now').mockReturnValue(now + 200_000)
  fireEvent.ended(audio)
}
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

test('starts by itself where the browser allows it', async () => {
  allowed = true
  await open()
  expect(knob()).toBeChecked()
  expect(radio()).toHaveTextContent('♪ Chiều thu')
})

test('starts with the first click anywhere, where the browser asks for one', async () => {
  await open()
  expect(knob()).not.toBeChecked()
  expect(radio()).toHaveTextContent('OFF')
  allowed = true
  await press('Trang khác')
  expect(knob()).toBeChecked()
  // Later clicks do not start it again.
  await userEvent.click(knob())
  await press('Trang khác')
  expect(knob()).not.toBeChecked()
})

test('the first click can also be on the red knob', async () => {
  await open()
  allowed = true
  await userEvent.click(knob())
  expect(knob()).toBeChecked()
})

test('stays off at the next visit after it was switched off', async () => {
  allowed = true
  await open()
  await userEvent.click(knob())
  document.body.innerHTML = ''
  const audio = await open()
  await press('Trang khác')
  expect(knob()).not.toBeChecked()
  expect(audio).not.toHaveAttribute('src')
  await userEvent.click(knob())
  expect(knob()).toBeChecked()
})

test('repeats the whole list', async () => {
  allowed = true
  const audio = await open()
  for (const name of ['Mưa', 'Dạo khúc', 'Chiều thu', 'Mưa']) {
    finish(audio)
    expect(radio()).toHaveTextContent(`♪ ${name}`)
    expect(knob()).toBeChecked()
  }
})

test('repeats a single piece', async () => {
  allowed = true
  const audio = await open([music[0]])
  finish(audio)
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2)
  expect(audio).toHaveAttribute('src', '/photos/music/a.mp3')
  expect(knob()).toBeChecked()
})

test('the buttons go round in both directions', async () => {
  allowed = true
  await open()
  await press('Bản nhạc trước')
  expect(radio()).toHaveTextContent('♪ Dạo khúc')
  await press('Bản nhạc sau')
  expect(radio()).toHaveTextContent('♪ Chiều thu')
})

test('the buttons start no music while the radio is off', async () => {
  const audio = await open()
  allowed = true
  // Also when this is the first click of the visitor.
  await press('Bản nhạc sau')
  expect(knob()).not.toBeChecked()

  await userEvent.click(knob())
  await userEvent.click(knob())
  await press('Bản nhạc sau')
  await press('Bản nhạc trước')
  await press('Bản nhạc trước')
  expect(knob()).not.toBeChecked()
  expect(radio()).toHaveTextContent('OFF')
  expect(localStorage.getItem('radio')).toBe('off')
  // The same music goes on.
  await userEvent.click(knob())
  expect(audio).toHaveAttribute('src', '/photos/music/a.mp3')
})

test('the tooltip of the red knob says what a click does', async () => {
  allowed = true
  await open()
  expect(screen.getByText('Tắt')).toBeInTheDocument()
  await userEvent.click(knob())
  expect(screen.getByText('Bật')).toBeInTheDocument()
})

test('skips files that cannot be played, and stops when none can', async () => {
  allowed = true
  const audio = await open()
  fireEvent.error(audio)
  expect(radio()).toHaveTextContent('♪ Mưa')
  finish(audio)
  expect(radio()).toHaveTextContent('♪ Dạo khúc')

  // From now on every file is damaged.
  vi.mocked(HTMLMediaElement.prototype.play).mockImplementation(() => Promise.reject(new DOMException('', 'NotSupportedError')))
  vi.mocked(HTMLMediaElement.prototype.play).mockClear()
  for (let i = 0; i < 3; i++) fireEvent.error(audio)
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2)
  expect(knob()).not.toBeChecked()
})

test('switches itself off when every piece ends at once, because the computer has no sound', async () => {
  allowed = true
  const audio = await open()
  for (let i = 0; i < 3; i++) fireEvent.ended(audio)
  expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(3)
  expect(knob()).not.toBeChecked()
})

test('without music there is no radio', async () => {
  await open([])
  await press('Trang khác')
  expect(screen.queryByRole('region')).not.toBeInTheDocument()
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled()
})
