import { Link } from 'react-router'
import * as t from '../locales/index.ts'
import { nl } from '../nl'
import { usePageTitle } from './PageTitle'

export function Missing({ embedded = false, site }: { embedded?: boolean; site?: string }) {
  usePageTitle(nl.missing, site, !embedded)
  const Heading = embedded ? 'h2' : 'h1'
  return (
    <div className="entry">
      <Heading>{nl.missing}</Heading>
      <p>{t.common.missingWhy}</p>
      <Link className="btn" to={embedded ? '/zoeken' : '/'}>
        {embedded ? nl.search : nl.back}
      </Link>
    </div>
  )
}
