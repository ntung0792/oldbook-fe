import { useRef, useState, type ChangeEvent } from 'react'
import { Dialog } from '../../components/Dialog.tsx'
import { TextField } from '../../components/Field.tsx'
import { LoadingFailed } from '../../components/LoadingFailed.tsx'
import { Message } from '../../components/Message.tsx'
import { OtherProblem } from '../../components/OtherProblem.tsx'
import { api, ApiError } from '../../lib/api.ts'
import { invalidField, useSubmit } from '../../lib/forms.ts'
import { errorMessage, fieldMessage } from '../../lib/messages.ts'
import type { Music } from '../../lib/radio.ts'
import { useApi } from '../../lib/useApi.ts'

const MAX_BYTES = 10 * 1024 * 1024
const nameMessages = { LENGTH: 'Tên bản nhạc có tối đa 100 ký tự.' }

/** 222 seconds are "3:42". */
const formatLength = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** The music of the radio on the home page. */
export function MusicPage() {
  const { data: music, error, reload } = useApi<Music[]>('/music')
  const [problem, setProblem] = useState<unknown>()
  const [deletion, setDeletion] = useState<Music>()
  const [heard, setHeard] = useState<string>()
  const audio = useRef<HTMLAudioElement>(null)

  function listen(piece: Music) {
    setProblem(undefined)
    if (heard === piece.id) {
      audio.current!.pause()
      return
    }
    setHeard(piece.id)
    audio.current!.src = piece.url
    // onError reports a file that cannot be played.
    audio.current!.play().catch(() => {})
  }

  async function move(from: number, to: number) {
    if (!music || to < 0 || to >= music.length) return
    setProblem(undefined)
    const ids = music.map((piece) => piece.id)
    ids.splice(to, 0, ...ids.splice(from, 1))
    try {
      await api('PUT', '/admin/music-order', { ids })
    } catch (e) {
      setProblem(e)
    }
    reload()
  }

  return (
    <>
      <h1>Nhạc</h1>
      <p className="muted">
        Đài trên kệ sách phát các bản nhạc này theo thứ tự, rồi phát lại từ đầu. Nếu danh sách trống, trang web không hiện đài.
      </p>
      <AddMusic onAdded={reload} />
      {error !== undefined && <LoadingFailed error={error} onRetry={reload} />}
      {error === undefined && problem !== undefined && <Message kind="error">{errorMessage(problem)}</Message>}
      {music?.length === 0 && <p>Chưa có bản nhạc nào.</p>}
      {music && music.length > 0 && (
        <table className="table music">
          <thead>
            <tr>
              <th>Thứ tự</th>
              <th>Bản nhạc</th>
              <th>Thời lượng</th>
              <th aria-label="Thao tác" />
            </tr>
          </thead>
          <tbody>
            {music.map((piece, i) => (
              <MusicRow
                key={piece.id}
                piece={piece}
                place={i + 1}
                last={i === music.length - 1}
                heard={heard === piece.id}
                onListen={() => listen(piece)}
                onMove={(step) => move(i, i + step)}
                onRenamed={reload}
                onDelete={() => setDeletion(piece)}
              />
            ))}
          </tbody>
        </table>
      )}
      {deletion && (
        <DeleteMusic
          piece={deletion}
          onClose={() => setDeletion(undefined)}
          onDeleted={() => {
            if (heard === deletion.id) audio.current!.pause()
            setDeletion(undefined)
            reload()
          }}
        />
      )}
      {/* Instrumental music has no words to show. */}
      {/* oxlint-disable-next-line jsx-a11y/media-has-caption */}
      <audio
        ref={audio}
        onPause={() => setHeard(undefined)}
        onError={() => {
          setHeard(undefined)
          setProblem(new ApiError(0, 'MUSIC_UNPLAYABLE'))
        }}
      />
    </>
  )
}

function AddMusic({ onAdded }: { onAdded: () => void }) {
  const name = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const { onSubmit, error, pending } = useSubmit(async (values, form) => {
    const file = fileInput.current!.files?.[0]
    if (!file) throw invalidField('file', 'REQUIRED')
    if (file.size > MAX_BYTES) throw invalidField('file', 'TOO_LARGE')
    await api('POST', '/admin/music', values)
    form.reset()
    onAdded()
  })

  /** Suggests the name of the file, without ".mp3". */
  function onChoose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (file && !name.current!.value) name.current!.value = file.name.replace(/\.[^.]*$/, '').slice(0, 100)
  }

  const nameError = fieldMessage(error, 'name', nameMessages)
  const notMusic = error instanceof ApiError && error.code === 'MUSIC_INVALID'
  const fileError = notMusic
    ? 'Tệp này không phải nhạc MP3.'
    : fieldMessage(error, 'file', { REQUIRED: 'Hãy chọn một tệp nhạc.', TOO_LARGE: 'Tệp này lớn hơn 10 MB.' })

  return (
    <form className="add-music" onSubmit={onSubmit}>
      <div className="name-form">
        <TextField ref={name} label="Tên bản nhạc" name="name" placeholder="Ví dụ: Chiều thu" error={nameError} />
        <TextField
          ref={fileInput}
          label="Tệp nhạc (MP3, tối đa 10 MB)"
          name="file"
          type="file"
          accept=".mp3,audio/mpeg"
          onChange={onChoose}
          error={fileError}
        />
        <button className="button" aria-disabled={pending}>
          {pending ? 'Đang thêm…' : 'Thêm'}
        </button>
      </div>
      {error !== undefined && !nameError && !fileError && <Message kind="error">{errorMessage(error)}</Message>}
    </form>
  )
}

