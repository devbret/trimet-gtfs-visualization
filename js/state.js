// Shared mutable application state.
// Mutable properties live on one object so every module sees updates.

export const state = {
  // Simulation window (seconds since midnight)
  startHour: 9,
  endHour: 18,
  startSec: 9 * 3600,
  endSecExcl: 18 * 3600,
  endSec: 18 * 3600 - 1,

  // Playback
  simTime: 0,
  isPlaying: false,

  // Data
  routes: {},
  shapes: {},
  q: 50000,

  // UI
  spotlightRoute: null,
  currentHour: null,

  // Layers managed by layers.js
  markers: [],
  trailData: [],
  trailPolys: [],
};

// Cache of decoded trips keyed by hour.
export const HOUR_CACHE = new Map();