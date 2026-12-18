import { useEffect } from 'react'
import * as t from '../locales/index.ts'

export function usePageTitle(title?: string, site?: string, enabled = true) {
  useEffect(() => {
    if (enabled) {
      document.title = [...new Set([title, site, t.site.shell.siteName].filter(Boolean))].join(' · ')
    }
  }, [title, site, enabled])
}
