import { useStore } from '../lib/store.ts'

export function DemoBar() {
  if (useStore().mode !== 'DEMO') return null
  return (
    <div className="demo-bar">
      <strong>Trang demo.</strong> Sách và đơn hàng không có thật.
    </div>
  )
}
