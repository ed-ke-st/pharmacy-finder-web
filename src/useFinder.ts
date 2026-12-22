import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppData, Place } from './lib/data'
import type { Coordinates } from './lib/geo'
import { LocationError, type GetLocation, type LocationProblem } from './lib/location'
import { withTransition } from './lib/transition'

export type Origin =
  | { kind: 'device'; coordinates: Coordinates; accuracy: number }
  | { kind: 'place'; coordinates: Coordinates; place: Place }

export type DataState =
  { status: 'loading' } | { status: 'failed' } | { status: 'ready'; data: AppData }

interface SearchState {
  /** Where we last measured from. Stays while a new location is being found. */
  origin: Origin | null
  isLocating: boolean
  problem: LocationProblem | null
}

export function useFinder(loadData: () => Promise<AppData>, getLocation: GetLocation) {
  const [data, setData] = useState<DataState>({ status: 'loading' })
  const [search, setSearch] = useState<SearchState>({
    origin: null,
    isLocating: false,
    problem: null,
  })
  // Choosing a place while a location request is running must win over the late answer.
  const latestSearch = useRef(0)

  const load = useCallback(
    () =>
      loadData().then(
        (loaded) => setData({ status: 'ready', data: loaded }),
        () => setData({ status: 'failed' }),
      ),
    [loadData],
  )

  useEffect(() => {
    void load()
  }, [load])

  function retryLoad() {
    setData({ status: 'loading' })
    void load()
  }

  function showResult(origin: Origin, id: number) {
    withTransition(() => {
      // The transition starts a frame later, so check again that nothing newer began.
      if (id === latestSearch.current) setSearch({ origin, isLocating: false, problem: null })
    })
  }

  async function locate() {
    const id = ++latestSearch.current
    setSearch((current) => ({ ...current, isLocating: true, problem: null }))
    try {
      const { accuracy, ...coordinates } = await getLocation()
      if (id === latestSearch.current) showResult({ kind: 'device', coordinates, accuracy }, id)
    } catch (error) {
      const problem = error instanceof LocationError ? error.problem : 'unavailable'
      if (id === latestSearch.current) {
        setSearch((current) => ({ ...current, isLocating: false, problem }))
      }
    }
  }

  function choosePlace(place: Place) {
    const id = ++latestSearch.current
    const { latitude, longitude } = place
    showResult({ kind: 'place', coordinates: { latitude, longitude }, place }, id)
  }

  return { data, search, retryLoad, locate, choosePlace }
}
