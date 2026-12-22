// Turns the raw PTV, OpenStreetMap and GeoNames downloads into the two files the app
// ships, plus an audit report. Same input always gives the same output.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { tm35finToWgs84 } from './tm35fin.mjs'

const RAW = new URL('../data/raw/', import.meta.url)
const OUT = new URL('../public/data/', import.meta.url)
const read = (name) => readFileSync(new URL(name, RAW), 'utf8')
const sha256 = (text) => createHash('sha256').update(text).digest('hex')
const round = (n) => Math.round(n * 1e6) / 1e6
const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const isValid = (lat, lon) =>
  Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180

function metres(a, b) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.sqrt(Math.min(1, h)))
}

// --- Pharmacies ---
//
// The base is the pharmacy association's own list in the Suomi.fi service catalogue
// (PTV). OpenStreetMap adds the university pharmacies, which are not in that list,
// and positions where PTV has none or a wrong one.

const ptvText = read('ptv-pharmacies.json')
const ptv = JSON.parse(ptvText)
const osmText = read('osm-pharmacies.json')
const osm = JSON.parse(osmText)
// Overpass reports a timeout this way, with status 200 and only part of the data.
if (osm.remark) throw new Error(`Incomplete OpenStreetMap download: ${osm.remark}`)

const UNIVERSITY_PHARMACY = /^(itä-suomen )?yliopiston apteekki/i
// Same pharmacy at the same address, but the positions disagree by more than this.
const MISPLACED_METRES = 500
// OpenStreetMap has no postcode for this one, so it cannot be matched by rule.
const KNOWN_MATCHES = { 'Filialapoteket i Kumlinge': 'osm:node/5548395447' }

const titleCase = (text) =>
  text?.toLocaleLowerCase('fi').replace(/(^|[\s-])\p{L}/gu, (m) => m.toLocaleUpperCase('fi')) ??
  null
const compact = (text) => (text ?? '').toLocaleLowerCase('fi').replace(/[^\p{L}\p{N}]/gu, '')
const inFinnish = (values) =>
  (values?.find((v) => v.language === 'fi') ?? values?.[0])?.value ?? null

const osmPharmacies = osm.elements
  .map((element) => {
    const tags = element.tags ?? {}
    return {
      id: `osm:${element.type}/${element.id}`,
      name: tags.name?.trim() ?? null,
      street: [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ') || null,
      postcode: tags['addr:postcode'] ?? null,
      city: tags['addr:city'] ?? null,
      latitude: round(element.lat ?? element.center?.lat),
      longitude: round(element.lon ?? element.center?.lon),
    }
  })
  .filter((p) => isValid(p.latitude, p.longitude))

const sameAddress = (a, b) =>
  a.street && a.postcode === b.postcode && compact(a.street) === compact(b.street)
const sameName = (a, b) => a.postcode === b.postcode && compact(a.name) === compact(b.name)

const placedFromOsm = []
const movedToOsm = []
const withoutPosition = []
const pharmacies = []

for (const channel of ptv.channels) {
  if (channel.serviceChannelType !== 'ServiceLocation') continue // Online shops
  const name = inFinnish(channel.serviceChannelNames)
  const address = channel.addresses[0]?.streetAddress
  const pharmacy = {
    id: `ptv:${channel.id}`,
    name,
    street: [inFinnish(address?.street), address?.streetNumber].filter(Boolean).join(' ') || null,
    postcode: address?.postalCode ?? null,
    city: titleCase(inFinnish(address?.postOffice)),
  }
  const twin =
    osmPharmacies.find((p) => p.id === KNOWN_MATCHES[name]) ??
    osmPharmacies.find((p) => sameAddress(p, pharmacy)) ??
    osmPharmacies.find((p) => sameName(p, pharmacy))
  const twinPosition = twin && { latitude: twin.latitude, longitude: twin.longitude }

  if (address?.coordinateState !== 'Ok') {
    if (!twinPosition) {
      withoutPosition.push(name)
      continue
    }
    placedFromOsm.push(name)
    pharmacies.push({ ...pharmacy, ...twinPosition })
    continue
  }
  const official = tm35finToWgs84(Number(address.latitude), Number(address.longitude))
  const gap = twin && sameAddress(twin, pharmacy) ? metres(official, twin) : 0
  if (gap > MISPLACED_METRES) movedToOsm.push(`${name} (${Math.round(gap)} m)`)
  const position = gap > MISPLACED_METRES ? twinPosition : official
  pharmacies.push({
    ...pharmacy,
    latitude: round(position.latitude),
    longitude: round(position.longitude),
  })
}

const universityPharmacies = osmPharmacies.filter((p) => UNIVERSITY_PHARMACY.test(p.name ?? ''))
pharmacies.push(...universityPharmacies)
pharmacies.sort(byId)

if (new Set(pharmacies.map((p) => p.id)).size !== pharmacies.length) {
  throw new Error('Duplicate pharmacy ids')
}
if (pharmacies.some((p) => !isValid(p.latitude, p.longitude))) throw new Error('Invalid position')
// A sudden drop means a broken download, not hundreds of closures.
if (pharmacies.length < 780) throw new Error(`Only ${pharmacies.length} pharmacies`)

// For review: in OpenStreetMap, but over 1 km from everything we ship.
const onlyInOsm = osmPharmacies
  .filter((p) => pharmacies.every((q) => metres(p, q) > 1000))
  .map((p) => `${p.id} ${p.name ?? '(no name)'}${p.city ? `, ${p.city}` : ''}`)

// --- Places for manual selection (GeoNames) ---

// GeoNames files Åland under its own country code, AX.
const placesText = read('geonames-FI.txt') + read('geonames-AX.txt')
const rows = placesText
  .trim()
  .split('\n')
  .map((line) => line.split('\t'))
  .map((c) => ({
    id: c[0],
    name: c[1],
    latitude: Number(c[4]),
    longitude: Number(c[5]),
    kind: c[7],
    // Municipality codes are national, so they do not clash between FI and AX.
    municipality: c[8] === 'AX' ? c[11] : c[12],
    isMunicipality: c[7] === (c[8] === 'AX' ? 'ADM2' : 'ADM3'),
    population: Number(c[14]),
  }))

const municipalityNames = new Map(
  rows.filter((r) => r.isMunicipality).map((r) => [r.municipality, r.name]),
)
const SKIPPED_PLACES = new Set([
  '13527044', // "Yomala", a misspelled second Jomala
  '645766', // second Muhos, with no population
  '652737', // second Kinnula, with no population
  '653812', // second Karvia, with no population
  '637002', // Siikajoki village, 23 km from the municipal centre of the same name
])
const isSeat = (r) => /^PPL(C|A\d?)$/.test(r.kind)
const isSettlement = (r) => /^PPL(C|A\d?|X)?$/.test(r.kind)
const chosen = rows.filter(
  (r) =>
    isValid(r.latitude, r.longitude) &&
    !SKIPPED_PLACES.has(r.id) &&
    municipalityNames.has(r.municipality) &&
    (isSeat(r) || (isSettlement(r) && r.population > 0)),
)

// Finnish and Swedish names, so both "Turku" and "Åbo" work in search.
const namesText = read('geonames-FI-alternate-names.txt') + read('geonames-AX-alternate-names.txt')
const alternates = new Map()
for (const line of namesText.trim().split('\n')) {
  const [, placeId, language, name, , , colloquial, historic] = line.split('\t')
  if ((language !== 'fi' && language !== 'sv') || colloquial === '1' || historic === '1') continue
  alternates.set(placeId, (alternates.get(placeId) ?? new Set()).add(name))
}

const isCentre = (place) => Number(place.name === place.municipality)

const places = chosen
  .map((r) => ({
    id: `geonames:${r.id}`,
    name: r.name,
    municipality: municipalityNames.get(r.municipality),
    otherNames: [...(alternates.get(r.id) ?? [])].filter((n) => n !== r.name).sort(),
    population: r.population,
    latitude: round(r.latitude),
    longitude: round(r.longitude),
  }))
  // Municipal centres first. GeoNames gives some hamlets a namesake town's population.
  .sort((a, b) => isCentre(b) - isCentre(a) || b.population - a.population || byId(a, b))

const labels = new Set(places.map((p) => `${p.name}, ${p.municipality}`))
if (labels.size !== places.length) throw new Error('Two places share a name and municipality')

const placeMunicipalities = new Set(places.map((p) => p.municipality))
const missingMunicipalities = [...municipalityNames.values()].filter(
  (n) => !placeMunicipalities.has(n),
)

// --- Output ---

// The older of the two, so the app never claims to be fresher than it is.
const snapshotDate = [ptv.fetchedOn, osm.osm3s.timestamp_osm_base.slice(0, 10)].sort()[0]
const write = (name, value) => {
  // One record per line keeps refresh diffs readable.
  const { records, ...head } = value
  const body = records.map((r) => `    ${JSON.stringify(r)}`).join(',\n')
  const top = JSON.stringify(head, null, 2).replace(/\n}$/, '')
  writeFileSync(new URL(name, OUT), `${top},\n  "records": [\n${body}\n  ]\n}\n`)
}

