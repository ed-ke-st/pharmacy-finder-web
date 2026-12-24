import type { LocationProblem } from './lib/location'

// All visible text lives here so Finnish and Swedish can be added in one place.
export const strings = {
  title: 'Find your nearest pharmacy',
  intro: 'Covers Finland, including Åland. Your exact location is never stored or sent.',
  useLocation: 'Use my location',
  useLocationShort: 'My location',
  locating: 'Finding your location…',
  installApp: 'Install Pharmacy Finder',
  orPlace: 'Or search for a town or district',
  placeShort: 'Town or district',
  placeEmpty: 'Type a town or district first.',
  placeHint: 'For example Kallio, Oulu or Åbo',
  placeMatches: (shown: number, total: number) => {
    if (total > shown) return `Showing ${shown} of ${total} matches`
    return total === 1 ? '1 match' : `${total} matches`
  },
  placesFailed: 'Town search is not available right now. Reload the page to try again.',
  noPlaces: 'No matching place. Try the nearest larger town.',

  loading: 'Loading the pharmacy list…',
  loadFailed: 'The pharmacy list could not be loaded. Check your connection and try again.',
  loaded: 'Pharmacy list loaded. You can search now.',
  retry: 'Try again',
  empty: 'The pharmacy list is empty, so there is nothing to show.',

  locationProblems: {
    denied:
      'Location access is off for this site. Search for a place below, or allow location in your browser settings and try again.',
    unavailable: 'Your device could not find its location. Try again, or search for a place below.',
    timeout: 'Finding your location took too long. Try again, or search for a place below.',
    unsupported: 'This browser cannot share a location here. Search for a place below.',
  } satisfies Record<LocationProblem, string>,

  announce: (name: string, distance: string) => `Nearest pharmacy: ${name}, ${distance}.`,
  results: 'Results',
  nearestToYou: 'Nearest to you',
  nearestTo: (place: string) => `Nearest to the centre of ${place}`,
  unnamed: 'Pharmacy (name not recorded)',
  noAddress: 'Street address not recorded',
  straightLine: 'Straight-line distance. The trip itself will be longer.',
  directions: 'Directions in Google Maps',
  directionsDetail: (name: string) => `to ${name}, opens in a new tab`,
  accuracy: (radius: string) => `Your location is accurate to about ${radius}.`,
  tooClose: (radius: string) =>
    `Your location is only accurate to about ${radius}, so one of the pharmacies below may be closer.`,
  farAway: 'That is a long way. A closer pharmacy may be missing from our data.',
  farAwayAbroad: 'If you are outside Finland, this app cannot find pharmacies near you.',
  officialSearch: 'Check the Apteekki.fi pharmacy search',

  hours: 'Check opening hours with the pharmacy before you go.',
  dataNote: (date: string) =>
    `Pharmacy list from ${date}. A few pharmacies may be missing or may have moved since.`,
  about: 'About the data and your privacy',
  map: 'Map of pharmacies',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  mapPrivacy:
    'Drag the map to move it, or tap a spot to centre it there. Distances are worked out in your browser. The map comes from OpenFreeMap, which can tell roughly which area you are viewing.',
  oldData: 'This copy is more than three months old, so recent changes are not included.',
  catalogueCredit: 'Pharmacies: Suomi.fi Service Catalogue',
  osmCredit: '© OpenStreetMap contributors',
  placesCredit: 'Places: adapted from GeoNames',
  placesLicense: 'CC BY 4.0',
}
