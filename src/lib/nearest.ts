import { distanceInMetres, isValidCoordinates, type Coordinates } from './geo'

export type WithDistance<T> = T & { distance: number }

/** The `count` closest items, closest first. Exact ties go to the lower id. */
export function findNearest<T extends Coordinates & { id: string }>(
  origin: Coordinates,
  items: readonly T[],
  count: number,
): WithDistance<T>[] {
  if (!isValidCoordinates(origin)) throw new RangeError('Invalid origin')
  return items
    .map((item) => ({ ...item, distance: distanceInMetres(origin, item) }))
    .sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : 1))
    .slice(0, count)
}

/**
 * True when the location is too rough to say which of the first two is closer.
 * Each distance can be off by up to `accuracy`, in opposite directions.
 */
export function isTooCloseToCall(
  results: readonly { distance: number }[],
  accuracy: number,
): boolean {
  const [first, second] = results
  if (!first || !second) return false
  return second.distance - first.distance < 2 * accuracy
}

/**
 * The results worth fitting on the map together. A far-off one would zoom the map
 * out until the nearest was a speck, so it is left for the person to pick.
 */
export function selectForView<T extends { distance: number }>(results: readonly T[]): T[] {
  const [nearest] = results
  if (!nearest) return []
  const limit = Math.max(2_000, nearest.distance * 3)
  return results.filter((result) => result.distance <= limit)
}
