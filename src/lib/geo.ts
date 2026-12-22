export interface Coordinates {
  latitude: number
  longitude: number
}

/** Mean Earth radius in metres. The iOS app must use the same value. */
export const EARTH_RADIUS_METRES = 6_371_008.8

export function isValidCoordinates(value: {
  latitude?: unknown
  longitude?: unknown
}): value is Coordinates {
  const { latitude, longitude } = value
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  )
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180

/** Straight-line (great-circle) distance by the haversine formula. */
export function distanceInMetres(from: Coordinates, to: Coordinates): number {
  const halfLat = toRadians(to.latitude - from.latitude) / 2
  const halfLon = toRadians(to.longitude - from.longitude) / 2
  const h =
    Math.sin(halfLat) ** 2 +
    Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(halfLon) ** 2
  // Rounding can push h just past 1 for opposite points, where asin gives NaN.
  return 2 * EARTH_RADIUS_METRES * Math.asin(Math.sqrt(Math.min(1, h)))
}
