// Application entry point: wires up UI events and loads data.

import { state } from "./state.js";
import {
  playBtn,
  timeInp,
  trailSel,
  speedSel,
  statRoutesLive,
  clearSpotlightBtn,
} from "./dom.js";
import { applyWindow, setSimTime, setPlayingUI, startLoop, stopLoop } from "./time.js";
import { renderVehicles } from "./render.js";
import { applyActivity } from "./stats.js";
import { loadTrips } from "./data.js";

applyWindow(null);
state.simTime = +timeInp.value;

// ---- Playback controls ----

timeInp.addEventListener("input", () => setSimTime(+timeInp.value));
playBtn.addEventListener("click", () => {
  if (!state.isPlaying && state.simTime >= state.endSec) {
    setSimTime(state.startSec);
  }
  state.isPlaying = !state.isPlaying;
  setPlayingUI(state.isPlaying);
  if (state.isPlaying) startLoop();
  else stopLoop();
});

// ---- Rendering controls ----

trailSel.addEventListener("change", renderVehicles);
speedSel.addEventListener("change", renderVehicles);

// ---- Route spotlight ----

statRoutesLive.addEventListener("click", (e) => {
  const row = e.target.closest(".route-row");
  if (!row) return;
  state.spotlightRoute =
    state.spotlightRoute === row.dataset.rid ? null : row.dataset.rid;
  renderVehicles();
  applyActivity();
});

clearSpotlightBtn.addEventListener("click", () => {
  state.spotlightRoute = null;
  renderVehicles();
  applyActivity();
});

// ---- Initial data load ----

loadTrips();