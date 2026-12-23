import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { tm35finToWgs84 } from '../../scripts/tm35fin.mjs'
import { loadData, parsePharmacies, parsePlaces } from './data'
import { formatDistance } from './format'
import { findNearest } from './nearest'
import { placeLabel, searchPlaces } from './places'

const file = (...records: unknown[]) => ({ schemaVersion: 1, records })
const good = { id: 'a', name: 'Test Pharmacy', latitude: 60, longitude: 25 }

describe('parsePharmacies', () => {
  it('keeps good records and skips bad or repeated ones', () => {
    const parsed = parsePharmacies(
      file(
        good,
        { ...good, name: 'Repeat' },
        { ...good, id: 'b', latitude: 95 },
        { ...good, id: '' },
        null,
        7,
      ),
    )
    expect(parsed.map((p) => p.name)).toEqual(['Test Pharmacy'])
  })

  it('keeps a pharmacy with no name or address, without inventing either', () => {
    const [parsed] = parsePharmacies(file({ id: 'a', latitude: 60, longitude: 25, name: ' ' }))
    expect(parsed).toMatchObject({ name: null, street: null, city: null })
  })

  it.each([null, [], {}, { schemaVersion: 2, records: [] }, { schemaVersion: 1 }])(
    'throws on an unrecognised file: %j',
    (bad) => {
      expect(() => parsePharmacies(bad)).toThrow()
    },
  )
})

describe('formatDistance', () => {
  it.each([
    [0, 'under 10 m'],
    [87, '90 m'],
    [994, '990 m'],
    [996, '1.0 km'],
    [1234, '1.2 km'],
    [9960, '10 km'],
    [140_600, '141 km'],
  ])('%d m is shown as %s', (metres, shown) => {
    expect(formatDistance(metres)).toBe(shown)
  })
})

describe('shipped data', () => {
  const read = (name: string): { records: unknown[] } =>
    JSON.parse(readFileSync(`public/data/${name}`, 'utf8'))
  const pharmacyFile = read('pharmacies.v1.json')
  const placeFile = read('places.v1.json')
  const pharmacies = parsePharmacies(pharmacyFile)
  const places = parsePlaces(placeFile)

  it('has no records the app would skip', () => {
    expect(pharmacies).toHaveLength(pharmacyFile.records.length)
    expect(places).toHaveLength(placeFile.records.length)
  })

  it('has about as many pharmacies as the country does', () => {
    expect(pharmacies.length).toBeGreaterThan(780)
    expect(pharmacies.length).toBeLessThan(900)
  })

  it('stays inside Finland', () => {
    for (const { latitude, longitude } of [...pharmacies, ...places]) {
      expect(latitude).toBeGreaterThan(59.7)
      expect(latitude).toBeLessThan(70.1)
      expect(longitude).toBeGreaterThan(19)
      expect(longitude).toBeLessThan(31.6)
    }
  })

  it.each([
    ['Ii', 'Ii'],
    ['Tervo', 'Tervo'],
    ['Tervola', 'Tervola'],
    ['helsinki', 'Helsinki'],
    ['Åbo', 'Turku'],
    ['abo', 'Turku'],
    ['jarvenpaa', 'Järvenpää'],
    ['kallio', 'Kallio, Helsinki'],
    ['karkola', 'Kärkölä'],
    ['maarianhamina', 'Mariehamn'],
    ['Kallio, Helsinki', 'Kallio, Helsinki'],
    ['kallio helsink', 'Kallio, Helsinki'],
  ])('finds "%s" first as %s', (query, label) => {
    expect(placeLabel(searchPlaces(places, query)[0]!)).toBe(label)
  })

  it('gives every place a label of its own', () => {
    expect(new Set(places.map(placeLabel)).size).toBe(places.length)
  })

  it('returns no places for blank or unknown text', () => {
    expect(searchPlaces(places, '  ')).toEqual([])
    expect(searchPlaces(places, 'zzzz')).toEqual([])
  })

  it('finds a pharmacy within 1 km of the centre of every big city', () => {
    for (const city of places.slice(0, 5)) {
      expect(findNearest(city, pharmacies, 1)[0]!.distance, city.name).toBeLessThan(1000)
    }
  })
})

describe('loadData', () => {
  const pharmacyFile = { ...file(good), snapshotDate: '2026-12-22' }
  const stubFiles = (files: Record<string, unknown>) =>
    vi.stubGlobal('fetch', async (path: string) => {
      const body = files[path.split('/').at(-1)!]
      return body ? Response.json(body) : new Response(null, { status: 404 })
    })
  afterEach(() => vi.unstubAllGlobals())

  it('loads both files', async () => {
    stubFiles({ 'pharmacies.v1.json': pharmacyFile, 'places.v1.json': file(good) })
    const data = await loadData()
    expect(data).toMatchObject({ snapshotDate: '2026-12-22' })
    expect([data.pharmacies.length, data.places?.length]).toEqual([1, 1])
  })

  it('still works without the place list', async () => {
    stubFiles({ 'pharmacies.v1.json': pharmacyFile })
    await expect(loadData()).resolves.toMatchObject({ places: null })
  })

  it('fails without the pharmacy list, or without its date', async () => {
    stubFiles({ 'places.v1.json': file(good) })
    await expect(loadData()).rejects.toThrow('404')
    stubFiles({ 'pharmacies.v1.json': file(good) })
    await expect(loadData()).rejects.toThrow('snapshot date')
  })
})

describe('tm35finToWgs84', () => {
  it('matches the GRS 80 meridian arc at 60 degrees north', () => {
    const { latitude, longitude } = tm35finToWgs84(0.9996 * 6_654_072.819, 500_000)
    expect(latitude).toBeCloseTo(60, 7)
    expect(longitude).toBe(27)
  })

  it('puts a shop in the Mall of Tripla in Pasila', () => {
    const { latitude, longitude } = tm35finToWgs84(6_675_320, 385_306)
    expect(latitude).toBeCloseTo(60.198, 2)
    expect(longitude).toBeCloseTo(24.931, 2)
  })
})
