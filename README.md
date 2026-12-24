# Nearest pharmacy in Finland (web)

[![CI](https://github.com/ed-ke-st/pharmacy-finder-web/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ed-ke-st/pharmacy-finder-web/actions/workflows/ci.yml)
A small web app that finds the pharmacy closest to you in Finland, including Åland. Use your current location, or search for a town or district.

| Mobile start screen | Mobile results |
| --- | --- |
| ![Phone showing the map of Finland, the location button and town search](docs/screenshots/phone-start.png) | ![Phone showing nearby pharmacy pins and an expanded pharmacy result](docs/screenshots/phone-result.png) |

## Run it

You need Node 22.22.2 or later in version 22, 24.15 or later in version 24, or 26 and up.

```sh
npm ci
npm run dev
```

Open the address it prints. Browsers share location only on `localhost` or HTTPS.

### Try it on your phone

Connect your phone and computer to the same Wi-Fi, then run these commands on your computer.

```sh
npm run build
npm run preview -- --host
```

Open the **Network** URL Vite prints in Safari or Chrome on your phone. Search for a town, tap a pin and try opening directions to check how the mobile layout feels. For **Use my location**, open an HTTPS preview of the built site. The HTTP address on your local network cannot request your location. [Browser geolocation requirements](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API).

### Home Screen installation

Open the HTTPS build and use **Install Pharmacy Finder** when your browser offers it. In Safari on iPhone, use **Share → Add to Home Screen** and turn on **Open as Web App** when offered. Open the installed app to check the icon, startup screen and location permission. [Apple's Home Screen instructions](https://support.apple.com/en-ie/guide/iphone/iphea86e5236/27/ios/27) and [MDN's installability guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

The production build includes a branded Home Screen icon, a browser-generated splash screen on Android and portrait startup images for common iPhone display sizes. After the first online visit finishes, the service worker caches the app and its bundled pharmacy and town data. Town search works offline. Map tiles and directions still need a connection.

## Check it

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript, strict |
| `npm run lint` | ESLint with accessibility and React hooks rules |
| `npm test` | Unit and behaviour tests |
| `npm run build` | Production build in `dist/` |
| `npm run test:e2e` | Browser tests, including axe checks and a 320 px layout. They use a stand-in for the map service |

The browser tests use your installed Chrome. To use Playwright's own browser instead, run `npx playwright install chromium`, then `PW_CHANNEL=chromium npm run test:e2e`.

## How it works

The pharmacy list ships with the app as a dated snapshot. The browser downloads it, asks for your location only when you press the button, and works out the distances itself. There is no backend, account or analytics. The nearest pharmacy and the next three appear as pins. Press a pin or a name to open its details, and the others fold away. "Directions in Google Maps" opens Google Maps with the pharmacy's position only. Your browser may use its own location service, such as Google's or Apple's, to work out where you are.

The map comes from [OpenFreeMap](https://openfreemap.org/), drawn with [MapLibre](https://maplibre.org/). Your exact location is never sent, but OpenFreeMap receives requests for the map tiles on screen, so it can tell roughly which area you are viewing. If the map cannot load, the rest of the app still works.

Distances are straight lines, using the haversine formula. Exact ties go to the lower id, so the result is always the same. `fixtures/behavior.v1.json` holds test cases meant to be shared with an iOS version.

The reasons behind the main choices are in [docs/decisions](docs/decisions).

## Known limits

- **The data source suits a demonstration.** A production app would need further investigation of its coverage, positions and updates. [ADR 001](docs/decisions/001-pharmacy-data.md) lists what to check.
- **A few pharmacies may be missing.** The list has 811. The Association of Finnish Pharmacies [counted 828](https://www.apteekkariliitto.fi/apteekkariliitto/apteekkitieto/) at the start of 2026. Two are left out because no source gives their position: Konginkankaan sivuapteekki and Jomala Apotek. When the nearest result is more than 10 km away, the app links to the official directory.
- [data/audit.json](data/audit.json) records how each gap was handled. It also lists places of 1,500 or more people with no pharmacy within 10 km, and records found only in OpenStreetMap, which still need a check.
- Most positions come from street addresses, so they can be some tens of metres from the door.
- OpenFreeMap is a free service with no uptime guarantee.
- The app does not show opening hours, stock or travel time.
- The text is in English only. It is all in `src/strings.ts`, ready for Finnish and Swedish.
- Edward tried the app on an Android phone and an iPad, and it worked as expected. It has not been tried on an iPhone or with a screen reader. [docs/accessibility.md](docs/accessibility.md) lists what was checked and what still needs a person.

## Refresh the data

```sh
npm run data:fetch   # downloads the raw sources, by hand only (needs unzip)
npm run data:build   # rebuilds public/data and data/audit.json
```

## How AI was used

Claude wrote most of the code, tests and documentation, working from a written plan. Edward Stewart approved the proposed stack and added Tailwind. A second Claude agent reviewed the first version and found the official pharmacy list that the app now uses.

Codex made later changes. It made the app installable, with town search that works offline after the first visit, and made exact town names come first in the search.

## How the design evolved

The first version found nearby pharmacies and displayed them in a two-column layout. Edward wrote a design prompt for a full-screen map, a location button that shrinks when results appear, and collapsible results that keep one pharmacy's details in view. He designed the app icon in Illustrator and supplied SVG and PNG versions for the map pin. Claude implemented the redesign, and Edward refined it with a few follow-up adjustments.

| First version | Redesigned |
| --- | --- |
| ![The first desktop version shows the nearest pharmacy in a two-column layout](docs/screenshots/desktop-before-redesign.png) | ![The redesigned desktop version shows the same pharmacy on a full-screen map with custom pins](docs/screenshots/desktop-result.png) |

## Licences

The code is under the [MIT licence](LICENSE). The map shown in the app is by OpenFreeMap, © OpenMapTiles, with data from OpenStreetMap. The bundled data has its own terms:

- `public/data/pharmacies.v1.json` combines the [Suomi.fi Finnish Service Catalogue](https://www.avoindata.fi/data/en_GB/dataset/palvelutietovaranto) (CC0 1.0) with data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The combined file is under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
- `public/data/places.v1.json` is adapted from [GeoNames](https://www.geonames.org/), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
