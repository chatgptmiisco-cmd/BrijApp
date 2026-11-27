# Map configuration

Single source: `apps/mobile/src/core/maps/map-config.ts` (provider id, style URLs per appearance, attribution, zoom range, user agent, `offlineDownloads: false`). Screens never hardcode a URL.

| Item | Value |
| --- | --- |
| Package | `@maplibre/maplibre-react-native` 11.5.1 |
| Style | `https://tiles.openfreemap.org/styles/liberty` (used for light and dark until a licensed dark style is chosen) |
| Attribution | "© OpenStreetMap contributors · OpenFreeMap", always visible on the map (`JourneyMap`) |
| Zoom | 2 to 19 |
| User agent | `MeraBrij/1 (com.merabrij.app)`, added to requests for `openfreemap.org` through `TransformRequestManager` (best effort, not yet confirmed on a device) |
| Default view | Braj region [77.4616, 27.4967], zoom 9, only when there is no route |

Files: `core/maps/{map-config,maplibre,route-geometry,JourneyMap}`. `route-geometry` is pure and unit tested (GeoJSON `[lon, lat]` order, coordinate validation, segments never joined, minimum bounds). A journey draws up to 3,000 points for DRAWING only; the stored route and distance are unchanged.

Used in: live recording (`YatraScreen`; follows the newest point until the person pans; recenter and fit-route buttons) and saved GPS journeys (`JourneyScreens`; fits the whole route). Manual journeys get no map and no invented route.

Licences to carry in the store listing and About screen: OpenStreetMap (ODbL), OpenFreeMap styles and tiles (https://openfreemap.org/tos/), OpenMapTiles schema, and the fonts/sprites served by the style.
