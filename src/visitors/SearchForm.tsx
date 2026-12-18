import { Search as Lens, SlidersHorizontal } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import * as t from '../locales/index.ts'

export function SearchForm({ advanced = false, extra }: { advanced?: boolean; extra?: ReactNode }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const preview = params.get('preview') === '1'

  return (
    <form
      action="/zoeken"
      onSubmit={(event) => {
        event.preventDefault()
        const fields = new URLSearchParams()
        new FormData(event.currentTarget).forEach((value, key) => {
          if (typeof value === 'string' && value.trim()) fields.set(key, value.trim())
        })
        navigate({ pathname: '/zoeken', search: fields.toString() })
      }}
      className="finder"
      key={params.toString()}
    >
      {preview && <input type="hidden" name="preview" value="1" />}
      <div className="query">
        <Lens size={20} aria-hidden />
        <input
          aria-label={t.site.searchForm.nameLabel}
          name="q"
          defaultValue={params.get('q') || ''}
          placeholder={t.common.placeholder}
        />
        <button type="submit" className="btn primary">
          {t.common.search}
        </button>
      </div>
      {advanced ? (
        <div className="criteria">
          <label>
            {t.site.searchForm.place}
            <input name="plaats" defaultValue={params.get('plaats') || ''} />
          </label>
          <label>
            {t.site.searchForm.birthYear}
            <input name="jaar" type="number" defaultValue={params.get('jaar') || ''} />
          </label>
          <label>
            {t.site.searchForm.relative}
            <input name="familie" defaultValue={params.get('familie') || ''} />
          </label>
        </div>
      ) : (
        <div className="finder-links">
          <Link className="link" to={preview ? '/zoeken?preview=1' : '/zoeken'}>
            <SlidersHorizontal size={18} aria-hidden />
            {t.common.more}
          </Link>
          {extra}
        </div>
      )}
    </form>
  )
}
