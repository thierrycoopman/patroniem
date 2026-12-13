import { Search as Lens, SlidersHorizontal } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { discovery } from '../locales/nl/visitor'
import { nl } from '../nl'

export function SearchForm({ advanced = false }: { advanced?: boolean }) {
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
        <Lens size={21} />
        <input
          aria-label={discovery.name}
          name="q"
          defaultValue={params.get('q') || ''}
          placeholder={nl.placeholder}
        />
        <button type="submit" className="btn primary">
          {nl.search}
        </button>
      </div>
      {advanced ? (
        <div className="criteria">
          <label>
            {discovery.place}
            <input name="plaats" defaultValue={params.get('plaats') || ''} />
          </label>
          <label>
            {discovery.bornNear}
            <input name="jaar" type="number" defaultValue={params.get('jaar') || ''} />
          </label>
          <label>
            {discovery.relative}
            <input name="familie" defaultValue={params.get('familie') || ''} />
          </label>
        </div>
      ) : (
        <Link to={preview ? '/zoeken?preview=1' : '/zoeken'}>
          <SlidersHorizontal size={16} />
          {nl.more}
        </Link>
      )}
    </form>
  )
}
