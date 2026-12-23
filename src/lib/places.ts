import type { Place } from './data'

/** Lower case without accents, so "jarvenpaa" finds Järvenpää and "abo" finds Åbo. */
const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean)
    .join(' ')

/**
 * Places matching what the person typed. Exact names come first, followed by prefixes and then other matches; within each group the dataset's order (municipal centres, then largest first) is kept.
 * The full label also matches, so "Kallio, Helsinki" finds itself.
 */
export function searchPlaces(places: readonly Place[], query: string): Place[] {
  const wanted = fold(query)
  if (!wanted) return []
  const exact: Place[] = []
  const starts: Place[] = []
  const contains: Place[] = []
  for (const place of places) {
    const names = [placeLabel(place), place.name, ...place.otherNames].map(fold)
    if (names.includes(wanted)) exact.push(place)
    else if (names.some((name) => name.startsWith(wanted))) starts.push(place)
    else if (names.some((name) => name.includes(wanted))) contains.push(place)
  }
  return [...exact, ...starts, ...contains]
}

export const placeLabel = (place: Place) =>
  place.name === place.municipality ? place.name : `${place.name}, ${place.municipality}`
