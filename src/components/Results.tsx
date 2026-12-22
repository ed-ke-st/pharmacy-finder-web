import { useEffect, useId, useRef } from 'react'
import type { Pharmacy } from '../lib/data'
import { formatDistance } from '../lib/format'
import { isTooCloseToCall, type WithDistance } from '../lib/nearest'
import { placeLabel } from '../lib/places'
import { strings } from '../strings'
import type { Origin } from '../useFinder'

/** Past this, a gap in the data is as likely as a real gap between pharmacies. */
const FAR_AWAY_METRES = 10_000

const pharmacyName = (pharmacy: Pharmacy) => pharmacy.name ?? strings.unnamed

function addressOf({ street, postcode, city }: Pharmacy) {
  const town = [postcode, city].filter(Boolean).join(' ')
  return [street ?? strings.noAddress, town].filter(Boolean).join(', ')
}

// Only the pharmacy goes in the link. The person's own location is never sent.
const directionsUrl = ({ latitude, longitude }: Pharmacy) =>
  `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`

export const resultButtonId = (id: string) => `result-${id}`

interface Props {
  origin: Origin
  /** Nearest first, never empty. */
  results: readonly WithDistance<Pharmacy>[]
  openId: string | null
  onToggle: (id: string) => void
  /** Speaks a message to screen readers without moving focus. */
  onAnnounce: (message: string) => void
}

export function Results({ origin, results, openId, onToggle, onAnnounce }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  const nearest = results[0]!
  const isFar = nearest.distance > FAR_AWAY_METRES
  const accuracy = origin.kind === 'device' ? origin.accuracy : null
  const isUncertain = accuracy !== null && isTooCloseToCall(results, accuracy)
  const summary = [
    strings.announce(pharmacyName(nearest), formatDistance(nearest.distance)),
    isFar && strings.farAway,
    isUncertain && strings.tooClose(formatDistance(accuracy)),
  ]
    .filter(Boolean)
    .join(' ')

  // The control that was just used may be gone or off screen, so move to the answer.
  // A slow location fix must not pull someone out of the search, so announce it instead.
  useEffect(() => {
    const isSearching = document.activeElement?.closest('[role="search"]')
    if (origin.kind === 'device' && isSearching) onAnnounce(summary)
    else heading.current?.focus()
  }, [origin, summary, onAnnounce])

  return (
    <section aria-label={strings.results}>
      <h2
        // Anyone who hears the answer should hear its caveats too.
        aria-describedby="far-away too-close"
        ref={heading}
        tabIndex={-1}
        className="px-5 pt-4 font-semibold text-muted outline-none"
      >
        {origin.kind === 'device'
          ? strings.nearestToYou
          : strings.nearestTo(placeLabel(origin.place))}
        {/* Focus lands here, so a screen reader hears the answer straight away. */}
        <span className="sr-only">
          : {pharmacyName(nearest)}, {formatDistance(nearest.distance)}
        </span>
      </h2>

      {isFar && (
        <p id="far-away" className="mx-5 mt-3 rounded-lg bg-notice p-3 text-sm">
          {strings.farAway} {origin.kind === 'device' && `${strings.farAwayAbroad} `}
          <a className="font-semibold underline" href="https://www.apteekki.fi/">
            {strings.officialSearch}
          </a>
        </p>
      )}
      {isUncertain && (
        <p id="too-close" className="mx-5 mt-3 rounded-lg bg-notice p-3 text-sm">
          {strings.tooClose(formatDistance(accuracy))}
        </p>
      )}

      {/* Safari drops list semantics from unstyled lists unless the role is explicit. */}
      <ol role="list" className="mt-2 divide-y divide-line">
        {results.map((pharmacy) => (
          <ResultItem
            key={pharmacy.id}
            pharmacy={pharmacy}
            isOpen={pharmacy.id === openId}
            onToggle={() => onToggle(pharmacy.id)}
          />
        ))}
      </ol>

      <p className="border-t border-line px-5 pt-3 text-sm text-muted">
        {strings.straightLine}
        {accuracy !== null && !isUncertain && ` ${strings.accuracy(formatDistance(accuracy))}`}
      </p>
    </section>
  )
}

interface ItemProps {
  pharmacy: WithDistance<Pharmacy>
  isOpen: boolean
  onToggle: () => void
}

function ResultItem({ pharmacy, isOpen, onToggle }: ItemProps) {
  const detailsId = useId()
  return (
    <li>
      <h3>
        <button
          type="button"
          id={resultButtonId(pharmacy.id)}
          aria-expanded={isOpen}
          aria-controls={detailsId}
          onClick={onToggle}
          className={`flex min-h-12 w-full items-baseline justify-between gap-4 px-5 py-3 text-left -outline-offset-3 hover:bg-page ${
            isOpen ? 'pb-1' : ''
          }`}
        >
          <span className={isOpen ? 'text-xl font-bold' : 'font-semibold'}>
            {pharmacyName(pharmacy)}
          </span>{' '}
          <span
            className={`shrink-0 tabular-nums ${
              isOpen ? 'text-3xl font-bold tracking-tight text-brand' : ''
            }`}
          >
            {formatDistance(pharmacy.distance)}
          </span>
        </button>
      </h3>
      {/* The rows animate from 0 to full height. Hidden content also leaves the tab order. */}
      <div
        id={detailsId}
        className={`grid motion-safe:transition-[grid-template-rows,visibility] motion-safe:duration-300 ${
          isOpen ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'
        }`}
      >
        <div className="overflow-hidden">
          <div className="px-5 pb-4">
            <p>{addressOf(pharmacy)}</p>
            <p className="mt-1 text-sm text-muted">{strings.hours}</p>
            <a
              href={directionsUrl(pharmacy)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex min-h-11 items-center rounded-full border border-transparent bg-brand px-5 font-semibold text-on-brand -outline-offset-5 focus-visible:outline-on-brand"
            >
              {strings.directions}{' '}
              <span className="sr-only">{strings.directionsDetail(pharmacyName(pharmacy))}</span>
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="ml-2 size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="M7 17 17 7M9 7h8v8" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </li>
  )
}
