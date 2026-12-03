# 🚽 Public Toilet Finder

A Vue.js web application for locating public toilets in Kiel, Germany. The data comes from OpenStreetMap, is served as an OGC WFS by GeoServer, and is displayed on an interactive OpenLayers map with detailed popups.



## 📋 Project Overview

This application helps users find public toilets together with details such as costs, opening hours and wheelchair accessibility. It is built with Vue 3, TypeScript and OpenLayers and demonstrates the integration of OpenStreetMap data with an OGC web service (WFS).

It was created for the project topic **"Public toilet finder"**:

| # | Requirement | Solution |
|---|-------------|----------|
| 1 | Extract the locations of toilets from the OpenStreetMap data | Overpass query for `amenity=toilets` (`data/overpass-query.txt`), result saved as `data/toilets.geojson` |
| 2 | Provide this data using a WFS service using GeoServer | Layer `osm:public_toilets` published in GeoServer and requested via WFS 2.0.0 `GetFeature` |
| 3 | Display the locations of toilets on a map | OpenLayers vector layer on an OpenStreetMap base map |
| 4 | On click, offer a popup with detailed information (costs, opening hours, wheelchair accessibility etc. - if provided) | Popup with all available details; missing information is shown as "Not provided" |

## ✨ Features

* Interactive map with 93 toilet markers (zoom and pan)
* Detailed information popup on click: costs, opening hours, wheelchair accessibility, access, suitable for, baby changing table, operator
* Missing OpenStreetMap information is shown as "Not provided"
* List of all toilets next to the map; choosing one zooms to it and opens its popup
* Status message showing where the data comes from (GeoServer WFS or offline copy)
* Offline fallback: if GeoServer is not reachable, the same 93 toilets are loaded from a bundled file
* Keyboard accessible: focusable map, Esc closes the popup, skip link, visible focus outline
* Responsive layout for desktop and mobile



## 🛠️ Technology Stack

* Vue.js 3 + TypeScript
* OpenLayers
* Vite
* ESLint
* GeoServer WFS (toilet features)
* OpenStreetMap (data via Overpass API, base map tiles)

## 🔄 How It Works

![Data flow from OpenStreetMap to the popup]

1. **Extract:** an Overpass query asks OpenStreetMap for all `amenity=toilets` inside a bounding box around Kiel.
2. **Publish:** the exported GeoJSON is loaded into GeoServer and published as the layer `osm:public_toilets`.
3. **Request:** the app requests the features from the WFS service as GeoJSON.
4. **Display:** OpenLayers draws one marker per toilet; a click opens the popup.
5. **Fallback:** if GeoServer is not reachable, the app uses `public/data/toilets.geojson` (offline copy of the same data) and shows a yellow status message.

## 🚀 Getting Started

### Prerequisites

* Node.js 20.19+ (or 22.12+) and npm
* Modern web browser (Chrome, Firefox, Edge, Safari)
* Optional: GeoServer running locally to load the data from the WFS (without it, the offline copy is used)

### Installation

1. Clone the repository

```bash
git clone https://github.com/koripellavenkatsravan/public-toilet-finder.git
cd public-toilet-finder
```

2. Install dependencies

```bash
npm install
```

3. Start development server

```bash
npm run dev
```

4. Open in browser

http://localhost:5173

Without GeoServer, the status message is yellow and the 93 toilets come from the offline copy. With GeoServer set up as described below, it turns green: "93 toilets loaded from the GeoServer WFS layer".

Other commands: `npm run build` (type-check and production build), `npm run preview`, `npm run lint`.

## 🗄️ GeoServer Setup

The GeoServer instance runs on the author's computer and is not part of this repository. To recreate it:

