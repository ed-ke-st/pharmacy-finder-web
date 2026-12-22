import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { App } from './App'
import type { AppData, Pharmacy } from './lib/data'
import { LocationError, type LocationFix, type LocationProblem } from './lib/location'
import type { PharmacyMapProps } from './components/PharmacyMap'
import { strings } from './strings'

// jsdom has no WebGL. This stand-in shows what the map was asked to draw, and lets a pin be pressed.
vi.mock('./components/PharmacyMap', () => ({
  default: ({ results, selectedId, onSelect }: PharmacyMapProps) =>
    results.map(({ id }) => (
      <button
        key={id}
        type="button"
        data-testid={`pin-${id}`}
        data-selected={id === selectedId}
        onClick={() => onSelect(id)}
      />
    )),
}))

const pharmacy = (id: string, latitude: number, rest: Partial<Pharmacy> = {}): Pharmacy => ({
  id,
  name: `Pharmacy ${id}`,
  street: `Street ${id}`,
  postcode: '00100',
  city: 'Testby',
  latitude,
  longitude: 25,
  ...rest,
})

const place = {
  id: 'p1',
  name: 'Testby',
  municipality: 'Testby',
  otherNames: ['Testilä'],
  latitude: 60.1,
  longitude: 25,
}

const data: AppData = {
  pharmacies: [pharmacy('far', 60.2), pharmacy('near', 60.01), pharmacy('town', 60.1)],
  places: [place],
  snapshotDate: '2026-12-22',
}

const fix: LocationFix = { latitude: 60, longitude: 25, accuracy: 20 }

function setup(props: Partial<Parameters<typeof App>[0]> = {}) {
  const getLocation = vi.fn(props.getLocation ?? (async () => fix))
  render(
    <App
      loadData={async () => data}
      now={() => Date.parse('2026-12-23')}
      {...props}
      getLocation={getLocation}
    />,
  )
  return { user: userEvent.setup(), getLocation }
}

const locateButton = () => screen.findByRole('button', { name: strings.useLocation })
const result = () => screen.findByRole('region', { name: strings.results })

describe('finding by location', () => {
  it('asks for location only after the button is pressed', async () => {
    const { user, getLocation } = setup()
    const button = await locateButton()
    expect(getLocation).not.toHaveBeenCalled()
    await user.click(button)
    expect(getLocation).toHaveBeenCalledOnce()
  })

  it('shows the nearest pharmacy and moves focus to it', async () => {
    const { user } = setup()
    await user.click(await locateButton())
    const region = await result()
    expect(within(region).getByRole('button', { name: 'Pharmacy near 1.1 km' })).toBeVisible()
    expect(within(region).getByText(strings.accuracy('20 m'), { exact: false })).toBeVisible()
    expect(within(region).getAllByRole('listitem')).toHaveLength(3)
    expect(within(region).getByRole('heading', { level: 2 })).toHaveFocus()
  })

  it('warns when the location is too rough to be sure', async () => {
    const { user } = setup({ getLocation: async () => ({ ...fix, accuracy: 8000 }) })
    await user.click(await locateButton())
    expect(await screen.findByText(strings.tooClose('8.0 km'))).toBeVisible()
    expect(screen.getByRole('heading', { level: 2 })).toHaveAccessibleDescription(
      strings.tooClose('8.0 km'),
    )
  })

  it('warns when the nearest pharmacy is far away', async () => {
    const { user } = setup({ getLocation: async () => ({ ...fix, latitude: 55 }) })
    await user.click(await locateButton())
    const notice = await screen.findByText(strings.farAway, { exact: false })
    expect(notice).toHaveTextContent(strings.farAwayAbroad)
  })

  it.each<LocationProblem>(['denied', 'unavailable', 'timeout', 'unsupported'])(
    'explains "%s" and still lets the person choose a place',
    async (problem) => {
      const { user } = setup({
        getLocation: async () => {
          throw new LocationError(problem)
        },
      })
      await user.click(await locateButton())
      expect(await screen.findByText(strings.locationProblems[problem])).toBeVisible()
      await user.type(screen.getByRole('searchbox'), 'test{Enter}')
      expect(await screen.findByText(strings.nearestTo('Testby'))).toBeVisible()
      expect(screen.queryByText(strings.locationProblems[problem])).not.toBeInTheDocument()
    },
  )

  it('ignores a location that arrives after a place was chosen', async () => {
    let arrive!: (fix: LocationFix) => void
    const { user } = setup({ getLocation: () => new Promise((resolve) => (arrive = resolve)) })
    await user.click(await locateButton())
    await user.type(screen.getByRole('searchbox'), 'test')
    await user.click(screen.getByRole('button', { name: 'Testby' }))
    arrive(fix)
    await waitFor(() => expect(screen.getByText(strings.nearestTo('Testby'))).toBeVisible())
    expect(screen.queryByText(strings.nearestToYou)).not.toBeInTheDocument()
  })
})

