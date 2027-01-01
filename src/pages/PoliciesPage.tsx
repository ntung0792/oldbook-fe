import { BackHome } from '../components/BackHome.tsx'
import { Page } from '../components/Page.tsx'
import { StoreContact } from '../components/StoreContact.tsx'
import { useStore } from '../lib/store.ts'

/** What the owner has written in the settings, for example about returns and delivery. */
export function PoliciesPage() {
  const { policies } = useStore()
  return (
    <Page above={<BackHome />} title="Chính sách của tiệm" width="mid">
      {policies ? (
        <p className="own-lines">{policies}</p>
      ) : (
        <p>
          Tiệm chưa công bố chính sách. <StoreContact /> nếu bạn cần hỏi thêm.
        </p>
      )}
    </Page>
  )
}
