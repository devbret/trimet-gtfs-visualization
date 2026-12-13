// Activity stats panel: counts, percentage, and per-route bars.

import { state } from "./state.js";
import {
  statActive,
  statTripsHour,
  statPercent,
  statRoutesLive,
  clearSpotlightBtn,
} from "./dom.js";
import { panelColor } from "./utils.js";

const STATS_INTERVAL_MS = 250;
let statsLastApplied = 0;
let statsPending = null;
let statsTimer = null;

export function updateActivity(stats) {
  statsPending = stats;
  const elapsed = performance.now() - statsLastApplied;
  if (elapsed >= STATS_INTERVAL_MS) {
    applyActivity();
  } else if (!statsTimer) {
    statsTimer = setTimeout(applyActivity, STATS_INTERVAL_MS - elapsed);
  }
}

export function applyActivity() {
  if (statsTimer) {
    clearTimeout(statsTimer);
    statsTimer = null;
  }
  statsLastApplied = performance.now();
  if (!statsPending) return;
  const { activeCount, tripsCount, byRoute } = statsPending;

  statActive.textContent = activeCount;
  statTripsHour.textContent = tripsCount;
  const pct = tripsCount > 0 ? (activeCount / tripsCount) * 100 : 0;
  statPercent.textContent = `${pct.toFixed(1)}%`;

  clearSpotlightBtn.hidden = state.spotlightRoute == null;

  statRoutesLive.innerHTML = "";
  const entries = Object.entries(byRoute);
  entries.sort((a, b) => b[1] - a[1]);

  const topN = 12;
  const top = entries.slice(0, topN);
  const maxCount = top.length ? top[0][1] : 0;

  for (const [rid, count] of top) {
    const r = state.routes[rid] || {};
    const col = panelColor(r.color || "#084C8D");
    const short = r.short_name || rid;

    const row = document.createElement("div");
    row.className = "route-row";
    row.dataset.rid = rid;
    if (state.spotlightRoute != null) {
      row.classList.add(rid === state.spotlightRoute ? "spotlit" : "dimmed");
    }
    row.title =
      rid === state.spotlightRoute
        ? "Click to clear spotlight"
        : "Click to spotlight this route";

    const name = document.createElement("div");
    name.className = "route-name";
    name.textContent = short;

    const bar = document.createElement("div");
    bar.className = "route-bar";
    const fill = document.createElement("span");
    fill.style.width = maxCount ? `${(count / maxCount) * 100}%` : "0%";
    fill.style.background = col;
    bar.appendChild(fill);

    const c = document.createElement("div");
    c.className = "route-count";
    c.textContent = count;

    row.appendChild(name);
    row.appendChild(bar);
    row.appendChild(c);
    statRoutesLive.appendChild(row);
  }

  if (entries.length === 0) {
    statRoutesLive.innerHTML =
      '<div class="subtle">No active vehicles at this moment.</div>';
  }
}