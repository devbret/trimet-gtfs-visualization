// Leaflet layer management: vehicle markers and fading trails.

import { map } from "./map.js";
import { state, HOUR_CACHE } from "./state.js";
import { fmtHourWindow } from "./utils.js";
import { statHourWindow } from "./dom.js";

export const TRAIL_CHUNKS = 5;

export function clearLayers() {
  for (const m of state.markers) map.removeLayer(m);
  for (const polys of state.trailPolys) {
    if (polys) for (const p of polys) map.removeLayer(p);
  }
  state.markers = [];
  state.trailPolys = [];
  state.trailData = [];
}

export function resetTrails() {
  for (let i = 0; i < state.trailData.length; i++) state.trailData[i] = [];
  for (const polys of state.trailPolys) {
    if (polys) for (const p of polys) p.setLatLngs([]);
  }
}

export function ensureTrailPolys(i, col) {
  if (state.trailPolys[i]) return state.trailPolys[i];
  const polys = [];
  for (let c = 0; c < TRAIL_CHUNKS; c++) {
    const alpha = (c + 1) / TRAIL_CHUNKS;
    polys.push(
      L.polyline([], { weight: 3, opacity: 0.2 * alpha, color: col }).addTo(
        map,
      ),
    );
  }
  state.trailPolys[i] = polys;
  return polys;
}

export function rebuildLayersForHour(h) {
  const prevEntry = state.currentHour != null ? HOUR_CACHE.get(state.currentHour) : null;
  const prevTrails = new Map();
  if (prevEntry) {
    prevEntry.trips.forEach((trip, i) => {
      if (state.trailData[i] && state.trailData[i].length) {
        prevTrails.set(trip.trip_id, state.trailData[i]);
      }
    });
  }

  state.currentHour = h;
  clearLayers();
  const entry = HOUR_CACHE.get(h);
  if (!entry) return;
  const trips = entry.trips;

  state.markers = trips.map((trip) => {
    const r = state.routes[trip.route_id] || {};
    const col = r.color || "#084C8D";
    const m = L.circleMarker([0, 0], {
      radius: 4,
      weight: 1,
      opacity: 0,
      fillOpacity: 0,
      color: col,
      fillColor: col,
    }).addTo(map);

    m.bindTooltip(
      () => {
        const rname = r.short_name ? `${r.short_name} - ` : "";
        return `${rname}${trip.headsign || ""}<br>Trip ${trip.trip_id}`;
      },
      { sticky: true },
    );
    return m;
  });

  state.trailData = trips.map((trip) => prevTrails.get(trip.trip_id) || []);
  state.trailPolys = trips.map(() => null);

  statHourWindow.textContent = fmtHourWindow(h);
}