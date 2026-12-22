import { useId, useState } from 'react'
import type { Place } from '../lib/data'
import { placeLabel, searchPlaces } from '../lib/places'
import { strings } from '../strings'

const MAX_MATCHES = 6

interface Props {
  places: readonly Place[]
  /** Hides the label and hint from view once there is a result. */
  isCompact: boolean
  onChoose: (place: Place) => void
}

export function PlaceSearch({ places, isCompact, onChoose }: Props) {
  const id = useId()
  const [query, setQuery] = useState('')
  // After a choice the field shows the chosen name, and the list stays closed.
  const [isOpen, setIsOpen] = useState(false)
  const [isSubmittedEmpty, setIsSubmittedEmpty] = useState(false)
  const matches = isOpen ? searchPlaces(places, query) : []
  const shown = matches.slice(0, MAX_MATCHES)
  const hasQuery = isOpen && query.trim() !== ''

  function choose(place: Place) {
    setQuery(placeLabel(place))
    setIsOpen(false)
    setIsSubmittedEmpty(false)
    onChoose(place)
  }

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        const best = searchPlaces(places, query)[0]
        if (best) choose(best)
        else setIsSubmittedEmpty(query.trim() === '')
      }}
    >
      <label
        htmlFor={id}
        className={isCompact ? 'mb-1 block text-xs font-semibold' : 'block font-semibold'}
      >
        {isCompact ? strings.placeShort : strings.orPlace}
      </label>
      <p id={`${id}-hint`} className={isCompact ? 'sr-only' : 'mt-1 mb-3 text-sm text-muted'}>
        {strings.placeHint}
      </p>
      <div className="relative">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          id={id}
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setIsOpen(true)
            setIsSubmittedEmpty(false)
          }}
          aria-describedby={`${id}-hint`}
          autoComplete="off"
          spellCheck={false}
          className="min-h-12 w-full rounded-full border border-field bg-surface pr-4 pl-11 text-base"
        />
      </div>
      <p
        role="status"
        className={
          isSubmittedEmpty || (hasQuery && matches.length === 0) ? 'mt-3 text-sm' : 'sr-only'
        }
      >
        {isSubmittedEmpty && strings.placeEmpty}
        {hasQuery &&
          (matches.length > 0
            ? strings.placeMatches(shown.length, matches.length)
            : strings.noPlaces)}
      </p>
      {matches.length > 0 && (
        <ul
          role="list"
          className="mt-2 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface"
        >
          {shown.map((place) => (
            <li key={place.id}>
              <button
                type="button"
                onClick={() => choose(place)}
                className="min-h-12 w-full px-4 py-2 text-left -outline-offset-3 hover:bg-page"
              >
                {placeLabel(place)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
