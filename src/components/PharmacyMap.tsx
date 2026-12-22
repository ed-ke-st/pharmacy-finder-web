import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  setWorkerUrl,
  type GeoJSONSource,
  type PaddingOptions,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Pharmacy } from '../lib/data'
import type { Coordinates } from '../lib/geo'
import { selectForView, type WithDistance } from '../lib/nearest'
import { strings } from '../strings'
import { Pin } from './Pin'

setWorkerUrl(workerUrl)

const STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
}
const DOTS = 'pharmacies'

const darkMode = window.matchMedia('(prefers-color-scheme: dark)')
const wideScreen = window.matchMedia('(min-width: 768px)')
const lngLat = ({ longitude, latitude }: Coordinates): [number, number] => [longitude, latitude]
// Close enough that the round button does not hide the country on a wide screen.
const overview = () =>
  wideScreen.matches
    ? { center: [25.6, 62.6] as [number, number], zoom: 5.3 }
    : { center: [25.8, 63.2] as [number, number], zoom: 4.6 }
const cssColour = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim()

/** Keeps pins clear of the panels that lie over the map. Pins stand 56 px above their point. */
function panelPadding(map: MapLibreMap, gap: HTMLElement | null): PaddingOptions {
  if (wideScreen.matches) return { top: 90, right: 90, bottom: 60, left: 500 }
  const mapHeight = map.getContainer().clientHeight
  const { top = 0, height = mapHeight } = gap?.getBoundingClientRect() ?? {}
  const gapTop = top + window.scrollY
  const gapBottom = mapHeight - gapTop - height
  // On a very short screen, let pins touch the edges before giving up on fitting them.
  const isShort = height < 180
  return {
    top: gapTop + (isShort ? 20 : 64),
    right: 64,
    bottom: Math.max(0, gapBottom) + (isShort ? 10 : 36),
    left: 40,
  }
}

export interface PharmacyMapProps {
  pharmacies: readonly Pharmacy[]
  origin: Coordinates | null
  results: readonly WithDistance<Pharmacy>[]
  selectedId: string | null
  /** On a phone, the gap between the panels where the map can be seen. Holds the zoom buttons. */
  gap: HTMLElement | null
  onSelect: (id: string) => void
}

export default function PharmacyMap(props: PharmacyMapProps): React.ReactNode {
  const { pharmacies, origin, results, selectedId, gap } = props
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapLibreMap | null>(null)

  useEffect(() => {
    let created: MapLibreMap
    try {
      created = new MapLibreMap({
        container: container.current!,
        style: darkMode.matches ? STYLES.dark : STYLES.light,
        ...overview(),
        maxZoom: 17,
        attributionControl: false, // <MapCredit> shows it where no panel can cover it.
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        locale: { 'Map.Title': strings.map },
      })
    } catch {
      return // No WebGL. The app works without the map.
    }
    created.touchZoomRotate.disableRotation()
    created.keyboard.disableRotation()
    // A way to move the map without dragging (WCAG 2.5.7). Pins handle their own clicks.
    created.on('click', (event) => {
      const isPin = (event.originalEvent.target as Element).closest('.maplibregl-marker')
      if (!isPin) created.easeTo({ center: event.lngLat })
    })
    const updateStyle = () => created.setStyle(darkMode.matches ? STYLES.dark : STYLES.light)
    darkMode.addEventListener('change', updateStyle)
    // The map is a third-party script object, so React has to be told when it exists.
    setMap(created)
    return () => {
      darkMode.removeEventListener('change', updateStyle)
      created.remove()
    }
  }, [])

  // A faint dot for every pharmacy in the country. Runs again after a colour scheme change.
  useEffect(() => {
    if (!map) return
    const data = {
      type: 'FeatureCollection' as const,
      features: pharmacies.map((pharmacy) => ({
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'Point' as const, coordinates: lngLat(pharmacy) },
      })),
    }
    const draw = () => {
      const existing = map.getSource<GeoJSONSource>(DOTS)
      if (existing) {
        existing.setData(data)
        return
      }
      map.addSource(DOTS, { type: 'geojson', data })
      map.addLayer({
        id: DOTS,
        type: 'circle',
        source: DOTS,
        paint: {
          'circle-color': cssColour('--brand'),
          'circle-opacity': 0.8,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 2, 10, 5],
        },
      })
    }
    if (map.isStyleLoaded()) draw()
    map.on('style.load', draw)
    return () => {
      map.off('style.load', draw)
    }
  }, [map, pharmacies])

  // Show where we measured from, the sensible neighbours and whatever is selected.
  useEffect(() => {
    if (!map || !origin) return
    const bounds = new LngLatBounds(lngLat(origin), lngLat(origin))
    for (const result of selectForView(results)) bounds.extend(lngLat(result))
    const selected = results.find((result) => result.id === selectedId)
    if (selected) bounds.extend(lngLat(selected))
    map.fitBounds(bounds, { padding: panelPadding(map, gap), maxZoom: 16, duration: 1600 })
  }, [map, origin, results, selectedId, gap])

  return (
    // On a phone the map scrolls with the page, so pins stay in the gap they were fitted to.
    <div className="absolute inset-x-0 top-0 h-lvh md:fixed md:h-auto md:inset-0">
      {/* Before there is a result the map is only a backdrop. */}
      <div ref={container} inert={!origin} className="size-full" />
      {map && origin && (
        <>
          <MapMarker map={map} at={origin} anchor="center">
            <span className="block size-5 rounded-full border-4 border-white bg-you shadow-md forced-color-adjust-none" />
          </MapMarker>
          {results.map((result, index) => (
            <PharmacyMarker
              key={result.id}
              isNearest={index === 0}
              map={map}
              pharmacy={result}
              isSelected={result.id === selectedId}
              onSelect={props.onSelect}
            />
          ))}
          {gap &&
            createPortal(
              <>
                <ZoomButton
                  label={strings.zoomIn}
                  symbol="M5 12h14M12 5v14"
                  onPress={() => map.zoomIn()}
                />
                <ZoomButton
                  label={strings.zoomOut}
                  symbol="M5 12h14"
                  onPress={() => map.zoomOut()}
                />
              </>,
              gap.querySelector('[data-zoom]')!,
            )}
        </>
      )}
    </div>
  )
}

