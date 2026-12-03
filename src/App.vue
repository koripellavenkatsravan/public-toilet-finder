<script setup lang="ts">
import ToiletFinder from './components/ToiletFinder.vue'
</script>

<template>
  <a class="skip-link" href="#main">Skip to the map</a>
  <header class="site-header">
    <h1>Public Toilet Finder</h1>
    <p>Public toilets from OpenStreetMap, served by GeoServer (WFS). Click a marker for details.</p>
  </header>
  <main id="main">
    <ToiletFinder />
  </main>
</template>

<style scoped>
.site-header {
  padding: 0.75rem 1rem;
  color: #ffffff;
  background: #0b3d6e;
}
.site-header h1 { margin: 0; font-size: 1.25rem; }
.site-header p { margin: 0.125rem 0 0; font-size: 0.875rem; }

main { min-height: 0; }

.skip-link {
  position: absolute;
  left: 0.5rem;
  top: -3rem;
  z-index: 100;
  padding: 0.5rem 0.75rem;
  color: #ffffff;
  background: #1f2933;
}
.skip-link:focus { top: 0.5rem; }
</style>
