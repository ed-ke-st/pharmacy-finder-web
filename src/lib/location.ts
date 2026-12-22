import { isValidCoordinates, type Coordinates } from './geo'

export interface LocationFix extends Coordinates {
  /** Radius in metres that the browser is 95% confident in. */
  accuracy: number
}

export type LocationProblem = 'denied' | 'unavailable' | 'timeout' | 'unsupported'

export class LocationError extends Error {
  constructor(readonly problem: LocationProblem) {
    super(problem)
  }
}

export type GetLocation = () => Promise<LocationFix>

const OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  // A fix from the last minute is fresh enough to pick a pharmacy.
  maximumAge: 60_000,
}

export const getBrowserLocation: GetLocation = () =>
  new Promise((resolve, reject) => {
    if (!('geolocation' in navigator) || !window.isSecureContext) {
      reject(new LocationError('unsupported'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const { latitude, longitude, accuracy } = coords
        if (
          isValidCoordinates({ latitude, longitude }) &&
          Number.isFinite(accuracy) &&
          accuracy >= 0
        ) {
          resolve({ latitude, longitude, accuracy })
        } else {
          reject(new LocationError('unavailable'))
        }
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) reject(new LocationError('denied'))
        else if (error.code === error.TIMEOUT) reject(new LocationError('timeout'))
        else reject(new LocationError('unavailable'))
      },
      OPTIONS,
    )
  })
