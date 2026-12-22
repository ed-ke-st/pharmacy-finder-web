import { isValidCoordinates, type Coordinates } from './geo'

export interface Pharmacy extends Coordinates {
  id: string
  name: string | null
  street: string | null
  postcode: string | null
  city: string | null
}

export interface Place extends Coordinates {
  id: string
  name: string
  municipality: string
  otherNames: string[]
}

export interface AppData {
  pharmacies: Pharmacy[]
  /** Null when the place list could not be loaded. Finding by location still works. */
  places: Place[] | null
  /** ISO date of the data snapshot. */
  snapshotDate: string
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null
const text = (value: unknown) =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null

/** Reads a dataset file, skipping bad or repeated records. Throws if the file itself is wrong. */
function parseRecords<T>(
  file: unknown,
  toRecord: (raw: Record<string, unknown> & Coordinates, id: string) => T | null,
): T[] {
  if (!isObject(file) || file.schemaVersion !== 1 || !Array.isArray(file.records)) {
    throw new Error('Unrecognised dataset format')
  }
  const byId = new Map<string, T>()
  for (const raw of file.records as unknown[]) {
    if (!isObject(raw) || !isValidCoordinates(raw)) continue
    const id = text(raw.id)
    if (!id || byId.has(id)) continue
    const record = toRecord(raw, id)
    if (record) byId.set(id, record)
  }
  return [...byId.values()]
}

export function parsePharmacies(file: unknown): Pharmacy[] {
  return parseRecords(file, (raw, id) => ({
    id,
    name: text(raw.name),
    street: text(raw.street),
    postcode: text(raw.postcode),
    city: text(raw.city),
    latitude: raw.latitude,
    longitude: raw.longitude,
  }))
}

export function parsePlaces(file: unknown): Place[] {
  return parseRecords(file, (raw, id) => {
    const name = text(raw.name)
    if (!name) return null
    return {
      id,
      name,
      municipality: text(raw.municipality) ?? name,
      otherNames: Array.isArray(raw.otherNames)
        ? raw.otherNames.filter((n): n is string => typeof n === 'string')
        : [],
      latitude: raw.latitude,
      longitude: raw.longitude,
    }
  })
}

const LOAD_TIMEOUT_MS = 20_000

async function fetchJson(path: string): Promise<unknown> {
  const response = await fetch(path, { signal: AbortSignal.timeout(LOAD_TIMEOUT_MS) })
  if (!response.ok) throw new Error(`${path} returned ${response.status}`)
  return response.json()
}

export async function loadData(): Promise<AppData> {
  const [pharmacyFile, places] = await Promise.all([
    fetchJson(`${import.meta.env.BASE_URL}data/pharmacies.v1.json`),
    fetchJson(`${import.meta.env.BASE_URL}data/places.v1.json`)
      .then(parsePlaces)
      .catch(() => null),
  ])
  const snapshotDate = isObject(pharmacyFile) ? text(pharmacyFile.snapshotDate) : null
  if (!snapshotDate || Number.isNaN(Date.parse(snapshotDate))) {
    throw new Error('Dataset has no snapshot date')
  }
  return {
    pharmacies: parsePharmacies(pharmacyFile),
    places,
    snapshotDate,
  }
}
