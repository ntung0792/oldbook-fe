import { useId, useRef, useState, type ChangeEvent } from 'react'
import { flushSync } from 'react-dom'
import { cutOutQrCode } from '../../lib/qr.ts'

/** The QR code of the bank account. It is saved together with the other settings. */
export function QrCodeField({ saved }: { saved?: string }) {
  const id = useId()
  const fileInput = useRef<HTMLInputElement>(null)
  const chooseButton = useRef<HTMLButtonElement>(null)
  const [picture, setPicture] = useState(saved ?? '')
  const [searching, setSearching] = useState(false)
  const [refused, setRefused] = useState(false)

  /** The buttons change with the picture, so the focus moves to the new one. */
  function show(next: string) {
    flushSync(() => setPicture(next))
    chooseButton.current?.focus()
  }

  async function onChoose(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    // Without this, choosing the same file again would do nothing.
    input.value = ''
    if (!file) return
    setRefused(false)
    setSearching(true)
    const found = await cutOutQrCode(file).catch(() => undefined)
    setSearching(false)
    if (found) show(found)
    else setRefused(true)
  }

  function remove() {
    setRefused(false)
    show('')
  }

  const choose = {
    ref: chooseButton,
    type: 'button',
    'aria-describedby': `${id}-note`,
    onClick: () => fileInput.current?.click(),
  } as const

  return (
    <fieldset>
      <legend>
        Ảnh mã QR <span className="optional">(không bắt buộc)</span>
      </legend>
      <input type="hidden" name="qrCode" value={picture} />
      <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onChoose} />
      <div className="qr-field">
        {picture ? (
          <img src={picture} alt="Mã QR của tài khoản" />
        ) : (
          <button {...choose} className="add-photo">
            {searching ? 'Đang tìm mã…' : 'Thêm ảnh'}
          </button>
        )}
        <div className="stack">
          {refused && (
            <p className="field-error" role="alert">
              Không tìm thấy mã QR trong ảnh này. Hãy chọn ảnh rõ hơn.
            </p>
          )}
          <p id={`${id}-note`} className="field-hint">
            {picture
              ? 'Bấm “Lưu cài đặt” để khách chọn chuyển khoản thấy mã này. Hãy quét thử để kiểm tra đúng tài khoản của bạn.'
              : 'Chọn ảnh chụp màn hình mã QR từ ứng dụng ngân hàng. Phần thừa quanh mã được tự động cắt bỏ.'}
          </p>
          {picture && (
            <div className="row">
              <button {...choose} className="button outline small">
                {searching ? 'Đang tìm mã…' : 'Đổi ảnh'}
              </button>
              <button type="button" className="button danger outline small" onClick={remove}>
                Xóa ảnh
              </button>
            </div>
          )}
        </div>
      </div>
    </fieldset>
  )
}