interface ZoomButtonProps {
  label: string
  symbol: string
  onPress: () => void
}

function ZoomButton({ label, symbol, onPress }: ZoomButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onPress}
      className="flex size-11 items-center justify-center rounded-full border border-field bg-surface text-ink shadow-md"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-5"
        stroke="currentColor"
        strokeWidth="2.5"
      >
        <path d={symbol} />
      </svg>
    </button>
  )
}

interface PharmacyMarkerProps {
  map: MapLibreMap
  pharmacy: Pharmacy
  isNearest: boolean
  isSelected: boolean
  onSelect: (id: string) => void
}

/** The list has the same control for keyboards and screen readers, so the pin is pointer only. */
function PharmacyMarker({ map, pharmacy, isNearest, isSelected, onSelect }: PharmacyMarkerProps) {
  return (
    <MapMarker map={map} at={pharmacy} anchor="bottom" isOnTop={isSelected}>
      {isNearest && (
        <span
          data-pulse
          className="pointer-events-none absolute bottom-0 left-1/2 size-16 -translate-x-1/2 translate-y-1/2"
        >
          <span className="block size-full rounded-full bg-brand opacity-0 motion-safe:animate-nearest" />
        </span>
      )}
      <button
        type="button"
        tabIndex={-1}
        // Focus goes to the list instead, because this button is hidden from screen readers.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onSelect(pharmacy.id)}
        className={`relative block origin-bottom drop-shadow-md motion-safe:transition-transform ${
          isSelected ? '' : 'scale-65'
        }`}
      >
        <Pin className="h-14 w-auto" />
      </button>
    </MapMarker>
  )
}

interface MapMarkerProps {
  map: MapLibreMap
  at: Coordinates
  anchor: 'center' | 'bottom'
  isOnTop?: boolean
  children: React.ReactNode
}

function MapMarker({ map, at, anchor, isOnTop = false, children }: MapMarkerProps) {
  const [element] = useState(() => document.createElement('div'))
  const marker = useRef<Marker>(null)
  const { latitude, longitude } = at

  useEffect(() => {
    const added = new Marker({ element, anchor }).setLngLat([longitude, latitude]).addTo(map)
    marker.current = added
    // MapLibre labels and focuses markers by default. These are decoration.
    element.setAttribute('aria-hidden', 'true')
    element.removeAttribute('tabindex')
    return () => {
      added.remove()
    }
  }, [map, element, anchor, latitude, longitude])

  useEffect(() => {
    marker.current?.getElement().style.setProperty('z-index', isOnTop ? '1' : 'auto')
  }, [isOnTop])

  return createPortal(children, element)
}
