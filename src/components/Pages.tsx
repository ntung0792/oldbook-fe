import { Link, useLocation, useSearchParams } from 'react-router'

/** The current page number comes from the address, so the Back button and shared links work. */
export function usePage() {
  const page = Number(useSearchParams()[0].get('trang'))
  return Number.isInteger(page) && page > 0 ? page : 1
}

/** Links to nearby pages. The search text and filters stay the same. */
export function Pages({ total }: { total: number }) {
  const [params] = useSearchParams()
  const { state } = useLocation()
  const page = usePage()
  if (total < 2) return null

  const address = (number: number) => {
    const next = new URLSearchParams(params)
    next.set('trang', String(number))
    return `?${next}`
  }
  const numbers = Array.from({ length: total }, (_, i) => i + 1).filter((n) => Math.abs(n - page) <= 2)
  return (
    <nav className="pages" aria-label="Trang">
      {page > 1 && (
        <>
          <Link to={address(1)} state={state}>
            Trang đầu
          </Link>
          <Link to={address(Math.min(page - 1, total))} state={state}>
            Trang trước
          </Link>
        </>
      )}
      {numbers.map((n) => (
        <Link key={n} to={address(n)} state={state} aria-current={n === page ? 'page' : undefined}>
          {n}
        </Link>
      ))}
      {page < total && (
        <>
          <Link to={address(page + 1)} state={state}>
            Trang sau
          </Link>
          <Link to={address(total)} state={state}>
            Trang cuối
          </Link>
        </>
      )}
    </nav>
  )
}