write('pharmacies.v1.json', {
  schemaVersion: 1,
  snapshotDate,
  source: 'Suomi.fi Finnish Service Catalogue (CC0-1.0) and OpenStreetMap contributors (ODbL-1.0)',
  license: 'ODbL-1.0',
  records: pharmacies,
})
write('places.v1.json', {
  schemaVersion: 1,
  source: 'GeoNames',
  sourceUrl: 'https://www.geonames.org/',
  license: 'CC-BY-4.0',
  records: places,
})

// Towns with no pharmacy nearby in the data. Most are real distances. Some may be gaps.
const distant = places
  .map((p) => ({
    place: p.name,
    population: p.population,
    km: Math.round(Math.min(...pharmacies.map((q) => metres(p, q))) / 100) / 10,
  }))
  .filter((p) => p.population >= 1500 && p.km > 10)

const count = (test) => pharmacies.filter(test).length
const report = {
  snapshotDate,
  rawSha256: {
    'ptv-pharmacies.json': sha256(ptvText),
    'osm-pharmacies.json': sha256(osmText),
    'geonames-FI.txt + geonames-AX.txt': sha256(placesText),
    'geonames-FI-alternate-names.txt + geonames-AX-alternate-names.txt': sha256(namesText),
  },
  pharmacies: {
    shipped: pharmacies.length,
    fromServiceCatalogue: pharmacies.length - universityPharmacies.length,
    universityFromOpenStreetMap: universityPharmacies.length,
    withoutName: count((p) => !p.name),
    withoutStreet: count((p) => !p.street),
    placedFromOpenStreetMap: placedFromOsm,
    movedToOpenStreetMapPosition: movedToOsm,
    leftOutForLackOfPosition: withoutPosition,
    onlyInOpenStreetMap: onlyInOsm,
  },
  places: {
    shipped: places.length,
    municipalities: placeMunicipalities.size,
    missingMunicipalities,
  },
  placesOver1500PeopleWithNoPharmacyWithin10Km: distant,
}
writeFileSync(
  new URL('../data/audit.json', import.meta.url),
  `${JSON.stringify(report, null, 2)}\n`,
)
console.log(JSON.stringify(report, null, 2))
