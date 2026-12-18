import { useEffect, useRef, useState, type RefObject } from 'react'
import * as t from '../locales/index.ts'

export function useRouteAnnouncement({
  main,
  pathname,
  hash,
  navigation,
  admin,
  siteTitle,
}: {
  main: RefObject<HTMLElement | null>
  pathname: string
  hash: string
  navigation: string
  admin: boolean
  siteTitle: string
}) {
  const previousPath = useRef(pathname)
  const [announcement, setAnnouncement] = useState('')

  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    if (hash) return
    main.current?.focus({ preventScroll: true })
    if (navigation !== 'POP') window.scrollTo(0, 0)
  }, [hash, main, navigation, pathname])

  useEffect(() => {
    const content = main.current
    if (!content) return
    let announced = false
    const reveal = () => {
      const heading = content.querySelector(admin ? 'h2' : 'h1')
      const title = heading?.textContent?.trim()
      if (admin) document.title = [title, t.common.admin, siteTitle].filter(Boolean).join(' · ')
      if (!announced && title && document.activeElement === content) {
        announced = true
        setAnnouncement(t.common.pageOpened(title))
        if (!admin) observer.disconnect()
      }
    }
    const observer = new MutationObserver(reveal)
    observer.observe(content, { childList: true, subtree: true, characterData: true })
    reveal()
    return () => observer.disconnect()
  }, [admin, main, pathname, siteTitle])

  return announcement
}
