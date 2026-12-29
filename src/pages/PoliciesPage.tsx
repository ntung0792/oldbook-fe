import { StoreContact } from '../components/StoreContact.tsx'
import { useStore } from '../lib/store.ts'

/** What the owner has written in the settings, for example about returns and delivery. */
export function PoliciesPage() {
  const { policies } = useStore()
  return (
    <div className="medium stack">
      <h1>Chính sách của tiệm</h1>
      {policies ? (
        <p className="own-lines">{policies}</p>
      ) : (
        <p>
          Tiệm chưa công bố chính sách. <StoreContact /> nếu bạn cần hỏi thêm.
        </p>
      )}
    </div>
  )
}
