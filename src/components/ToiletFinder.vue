<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import 'ol/ol.css'
import OlMap from 'ol/Map'
import View from 'ol/View'
import Overlay from 'ol/Overlay'
import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import GeoJSON from 'ol/format/GeoJSON'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import OSM from 'ol/source/OSM'
import VectorSource from 'ol/source/Vector'
import { getCenter } from 'ol/extent'
import { fromLonLat } from 'ol/proj'
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style'
import type { Coordinate } from 'ol/coordinate'
import type { Geometry } from 'ol/geom'
import { DEFAULT_CENTER, DEFAULT_ZOOM, FALLBACK_URL, WFS_LAYER, buildWfsUrl } from '../config'
import { describeToilet } from '../toilet'
import type { ToiletDetails } from '../toilet'

interface ToiletEntry {
  feature: Feature<Geometry>
  title: string
  wheelchair: string
}

type StatusKind = 'loading' | 'ok' | 'warn' | 'error'

const mapEl = ref<HTMLDivElement | null>(null)
const popupEl = ref<HTMLDivElement | null>(null)

const toilets = shallowRef<ToiletEntry[]>([])
const selected = shallowRef<Feature<Geometry> | null>(null)
const details = shallowRef<ToiletDetails | null>(null)
const status = ref<{ kind: StatusKind; text: string }>({
  kind: 'loading',
  text: 'Loading toilets from the GeoServer WFS service…',
})

let map: OlMap | null = null
let overlay: Overlay | null = null
const source = new VectorSource<Feature<Geometry>>()

// ---------------------------------------------------------------- styling
const baseStyle = new Style({
  image: new CircleStyle({
    radius: 11,
    fill: new Fill({ color: '#0b5cad' }),
    stroke: new Stroke({ color: '#ffffff', width: 2 }),
  }),
  text: new Text({
    text: 'WC',
    font: 'bold 10px sans-serif',
    fill: new Fill({ color: '#ffffff' }),
  }),
})

const selectedStyle = new Style({
  image: new CircleStyle({
    radius: 15,
    fill: new Fill({ color: '#b42318' }),
    stroke: new Stroke({ color: '#ffffff', width: 3 }),
  }),
  text: new Text({
    text: 'WC',
    font: 'bold 12px sans-serif',
    fill: new Fill({ color: '#ffffff' }),
  }),
  zIndex: 10,
})

const toiletLayer = new VectorLayer({
  source,
  style: (feature) => (feature === selected.value ? selectedStyle : baseStyle),
})

// ------------------------------------------------------------------- data
/** OSM toilets may be mapped as areas; show every toilet as one point. */
function toPoint(geometry: Geometry): Point {
  if (geometry instanceof Point) return geometry
  return new Point(getCenter(geometry.getExtent()))
}

async function fetchFeatureCollection(url: string): Promise<unknown> {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  // GeoServer reports some errors as XML with HTTP 200, which makes json() throw.
  const data = (await response.json()) as { type?: string; features?: unknown }
  if (data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
    throw new Error('response is not a GeoJSON FeatureCollection')
  }
  return data
}

function readFeatures(data: unknown): Feature<Geometry>[] {
  const features = new GeoJSON().readFeatures(data, {
    dataProjection: 'EPSG:4326',
    featureProjection: 'EPSG:3857',
  }) as Feature<Geometry>[]

  const result: Feature<Geometry>[] = []
  for (const feature of features) {
    const geometry = feature.getGeometry()
    if (!geometry) continue
    feature.setGeometry(toPoint(geometry))
    result.push(feature)
  }
  return result
}

