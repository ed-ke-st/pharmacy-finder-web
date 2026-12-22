// Downloads the raw sources into data/raw (gitignored). Then run: npm run data:build
// These are shared public services. Run this by hand for a refresh, never in CI.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const RAW = new URL('../data/raw/', import.meta.url)
const PTV = 'https://api.palvelutietovaranto.suomi.fi/api/v11/ServiceChannel'
const PHARMACY_ASSOCIATION = 'e3823055-7c0c-4115-8059-c43313de961d'
const PTV_BATCH = 100
const OVERPASS_QUERY =
  '[out:json][timeout:50];area["ISO3166-1"="FI"][admin_level=2]->.fi;nwr["amenity"="pharmacy"](area.fi);out center tags;'

async function get(url, options) {
  const response = await fetch(url, {
    ...options,
    headers: { 'User-Agent': 'pharmacy-finder-data/1.0' },
    signal: AbortSignal.timeout(60_000),
  })
  if (!response.ok) throw new Error(`${url} returned ${response.status}`)
  return response
}

async function fetchPtv() {
  const list = await (await get(`${PTV}/organization/${PHARMACY_ASSOCIATION}?page=1`)).json()
  if (list.pageCount !== 1) throw new Error('The PTV list now has several pages')
  const ids = list.itemList.map((item) => item.id)
  const channels = []
  for (let i = 0; i < ids.length; i += PTV_BATCH) {
    const batch = ids.slice(i, i + PTV_BATCH)
    channels.push(...(await (await get(`${PTV}/list?guids=${batch.join(',')}`)).json()))
  }
  if (channels.length !== ids.length) throw new Error('PTV returned fewer records than it listed')
  return JSON.stringify({ fetchedOn: new Date().toISOString().slice(0, 10), channels })
}

async function fetchOsm() {
  const body = new URLSearchParams({ data: OVERPASS_QUERY })
  const response = await get('https://overpass-api.de/api/interpreter', { method: 'POST', body })
  return response.text()
}

async function fetchGeoNames(path) {
  const folder = mkdtempSync(join(tmpdir(), 'geonames-'))
  try {
    const zip = join(folder, 'data.zip')
    const response = await get(`https://download.geonames.org/export/dump/${path}.zip`)
    writeFileSync(zip, Buffer.from(await response.arrayBuffer()))
    const file = `${path.split('/').at(-1)}.txt`
    return execFileSync('unzip', ['-p', zip, file], { maxBuffer: 256 * 1024 * 1024 })
  } finally {
    rmSync(folder, { recursive: true })
  }
}

const files = await Promise.all([
  fetchPtv().then((data) => ['ptv-pharmacies.json', data]),
  fetchOsm().then((data) => ['osm-pharmacies.json', data]),
  fetchGeoNames('FI').then((data) => ['geonames-FI.txt', data]),
  fetchGeoNames('AX').then((data) => ['geonames-AX.txt', data]),
  fetchGeoNames('alternatenames/FI').then((data) => ['geonames-FI-alternate-names.txt', data]),
  fetchGeoNames('alternatenames/AX').then((data) => ['geonames-AX-alternate-names.txt', data]),
])

// Write only once everything has arrived, so a failure leaves the old set intact.
mkdirSync(RAW, { recursive: true })
for (const [name, data] of files) writeFileSync(new URL(name, RAW), data)