describe('a location that arrives while the person is searching', () => {
  it.each([
    ['typing', 0],
    ['on a match', 1],
  ])('leaves focus alone when %s, and announces the result', async (_, tabs) => {
    let arrive!: (fix: LocationFix) => void
    const { user } = setup({ getLocation: () => new Promise((resolve) => (arrive = resolve)) })
    await user.click(await locateButton())
    await user.type(screen.getByRole('searchbox'), 'test')
    for (let i = 0; i < tabs; i++) await user.tab()
    const focused = document.activeElement
    arrive(fix)
    expect(await screen.findByText(strings.announce('Pharmacy near', '1.1 km'))).toHaveAttribute(
      'role',
      'status',
    )
    expect(focused).toHaveFocus()
  })

  it('drops the announcement when a place is chosen next', async () => {
    let arrive!: (fix: LocationFix) => void
    const { user } = setup({ getLocation: () => new Promise((resolve) => (arrive = resolve)) })
    await user.click(await locateButton())
    await user.type(screen.getByRole('searchbox'), 'test')
    arrive(fix)
    const spoken = strings.announce('Pharmacy near', '1.1 km')
    await screen.findByText(spoken)
    await user.type(screen.getByRole('searchbox'), '{Enter}')
    await screen.findByText(strings.nearestTo('Testby'))
    expect(screen.queryByText(spoken)).not.toBeInTheDocument()
  })
})

describe('comparing the results', () => {
  const item = (name: RegExp) => screen.getByRole('button', { name })
  const openItems = () =>
    screen.getAllByRole('button', { expanded: true }).map((button) => button.textContent)

  async function find() {
    const { user } = setup()
    await user.click(await locateButton())
    await result()
    return user
  }

  it('opens the nearest, then only the one that was chosen', async () => {
    const user = await find()
    expect(openItems()).toEqual(['Pharmacy near 1.1 km'])
    await user.click(item(/^Pharmacy town/))
    expect(openItems()).toEqual(['Pharmacy town 11 km'])
    expect(screen.getByTestId('pin-town')).toHaveAttribute('data-selected', 'true')
    expect(screen.getByTestId('pin-near')).toHaveAttribute('data-selected', 'false')
  })

  it('closes an open one when it is pressed again', async () => {
    const user = await find()
    await user.click(item(/^Pharmacy near/))
    expect(screen.queryByRole('button', { expanded: true })).not.toBeInTheDocument()
  })

  it('opens the matching details when a pin is pressed', async () => {
    const user = await find()
    await user.click(await screen.findByTestId('pin-far'))
    expect(openItems()).toEqual(['Pharmacy far 22 km'])
    expect(item(/^Pharmacy far/)).toHaveFocus()
  })

  it('goes back to the nearest after a new search', async () => {
    const user = await find()
    await user.click(item(/^Pharmacy far/))
    await user.type(screen.getByRole('searchbox'), 'test{Enter}')
    await screen.findByText(strings.nearestTo('Testby'))
    expect(openItems()).toEqual(['Pharmacy town under 10 m'])
  })

  it('keeps the results on screen when a second location request fails', async () => {
    let calls = 0
    const { user } = setup({
      getLocation: async () => {
        if (calls++) throw new LocationError('timeout')
        return fix
      },
    })
    await user.click(await locateButton())
    await result()
    await user.click(await locateButton())
    expect(await screen.findByText(strings.locationProblems.timeout)).toBeVisible()
    expect(screen.getByText(strings.nearestToYou)).toBeVisible()
  })
})

