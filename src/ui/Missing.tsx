import { Link } from 'react-router'
import * as t from '../locales/index.ts'
import { usePageTitle } from './PageTitle'

export function Missing({ embedded = false, site }: { embedded?: boolean; site?: string }) {
  usePageTitle(t.common.missing, site, !embedded)
  const Heading = embedded ? 'h2' : 'h1'
  return (
    <div className="entry">
      <Heading>{t.common.missing}</Heading>
      <p>{t.common.missingWhy}</p>
      <Link className="btn" to={embedded ? '/zoeken' : '/'}>
        {embedded ? t.common.search : t.common.back}
      </Link>
    </div>
  )
}
