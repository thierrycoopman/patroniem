const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

export interface RateLimiterOptions {
  shortWindowMs?: number
  shortLimit?: number
  dailyLimit?: number
  maxKeys?: number
}

export function createRateLimiter({
  shortWindowMs = 15 * MINUTE,
  shortLimit = 5,
  dailyLimit = 20,
  maxKeys = 2048,
}: RateLimiterOptions = {}) {
  const hits = new Map<string, number[]>()

  return function allow(key: string, now = Date.now()): boolean {
    const dayCutoff = now - DAY
    const shortCutoff = now - shortWindowMs
    const prior = (hits.get(key) ?? []).filter((timestamp) => timestamp > dayCutoff)
    const recent = prior.filter((timestamp) => timestamp > shortCutoff).length
    if (recent >= shortLimit || prior.length >= dailyLimit) {
      hits.set(key, prior)
      return false
    }
    prior.push(now)
    hits.delete(key)
    hits.set(key, prior)
    if (hits.size > maxKeys) {
      for (const [existing, timestamps] of hits) {
        if (hits.size <= maxKeys) break
        if (!timestamps.some((timestamp) => timestamp > dayCutoff) || existing !== key) {
          hits.delete(existing)
        }
      }
    }
    return true
  }
}
