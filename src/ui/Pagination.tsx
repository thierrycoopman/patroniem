import * as t from '../locales/index.ts'

export function Pagination({
  page,
  pageCount,
  onPage,
}: {
  page: number
  pageCount: number
  onPage: (next: number) => void
}) {
  if (pageCount <= 1) return null
  return (
    <div className="paging">
      <button type="button" className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {t.site.results.previous}
      </button>
      {t.site.results.pageOf(page, pageCount)}
      <button type="button" className="btn" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
        {t.site.results.next}
      </button>
    </div>
  )
}
