// Time window handling and simulation clock.

import { state } from "./state.js";
import { fmt } from "./utils.js";
import {
  timeInp,
  timeLbl,
  windowStartLbl,
  windowEndLbl,
  playBtn,
  speedSel,
} from "./dom.js";
import { resetTrails, rebuildLayersForHour } from "./layers.js";
import { renderVehicles } from "./render.js";

export function applyWindow(win) {
  if (win && Number.isFinite(win.start_hour) && Number.isFinite(win.end_hour)) {
    state.startHour = win.start_hour | 0;
    state.endHour = win.end_hour | 0;
  }
  state.startSec = state.startHour * 3600;
  state.endSecExcl = state.endHour * 3600;
  state.endSec = state.endSecExcl - 1;

  timeInp.min = state.startSec;
  timeInp.max = state.endSec;
  if (+timeInp.value < state.startSec) timeInp.value = state.startSec;
  if (+timeInp.value > state.endSec) timeInp.value = state.endSec;

  timeInp.style.setProperty("--hours", state.endHour - state.startHour);
  windowStartLbl.textContent = fmt(state.startSec).slice(0, 5);
  windowEndLbl.textContent = fmt(state.endSec).slice(0, 5);
}

export function setSimTime(t) {
  const prevTime = state.simTime;
  const prevHour = Math.floor(state.simTime / 3600);
  state.simTime = Math.max(state.startSec, Math.min(state.endSec, t));
  const nextHour = Math.floor(state.simTime / 3600);

  timeInp.value = Math.floor(state.simTime);
  timeLbl.textContent = fmt(state.simTime);
  timeInp.style.setProperty(
    "--progress",
    `${((state.simTime - state.startSec) / (state.endSec - state.startSec)) * 100}%`,
  );

  if (state.simTime < prevTime) resetTrails();

  if (nextHour !== prevHour) {
    rebuildLayersForHour(nextHour);
  }
  renderVehicles();

  if (state.simTime >= state.endSec) {
    state.isPlaying = false;
    setPlayingUI(false);
    stopLoop();
  }
}

export function setPlayingUI(playing) {
  playBtn.classList.toggle("playing", playing);
  playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
}

// ---- Playback loop ----

let lastRAF = null;
let lastTick = null;

export function startLoop() {
  lastTick = performance.now();
  lastRAF = requestAnimationFrame(tick);
}

export function stopLoop() {
  if (lastRAF) cancelAnimationFrame(lastRAF);
  lastRAF = null;
  lastTick = null;
}

function tick(ts) {
  const speed = +speedSel.value;
  if (lastTick != null) {
    const dt = (ts - lastTick) / 1000;
    setSimTime(state.simTime + dt * speed);
  }
  lastTick = ts;
  lastRAF = requestAnimationFrame(tick);
}