// ETRS-TM35FIN (EPSG:3067) metres to WGS84 degrees, by the inverse Krüger series.
// ETRS89 and WGS84 differ by under a metre, which does not matter here.
const SEMI_MAJOR_AXIS = 6378137
const FLATTENING = 1 / 298.257222101
const SCALE = 0.9996
const CENTRAL_MERIDIAN = 27
const FALSE_EASTING = 500000

const n = FLATTENING / (2 - FLATTENING)
const RECTIFYING_RADIUS = (SEMI_MAJOR_AXIS / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64)
const BETA = [
  n / 2 - (2 * n ** 2) / 3 + (37 * n ** 3) / 96,
  n ** 2 / 48 + n ** 3 / 15,
  (17 * n ** 3) / 480,
]
const DELTA = [
  2 * n - (2 * n ** 2) / 3 - 2 * n ** 3,
  (7 * n ** 2) / 3 - (8 * n ** 3) / 5,
  (56 * n ** 3) / 15,
]

const degrees = (radians) => (radians * 180) / Math.PI

export function tm35finToWgs84(northing, easting) {
  const xi = northing / (SCALE * RECTIFYING_RADIUS)
  const eta = (easting - FALSE_EASTING) / (SCALE * RECTIFYING_RADIUS)
  let x = xi
  let y = eta
  BETA.forEach((beta, i) => {
    const k = 2 * (i + 1)
    x -= beta * Math.sin(k * xi) * Math.cosh(k * eta)
    y -= beta * Math.cos(k * xi) * Math.sinh(k * eta)
  })
  const conformal = Math.asin(Math.sin(x) / Math.cosh(y))
  const latitude = DELTA.reduce(
    (sum, delta, i) => sum + delta * Math.sin(2 * (i + 1) * conformal),
    conformal,
  )
  return {
    latitude: degrees(latitude),
    longitude: CENTRAL_MERIDIAN + degrees(Math.atan2(Math.sinh(y), Math.cos(x))),
  }
}
