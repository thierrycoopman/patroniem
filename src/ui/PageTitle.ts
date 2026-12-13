import { useEffect } from 'react'
import { visitor } from '../locales/nl/visitor'

export function usePageTitle(title?: string, site?: string, enabled = true) {
  useEffect(() => {
    if (enabled) {
      document.title = [...new Set([title, site, visitor.siteName].filter(Boolean))].join(' · ')
    }
  }, [title, site, enabled])
}
