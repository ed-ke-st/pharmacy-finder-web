import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { DataNote } from './components/DataNote'
import { LocateButton } from './components/LocateButton'
import { MapCredit } from './components/MapCredit'
import { PlaceSearch } from './components/PlaceSearch'
import { resultButtonId, Results } from './components/Results'
import { loadData as fetchData, type AppData, type Pharmacy } from './lib/data'
import { getBrowserLocation, type GetLocation } from './lib/location'
import { findNearest } from './lib/nearest'
import { strings } from './strings'
import { useFinder, type Origin } from './useFinder'
import { useInstallPrompt } from './useInstallPrompt'

// The map library is large, so it loads after the page works. Without it, the app still does.
const PharmacyMap = lazy(() =>
  import('./components/PharmacyMap').catch(() => ({ default: (): React.ReactNode => null })),
)

const RESULT_COUNT = 4
const NO_PHARMACIES: Pharmacy[] = []

interface Props {
  loadData?: () => Promise<AppData>
  getLocation?: GetLocation
  now?: () => number
}

export function App({
  loadData = fetchData,
  getLocation = getBrowserLocation,
  now = Date.now,
}: Props) {
  const { data, search, retryLoad, locate, choosePlace } = useFinder(loadData, getLocation)
  const install = useInstallPrompt()
  const [announcement, setAnnouncement] = useState('')
  const [choice, setChoice] = useState<{ origin: Origin; id: string | null } | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const [mapGap, setMapGap] = useState<HTMLDivElement | null>(null)

  const loaded = data.status === 'ready' ? data.data : null
  const pharmacies = loaded?.pharmacies ?? NO_PHARMACIES
  const { origin } = search
  const results = useMemo(
    () => (origin ? findNearest(origin.coordinates, pharmacies, RESULT_COUNT) : []),
    [origin, pharmacies],
  )
  // A choice belongs to one search. The next search opens its own nearest result.
  const openId = choice && choice.origin === origin ? choice.id : (results[0]?.id ?? null)
  const hasResults = results.length > 0

  const select = (id: string | null) => origin && setChoice({ origin, id })

  function selectFromPin(id: string) {
    select(id)
    const listButton = document.getElementById(resultButtonId(id))
    listButton?.focus({ preventScroll: true })
    listButton?.scrollIntoView?.({ block: 'nearest' })
  }

  // One status region that is always present. Screen readers often miss one that arrives with its text.
  function statusMessage() {
    if (data.status === 'loading') return strings.loading
    if (data.status === 'failed') return ''
    return search.isLocating ? strings.locating : announcement
  }

  return (
    <>
      {/* Lies over the map. Only its panels catch the pointer, so the map can be dragged. */}
      <main
        className={`pointer-events-none relative z-10 flex min-h-dvh flex-col *:pointer-events-auto ${
          hasResults ? 'md:w-[29rem] md:p-5' : 'items-center justify-between'
        }`}
      >
        <header
          className={
            hasResults
              ? 'bg-surface px-5 pt-4 shadow-md [view-transition-name:header] md:rounded-t-2xl'
              : 'flex w-full flex-col bg-linear-to-b from-page from-65% to-transparent px-5 pb-14 text-center'
          }
        >
          <h1
            ref={title}
            tabIndex={-1}
            className={`font-bold tracking-tight text-balance outline-none [view-transition-name:title] ${
              hasResults ? 'w-fit text-lg' : 'mx-auto w-fit text-4xl sm:text-6xl'
            }`}
          >
            {strings.title}
          </h1>
          {!hasResults && (
            <>
              <p className="mx-auto mt-3 max-w-prose text-lg text-balance">{strings.intro}</p>
              <MapCredit className="order-first mt-1 -mr-4 mb-3 self-end text-left md:mb-6" />
            </>
          )}
        </header>

        {data.status === 'loading' && (
          <p aria-hidden="true" className={panel}>
            {strings.loading}
          </p>
        )}

        {data.status === 'failed' && (
          <div className={panel}>
            <p role="alert">{strings.loadFailed}</p>
            <button
              type="button"
              onClick={() => {
                retryLoad()
                setAnnouncement(strings.loaded)
                // This button is about to go away, so keep the keyboard position.
                title.current?.focus()
              }}
              className="mt-4 min-h-12 rounded-full bg-brand px-6 font-semibold text-on-brand"
            >
              {strings.retry}
            </button>
          </div>
        )}

        {loaded && pharmacies.length === 0 && (
          <p role="alert" className={panel}>
            {strings.empty}
          </p>
        )}

        {loaded && pharmacies.length > 0 && (
          // Without results, `contents` lets the button and the search sit in the page's own column.
          <div
            className={
              hasResults
                ? 'flex items-start gap-3 bg-surface px-5 pt-3 pb-4 shadow-md [view-transition-name:controls] md:shadow-none'
                : 'contents *:pointer-events-auto'
            }
          >
            <LocateButton
              isLocating={search.isLocating}
              isCompact={hasResults}
              onLocate={() => {
                setAnnouncement('')
                void locate()
              }}
            />
            <div
              className={
                hasResults
                  ? 'min-w-0 grow'
                  : 'w-full max-w-md bg-surface p-5 shadow-lg [view-transition-name:controls] max-md:rounded-t-2xl md:mb-12 md:rounded-2xl'
              }
            >
              <div role="alert">
                {search.problem && (
                  <p className="mb-4 rounded-lg bg-notice p-3">
                    {strings.locationProblems[search.problem]}
                  </p>
                )}
              </div>
              {loaded.places ? (
                <PlaceSearch
                  places={loaded.places}
                  isCompact={hasResults}
                  onChoose={(place) => {
                    setAnnouncement('')
                    choosePlace(place)
                  }}
                />
              ) : (
                <p>{strings.placesFailed}</p>
              )}
              {!hasResults && (
                <div className="mt-3">
                  <DataNote snapshotDate={loaded.snapshotDate} now={now()} />
                  {install && (
                    <button
                      type="button"
                      className="mt-2 min-h-11 rounded px-1 text-sm font-semibold text-brand underline"
                      onClick={install}
                    >
                      {strings.installApp}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {origin && loaded && hasResults && (
          <>
            {/* On a phone this gap is where the map shows. */}
            <div
              ref={setMapGap}
              className="pointer-events-none! relative min-h-[max(34dvh,12rem)] grow md:contents"
            >
              <div
                data-zoom
                className="pointer-events-auto absolute top-3 right-3 flex flex-col gap-2 md:fixed md:top-5 md:right-5"
              />
            </div>
            <MapCredit className="mr-2 mb-1 self-end md:fixed md:right-2 md:bottom-1 md:m-0" />
            <div className="bg-surface pb-4 shadow-lg [view-transition-name:results] max-md:rounded-t-2xl md:rounded-b-2xl md:border-t md:border-line">
              <Results
                origin={origin}
                results={results}
                openId={openId}
                onToggle={(id) => select(id === openId ? null : id)}
                onAnnounce={setAnnouncement}
              />
              <div className="px-5 pt-2">
                <DataNote snapshotDate={loaded.snapshotDate} now={now()} />
              </div>
            </div>
          </>
        )}

        <p role="status" className="sr-only">
          {statusMessage()}
        </p>
      </main>

      {/* After the panels, so the answer comes before the map for keyboards and screen readers. */}
      <Suspense fallback={null}>
        <PharmacyMap
          pharmacies={pharmacies}
          origin={origin?.coordinates ?? null}
          results={results}
          selectedId={openId}
          gap={mapGap}
          onSelect={selectFromPin}
        />
      </Suspense>
    </>
  )
}

const panel = 'm-5 max-w-md rounded-2xl bg-surface p-5 shadow-lg'
