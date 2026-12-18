export type SiteAccess = 'public' | 'invite-only'

export function validateOrigin(origin: string | undefined): origin is string {
  if (!origin || !origin.startsWith('https://')) return false
  try {
    return new URL(origin).origin === origin
  } catch {
    return false
  }
}

export function validateSiteAccess(access: string | undefined): access is SiteAccess {
  return access === 'public' || access === 'invite-only'
}
