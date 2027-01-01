import type { ReactNode, Ref } from 'react'

type PageProps = {
  /** Left out on the page of a book, where the title is inside the open book. */
  title?: ReactNode
  /** For pages that move the focus to their heading. */
  headingRef?: Ref<HTMLHeadingElement>
  /** Shows the title as the code of an order. */
  isCode?: boolean
  above?: ReactNode
  below?: ReactNode
  /** At the right of the title. */
  side?: ReactNode
  width?: 'slim' | 'mid' | 'full' | 'wide'
  /** For content that does not lie on a sheet of paper, such as the shelves. */
  bare?: boolean
  children: ReactNode
}

/** The frame of a customer page: the title on the picture of the shop, and the content on paper below it. */
export function Page({ title, headingRef, isCode, above, below, side, width = 'full', bare, children }: PageProps) {
  return (
    <div className={`page ${width}`}>
      <div className={title ? 'band' : 'band low'}>
        <div className="wrap">
          <div>
            {above && <p>{above}</p>}
            {title && (
              <h1 ref={headingRef} className={isCode ? 'order-code' : undefined} tabIndex={headingRef ? -1 : undefined}>
                {title}
              </h1>
            )}
            {below && <p>{below}</p>}
          </div>
          {side}
        </div>
      </div>
      <div className="wrap page-content">{bare ? children : <div className="paper">{children}</div>}</div>
    </div>
  )
}
