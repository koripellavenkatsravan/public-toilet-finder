/**
 * Central configuration for the data source.
 *
 * The app asks GeoServer for the toilets through an OGC WFS GetFeature request.
 * In development, Vite proxies `/geoserver` to http://localhost:8080 (see
 * vite.config.ts), so the browser never hits a CORS problem.
 *
 * Override with a `.env.local` file if your GeoServer setup differs:
 *   VITE_WFS_URL=http://localhost:8080/geoserver/wfs
 *   VITE_WFS_LAYER=osm:public_toilets
 */
export const WFS_URL: string = import.meta.env.VITE_WFS_URL ?? '/geoserver/wfs'

/** `workspace:layer` of the toilets layer published in GeoServer. */
export const WFS_LAYER: string = import.meta.env.VITE_WFS_LAYER ?? 'osm:public_toilets'

/** Small bundled sample, used only when the WFS service cannot be reached. */
export const FALLBACK_URL: string = `${import.meta.env.BASE_URL}data/toilets.geojson`

/** Initial map centre as [lon, lat] (Kiel). */
export const DEFAULT_CENTER: [number, number] = [10.1228, 54.3233]
export const DEFAULT_ZOOM = 13

/** Builds the WFS 2.0.0 GetFeature URL that returns the toilets as GeoJSON. */
export function buildWfsUrl(): string {
  const params = new URLSearchParams({
    service: 'WFS',
    version: '2.0.0',
    request: 'GetFeature',
    typeNames: WFS_LAYER,
    outputFormat: 'application/json',
    srsName: 'EPSG:4326',
  })
  return `${WFS_URL}?${params.toString()}`
}
