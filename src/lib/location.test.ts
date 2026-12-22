import { afterEach, describe, expect, it, vi } from 'vitest'
import { getBrowserLocation } from './location'

type Get = Geolocation['getCurrentPosition']

function stubGeolocation(getCurrentPosition: Get, isSecureContext = true) {
  vi.stubGlobal('isSecureContext', isSecureContext)
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } })
}

const succeedWith = (coords: object) =>
  vi.fn<Get>((onSuccess) => onSuccess({ coords } as GeolocationPosition))
const failWith = (code: number) =>
  vi.fn<Get>((_, onError) =>
    onError?.({
      code,
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
    } as GeolocationPositionError),
  )

afterEach(() => vi.unstubAllGlobals())

describe('getBrowserLocation', () => {
  it('returns the fix and asks with a time limit', async () => {
    const get = succeedWith({ latitude: 60, longitude: 25, accuracy: 30, speed: 1 })
    stubGeolocation(get)
    await expect(getBrowserLocation()).resolves.toEqual({
      latitude: 60,
      longitude: 25,
      accuracy: 30,
    })
    expect(get.mock.calls[0]![2]).toMatchObject({ timeout: 15_000, maximumAge: 60_000 })
  })

  it.each([
    [1, 'denied'],
    [2, 'unavailable'],
    [3, 'timeout'],
  ])('turns browser error %d into "%s"', async (code, problem) => {
    stubGeolocation(failWith(code))
    await expect(getBrowserLocation()).rejects.toMatchObject({ problem })
  })

  it('treats impossible coordinates as unavailable', async () => {
    stubGeolocation(succeedWith({ latitude: NaN, longitude: 25, accuracy: 30 }))
    await expect(getBrowserLocation()).rejects.toMatchObject({ problem: 'unavailable' })
  })

  it('does not ask on an insecure page', async () => {
    const get = succeedWith({})
    stubGeolocation(get, false)
    await expect(getBrowserLocation()).rejects.toMatchObject({ problem: 'unsupported' })
    expect(get).not.toHaveBeenCalled()
  })
})
