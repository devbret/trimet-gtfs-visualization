// Fetches all_trips.json and decodes trip segment data into HOUR_CACHE.

import { state, HOUR_CACHE } from "./state.js";
import { unpackStream, decodeShapes, currentHour } from "./utils.js";
import { statRoutesLive } from "./dom.js";
import { applyWindow, setSimTime } from "./time.js";
import { rebuildLayersForHour } from "./layers.js";
import { renderVehicles } from "./render.js";

export function loadTrips() {
  return fetch("all_trips.json")
    .then((r) => {
      if (!r.ok) {
        throw new Error(`Failed to load all_trips.json (HTTP ${r.status})`);
      }
      return r.json();
    })
    .then((bundle) => {
      state.routes = bundle.routes || {};
      state.q = bundle.meta && bundle.meta.q ? bundle.meta.q : state.q;
      state.shapes = decodeShapes(bundle.shapes);
      applyWindow(bundle.meta && bundle.meta.window);

      const tb = Array.isArray(bundle.trips_by_hour) ? bundle.trips_by_hour : [];

      for (const entry of tb) {
        const h = entry.hour | 0;
        const trips = entry.trips || [];

        for (const trip of trips) {
          const sp = trip.segments_packed;
          if (!sp) continue;

          const T = unpackStream(sp.t);
          const n = sp.n | 0;

          if (sp.d) {
            const shape = state.shapes[trip.shape_id];
            if (!shape) continue;
            const D = unpackStream(sp.d);
            const t0 = new Int32Array(n);
            const t1 = new Int32Array(n);
            const d0 = new Int32Array(n);
            const d1 = new Int32Array(n);
            for (let j = 0; j < n; j++) {
              t0[j] = T[2 * j];
              t1[j] = T[2 * j + 1];
              d0[j] = D[2 * j];
              d1[j] = D[2 * j + 1];
            }
            trip._seg = { t0, t1, d0, d1, shape };
            continue;
          }

          const P = unpackStream(sp.p);
          const t0 = new Int32Array(n);
          const t1 = new Int32Array(n);
          const lat0 = new Int32Array(n);
          const lon0 = new Int32Array(n);
          const lat1 = new Int32Array(n);
          const lon1 = new Int32Array(n);

          for (let j = 0; j < n; j++) {
            t0[j] = T[2 * j];
            t1[j] = T[2 * j + 1];
            lat0[j] = P[4 * j];
            lon0[j] = P[4 * j + 1];
            lat1[j] = P[4 * j + 2];
            lon1[j] = P[4 * j + 3];
          }
          trip._seg = { t0, t1, lat0, lon0, lat1, lon1 };
        }

        HOUR_CACHE.set(h, { trips });
      }

      setSimTime(state.startSec);
      const h0 = currentHour(state.simTime);
      rebuildLayersForHour(h0);
      renderVehicles();
    })
    .catch((err) => {
      console.error(err);
      statRoutesLive.innerHTML =
        '<div class="subtle">Could not load all_trips.json. Run app.py to generate it, then reload.</div>';
    });
}