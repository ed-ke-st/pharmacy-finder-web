import { describe, expect, it } from 'vitest'
import fixtures from '../../fixtures/behavior.v1.json'
import { distanceInMetres, EARTH_RADIUS_METRES, isValidCoordinates } from './geo'
import { findNearest, isTooCloseToCall, selectForView } from './nearest'

const point = ([latitude, longitude]: number[]) => ({
  latitude: latitude!,
  longitude: longitude!,
})

describe('distance', () => {
  it('uses the shared Earth radius', () => {
    expect(EARTH_RADIUS_METRES).toBe(fixtures.earthRadiusMetres)
  })

  it.each(fixtures.distances)('$name', ({ from, to, metres }) => {
    const there = distanceInMetres(point(from), point(to))
    expect(Math.abs(there - metres)).toBeLessThan(fixtures.toleranceMetres)
    expect(distanceInMetres(point(to), point(from))).toBeCloseTo(there, 6)
  })

  it.each([...fixtures.invalidCoordinates, [NaN, 25], [60, Infinity]].map((pair) => ({ pair })))(
    'rejects $pair as coordinates',
    ({ pair: [latitude, longitude] }) => {
      expect(isValidCoordinates({ latitude, longitude })).toBe(false)
    },
  )
})

describe('findNearest', () => {
  it.each(fixtures.nearest)('$name', ({ from, pharmacies, order }) => {
    const items = (pharmacies as [string, number, number][]).map(([id, ...at]) => ({
      id,
      ...point(at),
    }))
    expect(findNearest(point(from), items, 10).map((p) => p.id)).toEqual(order)
    expect(findNearest(point(from), items.reverse(), 10).map((p) => p.id)).toEqual(order)
  })

  it('refuses an invalid origin', () => {
    expect(() => findNearest({ latitude: NaN, longitude: 25 }, [], 1)).toThrow(RangeError)
  })
})

describe('isTooCloseToCall', () => {
  const at = (...distances: number[]) => distances.map((distance) => ({ distance }))

  it('compares the gap between the first two with twice the accuracy', () => {
    expect(isTooCloseToCall(at(100, 300), 101)).toBe(true)
    expect(isTooCloseToCall(at(100, 300), 100)).toBe(false)
  })

  it('is never uncertain with one result', () => {
    expect(isTooCloseToCall(at(100), 5000)).toBe(false)
  })
})

describe('selectForView', () => {
  const view = (...distances: number[]) =>
    selectForView(distances.map((distance) => ({ distance }))).map((r) => r.distance)

  it('keeps neighbours within 2 km, or three times the nearest', () => {
    expect(view(80, 220, 1900, 2100)).toEqual([80, 220, 1900])
    expect(view(5000, 15_000, 15_001)).toEqual([5000, 15_000])
  })

  it('always keeps the nearest', () => {
    expect(view(34_000, 149_000)).toEqual([34_000])
    expect(view()).toEqual([])
  })
})
