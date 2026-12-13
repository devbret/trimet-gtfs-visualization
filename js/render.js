// Renders vehicle markers, trails, and updates activity stats each frame.

import { state, HOUR_CACHE } from "./state.js";
import { trailSel } from "./dom.js";
import { interp, findActiveSegment, pointAlongShape } from "./utils.js";
import { TRAIL_CHUNKS, ensureTrailPolys } from "./layers.js";
import { updateActivity } from "./stats.js";

export function renderVehicles() {
  if (state.currentHour == null) return;
  const entry = HOUR_CACHE.get(state.currentHour);
  if (!entry) return;
  const { trips } = entry;
  const trailSeconds = +trailSel.value;

  let activeCount = 0;
  const byRoute = Object.create(null);

  for (let i = 0; i < trips.length; i++) {
    const trip = trips[i];
    const seg = trip._seg;
    if (!seg) {
      state.markers[i].setStyle({ opacity: 0, fillOpacity: 0 });
      continue;
    }

    const { t0, t1 } = seg;
    const r = state.routes[trip.route_id] || {};
    const col = r.color || "#084C8D";

    let found = false,
      lat = null,
      lon = null;

    const j = findActiveSegment(t0, t1, state.simTime);
    if (j >= 0) {
      const ta = t0[j],
        tb = t1[j];
      const u = tb > ta ? (state.simTime - ta) / (tb - ta) : 0;
      if (seg.shape) {
        [lat, lon] = pointAlongShape(
          seg.shape,
          interp(seg.d0[j], seg.d1[j], u),
        );
      } else {
        const aLat = seg.lat0[j] / state.q,
          aLon = seg.lon0[j] / state.q;
        const bLat = seg.lat1[j] / state.q,
          bLon = seg.lon1[j] / state.q;
        lat = interp(aLat, bLat, u);
        lon = interp(aLon, bLon, u);
      }
      found = true;
    }

    if (found && lat != null) {
      activeCount++;
      byRoute[trip.route_id] = (byRoute[trip.route_id] || 0) + 1;

      const dim = state.spotlightRoute != null && trip.route_id !== state.spotlightRoute;

      state.markers[i].setLatLng([lat, lon]);
      state.markers[i].setStyle({
        opacity: dim ? 0.2 : 1,
        fillOpacity: dim ? 0.12 : 0.9,
        color: col,
        fillColor: col,
      });

      if (trailSeconds > 0) {
        state.trailData[i].push({ t: state.simTime, lat, lon });
        const tmin = state.simTime - trailSeconds;
        while (state.trailData[i].length && state.trailData[i][0].t < tmin)
          state.trailData[i].shift();

        const pts = state.trailData[i];
        const polys = ensureTrailPolys(i, col);
        if (pts.length > 1) {
          for (let c = 0; c < TRAIL_CHUNKS; c++) {
            polys[c].setStyle({
              opacity: 0.2 * ((c + 1) / TRAIL_CHUNKS) * (dim ? 0.15 : 1),
            });
            const a = Math.floor((c * (pts.length - 1)) / TRAIL_CHUNKS);
            const b = Math.floor(((c + 1) * (pts.length - 1)) / TRAIL_CHUNKS);
            if (b <= a) {
              polys[c].setLatLngs([]);
              continue;
            }
            polys[c].setLatLngs(pts.slice(a, b + 1).map((p) => [p.lat, p.lon]));
          }
        } else {
          for (const p of polys) p.setLatLngs([]);
        }
      } else {
        if (state.trailPolys[i]) for (const p of state.trailPolys[i]) p.setLatLngs([]);
        state.trailData[i] = [];
      }
    } else {
      state.markers[i].setStyle({ opacity: 0, fillOpacity: 0 });
    }
  }

  updateActivity({
    activeCount,
    tripsCount: trips.length,
    byRoute,
  });
}