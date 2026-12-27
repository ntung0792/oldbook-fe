import { useId, useRef, useState, type ChangeEvent } from 'react'
import { flushSync } from 'react-dom'
import type { components } from '../../api/schema.d.ts'
import { api, ApiError } from '../../lib/api.ts'
import { errorMessage } from '../../lib/messages.ts'

export type Photo = components['schemas']['OwnerPhoto']

const MAX_PHOTOS = 6
const MAX_BYTES = 10 * 1024 * 1024

const refusals: Record<string, string> = {
  PHOTO_INVALID: 'không phải ảnh JPEG, PNG hoặc WebP.',
  PHOTO_TOO_LARGE: 'lớn hơn 10 MB.',
  PHOTO_TOO_MANY_PIXELS: 'có kích thước quá lớn. Hãy thu nhỏ ảnh rồi thử lại.',
  TOO_MANY_PHOTOS: 'chưa được thêm vì mỗi sách có tối đa 6 ảnh.',
}

function refusal(file: File, error: unknown) {
  const reason = error instanceof ApiError ? refusals[error.code] : undefined
  return `“${file.name}” ${reason ?? `chưa tải lên được. ${errorMessage(error)}`}`
}

type PhotosFieldProps = {
  photos: Photo[]
  /** Takes a function, because the owner can move or remove photos while others are still uploading. */
  setPhotos: (change: (photos: Photo[]) => Photo[]) => void
  uploading: boolean
  setUploading: (uploading: boolean) => void
  error?: string
}

/** Uploads photos as soon as they are chosen. The first photo is the cover. */
export function PhotosField({ photos, setPhotos, uploading, setUploading, error }: PhotosFieldProps) {
  const id = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const [refused, setRefused] = useState<string[]>([])

  async function onChoose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const files = [...(input.files ?? [])]
    // Without this, choosing the same file again would do nothing.
    input.value = ''
    setRefused([])
    setUploading(true)
    let free = MAX_PHOTOS - photos.length
    // One at a time, because the server needs a lot of memory for each photo.
    for (const file of files) {
      try {
        if (free === 0) throw new ApiError(400, 'TOO_MANY_PHOTOS')
        if (file.size > MAX_BYTES) throw new ApiError(413, 'PHOTO_TOO_LARGE')
        const body = new FormData()
        body.append('file', file)
        const photo = await api<Photo>('POST', '/admin/photos', body)
        free--
        setPhotos((current) => [...current, photo])
      } catch (e) {
        setRefused((current) => [...current, refusal(file, e)])
      }
    }
    setUploading(false)
  }

  function move(from: number, to: number, button: HTMLButtonElement) {
    if (to < 0 || to >= photos.length) return
    flushSync(() =>
      setPhotos((current) => {
        const next = [...current]
        next.splice(to, 0, ...next.splice(from, 1))
        return next
      }),
    )
    // The browser drops the focus when the photo moves. With it, the owner can press the same key again.
    button.focus()
  }

  function remove(photo: Photo) {
    flushSync(() => setPhotos((current) => current.filter((p) => p.id !== photo.id)))
    fileInput.current?.focus()
  }

  return (
    <fieldset>
      <legend>
        Ảnh sách <span className="optional">(1 đến 6 ảnh, tối đa 10 MB mỗi ảnh)</span>
      </legend>
      <ul className="photos">
        {photos.map((photo, i) => (
          <li key={photo.id}>
            <img className="photo" src={photo.smallUrl} alt={`Ảnh ${i + 1}`} />
            {i === 0 && <span className="tag">Ảnh bìa</span>}
            <div className="photo-actions">
              <span>
                <button
                  type="button"
                  className="link"
                  aria-label={`Chuyển ảnh ${i + 1} sang trái`}
                  aria-disabled={i === 0}
                  onClick={(event) => move(i, i - 1, event.currentTarget)}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="link"
                  aria-label={`Chuyển ảnh ${i + 1} sang phải`}
                  aria-disabled={i === photos.length - 1}
                  onClick={(event) => move(i, i + 1, event.currentTarget)}
                >
                  ›
                </button>
              </span>
              <button type="button" className="link" aria-label={`Xóa ảnh ${i + 1}`} onClick={() => remove(photo)}>
                Xóa
              </button>
            </div>
          </li>
        ))}
        {photos.length < MAX_PHOTOS && (
          <li>
            <label className="add-photo">
              {uploading ? 'Đang tải ảnh…' : 'Thêm ảnh'}
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={uploading}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                onChange={onChoose}
              />
            </label>
          </li>
        )}
      </ul>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
      <div role="alert">
        {refused.map((text) => (
          <p key={text} className="field-error">
            {text}
          </p>
        ))}
      </div>
    </fieldset>
  )
}