describe('finding by place', () => {
  it('matches other names, says it measures from the centre, and closes the list', async () => {
    const { user } = setup()
    await user.type(await screen.findByRole('searchbox'), 'testila')
    await user.click(screen.getByRole('button', { name: 'Testby' }))
    expect(await screen.findByText(strings.nearestTo('Testby'))).toHaveFocus()
    expect(screen.getByRole('searchbox')).toHaveValue('Testby')
    expect(screen.queryByRole('button', { name: 'Testby' })).not.toBeInTheDocument()
  })

  it('answers Enter with a hint when empty, and with the same place when unchanged', async () => {
    const { user } = setup()
    const field = await screen.findByRole('searchbox')
    await user.type(field, '{Enter}')
    expect(screen.getByText(strings.placeEmpty)).toBeVisible()
    await user.type(field, 'test{Enter}')
    await screen.findByText(strings.nearestTo('Testby'))
    await user.click(await locateButton())
    await screen.findByText(strings.nearestToYou)
    await user.type(field, '{Enter}')
    expect(await screen.findByText(strings.nearestTo('Testby'))).toBeVisible()
  })

  it('says when nothing matches', async () => {
    const { user } = setup()
    await user.type(await screen.findByRole('searchbox'), 'zzz{Enter}')
    expect(screen.getByText(strings.noPlaces)).toBeVisible()
  })
})

describe('data', () => {
  it('shows missing details as missing', async () => {
    const bare = pharmacy('x', 60, { name: null, street: null, postcode: null, city: null })
    const { user } = setup({ loadData: async () => ({ ...data, pharmacies: [bare] }) })
    await user.click(await locateButton())
    expect(
      await screen.findByRole('button', {
        name: new RegExp(`^${strings.unnamed.replace(/[()]/g, '.')}`),
      }),
    ).toBeVisible()
    expect(screen.getByText(strings.noAddress)).toBeVisible()
  })

  it('sends only the pharmacy in the directions link', async () => {
    const { user } = setup()
    await user.click(await locateButton())
    const [link] = await screen.findAllByRole('link', {
      name: 'Directions in Google Maps to Pharmacy near, opens in a new tab',
    })
    expect(link).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=60.01,25',
    )
  })

  it('offers a retry when the list fails to load', async () => {
    const loadData = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(data)
    const { user } = setup({ loadData })
    expect(await screen.findByText(strings.loadFailed)).toBeVisible()
    await user.click(screen.getByRole('button', { name: strings.retry }))
    expect(await locateButton()).toBeVisible()
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
    expect(screen.getByText(strings.loaded)).toHaveAttribute('role', 'status')
  })

  it('keeps finding by location when the place list is missing', async () => {
    const { user } = setup({ loadData: async () => ({ ...data, places: null }) })
    await user.click(await locateButton())
    expect(await result()).toBeVisible()
    expect(screen.getByText(strings.placesFailed)).toBeVisible()
  })

  it('says when the list is empty', async () => {
    setup({ loadData: async () => ({ ...data, pharmacies: [] }) })
    expect(await screen.findByText(strings.empty)).toBeVisible()
  })

  it.each([
    ['2027-03-01', false],
    ['2027-04-01', true],
  ])('on %s, shows the old-data note: %s', async (today, isShown) => {
    setup({ now: () => Date.parse(today) })
    await locateButton()
    expect(screen.queryByText(strings.oldData) !== null).toBe(isShown)
  })
})
