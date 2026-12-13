// Leaflet map setup.

export const map = L.map("map", { zoomControl: false, preferCanvas: true }).setView(
  [45.52, -122.67],
  12,
);
L.control.zoom({ position: "topright" }).addTo(map);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap",
}).addTo(map);