type MusicRowProps = {
  piece: Music
  place: number
  last: boolean
  /** Whether the owner listens to it now. */
  heard: boolean
  onListen: () => void
  onMove: (step: 1 | -1) => void
  onRenamed: () => void
  onDelete: () => void
}

function MusicRow({ piece, place, last, heard, onListen, onMove, onRenamed, onDelete }: MusicRowProps) {
  const [form, setForm] = useState<'unused' | 'open' | 'closed'>('unused')

  if (form === 'open') {
    return (
      <tr>
        <td colSpan={4} className="full">
          <RenameMusic
            piece={piece}
            onRenamed={() => {
              setForm('closed')
              onRenamed()
            }}
            onCancel={() => setForm('closed')}
          />
        </td>
      </tr>
    )
  }
  return (
    <tr>
      <td>{place}</td>
      <td>
        <strong>{piece.name}</strong>
      </td>
      <td className="muted">{formatLength(piece.seconds)}</td>
      <td className="full">
        <div className="actions">
          <button className="link listen" aria-label={`${heard ? 'Dừng' : 'Nghe thử'} ${piece.name}`} onClick={onListen}>
            {heard ? 'Dừng' : 'Nghe thử'}
          </button>
          <button className="link move" aria-label={`Chuyển ${piece.name} lên`} aria-disabled={place === 1} onClick={() => onMove(-1)}>
            ↑
          </button>
          <button className="link move" aria-label={`Chuyển ${piece.name} xuống`} aria-disabled={last} onClick={() => onMove(1)}>
            ↓
          </button>
          <button
            className="link"
            aria-label={`Đổi tên ${piece.name}`}
            // The focus returns here when the form closes.
            // oxlint-disable-next-line jsx-a11y/no-autofocus
            autoFocus={form === 'closed'}
            onClick={() => setForm('open')}
          >
            Đổi tên
          </button>
          <button className="link danger" aria-label={`Xóa ${piece.name}`} onClick={onDelete}>
            Xóa
          </button>
        </div>
      </td>
    </tr>
  )
}

type RenameMusicProps = { piece: Music; onRenamed: () => void; onCancel: () => void }

function RenameMusic({ piece, onRenamed, onCancel }: RenameMusicProps) {
  const { onSubmit, error } = useSubmit(async (values) => {
    await api('PUT', `/admin/music/${piece.id}`, { name: values.get('name') })
    onRenamed()
  })
  const nameError = fieldMessage(error, 'name', nameMessages)

  return (
    <form onSubmit={onSubmit}>
      <div className="name-form">
        <TextField
          label={`Đổi tên “${piece.name}”`}
          name="name"
          defaultValue={piece.name}
          // The owner just pressed "Đổi tên", so the focus moves on to the name.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          error={nameError}
        />
        <button className="button small">Lưu</button>
        <button type="button" className="button outline small" onClick={onCancel}>
          Hủy
        </button>
      </div>
      {error !== undefined && !nameError && <Message kind="error">{errorMessage(error)}</Message>}
    </form>
  )
}

type DeleteMusicProps = { piece: Music; onClose: () => void; onDeleted: () => void }

/** Asks before deleting, because it cannot be undone. */
function DeleteMusic({ piece, onClose, onDeleted }: DeleteMusicProps) {
  const { onSubmit, error, pending } = useSubmit(async () => {
    await api('DELETE', `/admin/music/${piece.id}`)
    onDeleted()
  })

  return (
    <Dialog title={`Xóa “${piece.name}”?`} onClose={onClose}>
      <form className="stack" onSubmit={onSubmit}>
        <p>Bản nhạc đã xóa không thể khôi phục.</p>
        <OtherProblem error={error} />
        <div className="row">
          <button className="button danger" aria-disabled={pending}>
            {pending ? 'Đang xóa…' : 'Xóa bản nhạc'}
          </button>
          <button type="button" className="button outline" onClick={onClose}>
            Không xóa
          </button>
        </div>
      </form>
    </Dialog>
  )
}