async function loadToilets(): Promise<void> {
  let features: Feature<Geometry>[] = []
  try {
    features = readFeatures(await fetchFeatureCollection(buildWfsUrl()))
    status.value = {
      kind: 'ok',
      text: `${features.length} toilets loaded from the GeoServer WFS layer "${WFS_LAYER}".`,
    }
  } catch (wfsError) {
    const reason = wfsError instanceof Error ? wfsError.message : String(wfsError)
    try {
      features = readFeatures(await fetchFeatureCollection(FALLBACK_URL))
      status.value = {
        kind: 'warn',
        text: `GeoServer WFS not reachable (${reason}). Showing the ${features.length} OpenStreetMap toilets from the bundled offline copy instead.`,
      }
    } catch {
      status.value = {
        kind: 'error',
        text: `Could not load toilets. GeoServer WFS error: ${reason}.`,
      }
      return
    }
  }

  source.clear()
  source.addFeatures(features)
  toilets.value = features.map((feature) => {
    const info = describeToilet(feature.getProperties())
    return { feature, title: info.title, wheelchair: info.wheelchair }
  })

  if (features.length > 0 && map) {
    map.getView().fit(source.getExtent(), { padding: [60, 60, 60, 60], maxZoom: 16, duration: 300 })
  }
}

// -------------------------------------------------------------- selection
function select(feature: Feature<Geometry> | null): void {
  selected.value = feature
  details.value = feature ? describeToilet(feature.getProperties()) : null

  const geometry = feature?.getGeometry()
  const coordinate: Coordinate | undefined =
    geometry instanceof Point ? geometry.getCoordinates() : undefined
  overlay?.setPosition(coordinate)
  toiletLayer.changed()
}

function focusToilet(entry: ToiletEntry): void {
  select(entry.feature)
  const geometry = entry.feature.getGeometry()
  if (geometry instanceof Point && map) {
    const view = map.getView()
    view.animate({
      center: geometry.getCoordinates(),
      zoom: Math.max(view.getZoom() ?? 0, 16),
      duration: 300,
    })
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && selected.value) select(null)
}

// -------------------------------------------------------------- lifecycle
onMounted(() => {
  if (!mapEl.value || !popupEl.value) return

  overlay = new Overlay({
    element: popupEl.value,
    positioning: 'bottom-center',
    offset: [0, -18],
    autoPan: { animation: { duration: 200 } },
  })

  map = new OlMap({
    target: mapEl.value,
    layers: [new TileLayer({ source: new OSM() }), toiletLayer],
    overlays: [overlay],
    view: new View({ center: fromLonLat(DEFAULT_CENTER), zoom: DEFAULT_ZOOM }),
  })

  // Requirement 4: on click, open a popup with the detailed information.
  map.on('singleclick', (event) => {
    const hit = map?.forEachFeatureAtPixel(
      event.pixel,
      (feature) => feature as Feature<Geometry>,
      { layerFilter: (layer) => layer === toiletLayer, hitTolerance: 6 },
    )
    select(hit ?? null)
  })

  map.on('pointermove', (event) => {
    if (event.dragging || !map) return
    map.getTargetElement().style.cursor = map.hasFeatureAtPixel(event.pixel, {
      layerFilter: (layer) => layer === toiletLayer,
      hitTolerance: 6,
    })
      ? 'pointer'
      : ''
  })

  window.addEventListener('keydown', onKeydown)
  void loadToilets()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  map?.setTarget(undefined)
  map = null
})
</script>

