import { Link } from 'react-router'
import { nl } from '../nl'
import { usePageTitle } from './PageTitle'

export function Missing({ embedded = false, site }: { embedded?: boolean; site?: string }) {
  usePageTitle(nl.missing, site, !embedded)
  const Heading = embedded ? 'h2' : 'h1'
  return (
    <div className="entry">
      <Heading>{nl.missing}</Heading>
      <Link to={embedded ? '/zoeken' : '/'}>{embedded ? nl.search : nl.back}</Link>
    </div>
  )
}