1. Install GeoServer (https://geoserver.org) and open http://localhost:8080/geoserver
2. Make the data available as a store, for example as a GeoPackage (shapefiles shorten column names such as `opening_hours` to `opening_ho`):

```bash
ogr2ogr -f GPKG toilets.gpkg data/toilets.geojson -nln public_toilets
```

3. Create the workspace `osm`, add the store, publish the layer as `osm:public_toilets` and compute the bounding boxes from the data.
4. Open this URL in a browser; it must return a GeoJSON `FeatureCollection`:

```
http://localhost:8080/geoserver/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=osm:public_toilets&outputFormat=application/json&srsName=EPSG:4326
```

5. Reload the app; the status message turns green.

![GeoServer WFS response]

## 📁 Project Structure

* data/ --- Data extraction
   * overpass-query.txt --- Overpass query used to extract the toilets
   * toilets.geojson --- Raw OpenStreetMap export (input for GeoServer)
* docs/ --- Diagram and screenshots used in this README
* public/ --- Static assets served directly
   * data/toilets.geojson --- Offline copy of the toilets (fallback)
* src/ --- Source code directory
   * components/ --- Vue components
      * ToiletFinder.vue --- Main component: map, WFS loading, popup, toilet list
   * App.vue --- Root component
   * main.ts --- Application entry point
   * config.ts --- WFS URL, layer name and map defaults
   * toilet.ts --- Converts OpenStreetMap tags into popup rows
* index.html --- Main HTML entry point
* package.json --- Dependencies and npm scripts
* vite.config.ts --- Vite configuration (includes /geoserver dev proxy)
* tsconfig.json --- TypeScript configuration
* eslint.config.ts --- ESLint rules
* .gitignore --- Files to ignore in Git
* README.md --- This file

## 🗺️ OGC Service Configuration

### WFS (Toilet Data)

The app requests the toilets like this (see `src/config.ts`):

```ts
const params = new URLSearchParams({
  service: 'WFS',
  version: '2.0.0',
  request: 'GetFeature',
  typeNames: 'osm:public_toilets',
  outputFormat: 'application/json',
  srsName: 'EPSG:4326',
})
fetch(`/geoserver/wfs?${params}`)
```

In development, Vite forwards `/geoserver` to `http://localhost:8080`, so no CORS setup is needed. To use another layer or server, create a `.env.local` file:

```
VITE_WFS_LAYER=yourworkspace:yourlayer
VITE_WFS_URL=http://localhost:8080/geoserver/wfs
```

## 📊 About the Data

Data: OpenStreetMap, extracted on 2 December 2026. Of the 93 toilets:

| Tag in OpenStreetMap | Toilets that have it |
|----------------------|----------------------|
| `wheelchair` | 58 |
| `fee` | 44 |
| `name` | 33 |
| `opening_hours` | 15 |

OpenStreetMap is edited by volunteers, so many toilets have missing details. That is why the popup shows "Not provided" instead of guessing. About 34 of the 93 entries are toilet rooms inside university buildings (`indoor=room`); they are real OpenStreetMap data and were kept as extracted.

The first extraction searched for the place name "Kiel" and also returned one toilet in Kiel, Belgium. The query now uses a bounding box and that entry was removed.

## ♿ Accessibility

* Every toilet is also listed next to the map, so the data can be used without a mouse
* Keyboard accessible: the map can be focused (arrow keys pan, +/- zoom), Esc closes the popup
* Status messages and popup are announced with ARIA roles; the popup close button is labelled
* Skip link, landmark regions and visible focus indicators
* Wheelchair status is always written as text, never only as a colour
* ⚠️ Note: OpenLayers uses canvas-based rendering, so the markers themselves are not exposed to screen readers. The toilet list is the accessible alternative.

## ⚠️ Limitations

* Covers Kiel only (bounding box in the Overpass query)
* The data is a snapshot from 2 December 2026 and is not updated automatically
* Data quality depends on OpenStreetMap: many toilets lack opening hours or fees

## 📦 Deployment

* Build with `npm run build`
* Serve the static files in `dist/` from any static host
* For live WFS data in production, serve GeoServer from the same domain or enable CORS on GeoServer (and use HTTPS)

## 📄 License

Code: MIT License --- see LICENSE file for details.

Map tiles and toilet data: © OpenStreetMap contributors, available under the [Open Database License](https://www.openstreetmap.org/copyright).