<template>
  <div class="finder">
    <section class="map-section" aria-label="Map of public toilets">
      <div
        ref="mapEl"
        class="map"
        role="region"
        tabindex="0"
        aria-label="Interactive map. Use the arrow keys to pan and plus or minus to zoom. A list of all toilets is available next to the map."
      ></div>

      <!-- OpenLayers moves this element into the map as a popup overlay. -->
      <div ref="popupEl" class="popup">
        <div v-if="details" role="dialog" aria-labelledby="popup-title" class="popup-card">
          <button type="button" class="popup-close" aria-label="Close details" @click="select(null)">×</button>
          <h3 id="popup-title">{{ details.title }}</h3>
          <dl>
            <template v-for="row in details.rows" :key="row.label">
              <dt>{{ row.label }}</dt>
              <dd :class="row.provided ? 'provided' : 'missing'">{{ row.value }}</dd>
            </template>
          </dl>
        </div>
      </div>
    </section>

    <aside class="panel" aria-labelledby="list-title">
      <h2 id="list-title">Toilets ({{ toilets.length }})</h2>
      <p class="status" :class="status.kind" role="status">{{ status.text }}</p>
      <ul class="list">
        <li v-for="(entry, index) in toilets" :key="index">
          <button
            type="button"
            :aria-pressed="selected === entry.feature"
            @click="focusToilet(entry)"
          >
            <span class="list-title">{{ entry.title }}</span>
            <span class="list-sub">Wheelchair: {{ entry.wheelchair }}</span>
          </button>
        </li>
      </ul>
    </aside>
  </div>
</template>

<style scoped>
.finder {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 20rem;
  height: 100%;
  min-height: 0;
}

.map-section {
  position: relative;
  min-height: 0;
}

.map {
  position: absolute;
  inset: 0;
}

.panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 1rem;
  overflow-y: auto;
  background: #ffffff;
  border-left: 1px solid #c9d1d9;
}

.panel h2 {
  margin: 0 0 0.5rem;
  font-size: 1.1rem;
}

.status {
  margin: 0 0 1rem;
  padding: 0.5rem 0.75rem;
  border-radius: 0.375rem;
  font-size: 0.875rem;
  border: 1px solid transparent;
}
.status.loading { background: #eef2f6; color: #1f2933; border-color: #c9d1d9; }
.status.ok { background: #e6f4ea; color: #0b3d1b; border-color: #8fd19e; }
.status.warn { background: #fff4d6; color: #5c3c00; border-color: #e5b93c; }
.status.error { background: #fde7e7; color: #7a1010; border-color: #e08a8a; }

.list {
  display: grid;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.list button {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  width: 100%;
  padding: 0.625rem 0.75rem;
  text-align: left;
  font: inherit;
  color: #1f2933;
  background: #f6f8fa;
  border: 1px solid #c9d1d9;
  border-radius: 0.375rem;
  cursor: pointer;
}
.list button:hover { background: #e9eef3; }
.list button[aria-pressed='true'] { border-color: #b42318; box-shadow: inset 0 0 0 1px #b42318; }
.list-title { font-weight: 600; }
.list-sub { font-size: 0.8125rem; color: #3e4c59; }

.popup-card {
  position: relative;
  width: 21rem;
  padding: 0.75rem 1rem 1rem;
  background: #ffffff;
  color: #1f2933;
  border: 1px solid #7b8794;
  border-radius: 0.5rem;
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.3);
}
.popup-card::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -9px;
  width: 16px;
  height: 16px;
  background: #ffffff;
  border-right: 1px solid #7b8794;
  border-bottom: 1px solid #7b8794;
  transform: translateX(-50%) rotate(45deg);
}
.popup-card h3 { margin: 0 2rem 0.5rem 0; font-size: 1rem; }
.popup-card dl { display: grid; grid-template-columns: auto 1fr; gap: 0.25rem 0.75rem; margin: 0; font-size: 0.875rem; }
.popup-card dt { font-weight: 600; }
.popup-card dd { margin: 0; }
.popup-card dd.missing { color: #52606d; font-style: italic; }
.popup-close {
  position: absolute;
  top: 0.25rem;
  right: 0.375rem;
  width: 1.75rem;
  height: 1.75rem;
  font-size: 1.25rem;
  line-height: 1;
  color: #1f2933;
  background: transparent;
  border: 0;
  border-radius: 0.25rem;
  cursor: pointer;
}
.popup-close:hover { background: #e9eef3; }

@media (max-width: 48rem) {
  .finder { grid-template-columns: 1fr; grid-template-rows: minmax(0, 1fr) 14rem; }
  .panel { border-left: 0; border-top: 1px solid #c9d1d9; }
}
</style>
