const LOCALE = 'en-GB'

/** 87 -> "90 m", 1234 -> "1.2 km", 24400 -> "24 km". For display only, never for ordering. */
export function formatDistance(metres: number): string {
  const tens = Math.round(metres / 10) * 10
  if (tens < 10) return 'under 10 m'
  if (tens < 1000) return `${tens} m`
  const km = metres / 1000
  const digits = km < 9.95 ? 1 : 0
  return `${km.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits })} km`
}

export const formatDate = (isoDate: string) =>
  new Date(isoDate).toLocaleDateString(LOCALE, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
