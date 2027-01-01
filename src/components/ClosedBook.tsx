/** The picture on the chat button: an old book in light leather with a bookmark, and a speech bubble on its cover. */
export function ClosedBook() {
  return (
    <svg className="closed-book" viewBox="0 0 84 104" aria-hidden="true">
      <defs>
        <linearGradient id="book-cover" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7e2b0" />
          <stop offset=".5" stopColor="#e6c07c" />
          <stop offset="1" stopColor="#cf9f55" />
        </linearGradient>
        <linearGradient id="book-spine">
          <stop offset="0" stopColor="#a8752f" />
          <stop offset=".45" stopColor="#eccb8a" />
          <stop offset="1" stopColor="#b98740" />
        </linearGradient>
        <linearGradient id="book-ribbon">
          <stop offset="0" stopColor="#6e1d17" />
          <stop offset=".4" stopColor="#b23a30" />
          <stop offset="1" stopColor="#7d231b" />
        </linearGradient>
      </defs>
      {/* From back to front: the back cover, the pages, the bookmark, the front cover and the spine. */}
      <path fill="#8a5b25" d="M9.5 5.5h66q3 0 3 3v84q0 3-3 3h-66z" />
      <path fill="#f3e6c6" d="M8 4h68v88H10z" />
      <path stroke="#bda274" strokeWidth=".8" d="M73.5 8v80M75.5 8v82M12 89h62M12 91.5h63" />
      <path fill="url(#book-ribbon)" d="M54 84h10v19l-5-4.5-5 4.5z" />
      <path fill="url(#book-cover)" stroke="#7a5120" d="M6 1h62q4 0 4 4v78q0 4-4 4H6q-5 0-5-5V6q0-5 5-5z" />
      <path fill="url(#book-spine)" d="M6 1h7v86H6q-5 0-5-5V6q0-5 5-5z" />
      <path stroke="#7a5120" d="M13.5 1.5v85M1 16h12M1 20h12M1 68h12M1 72h12" />
      {/* The lines that are pressed into the leather. */}
      <g fill="none" stroke="#8a5f26">
        <rect x="18" y="6" width="49" height="76" rx="1" strokeWidth="1.6" />
        <rect x="21" y="9" width="43" height="70" strokeWidth=".7" />
        <path d="M18 14q8 0 8-8M67 14q-8 0-8-8M18 74q8 0 8 8M67 74q-8 0-8 8" />
      </g>
      <g fill="none" stroke="#3a220d" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M25.5 29h34v23H43l-8.5 8v-8h-9z" />
        <path d="M32.5 37h20M32.5 44h13" />
      </g>
    </svg>
  )
}
