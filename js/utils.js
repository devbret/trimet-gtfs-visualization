import { state } from "./state.js";

// ---- Time formatting ----

export function fmt(sec) {
  sec = Math.max(0, Math.min(86399, Math.floor(sec)));
  const h = String(Math.floor(sec / 3600)).padStart(2, "0");
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export function currentHour(t) {
  return Math.floor(t / 3600);
}

export function fmtHourWindow(h) {
  const start = h * 3600;
  const end = start + 3599;
  return `${fmt(start).slice(0, 5)}-${fmt(end).slice(0, 5)}`;
}

// ---- Math helpers ----

export function interp(a, b, t) {
  return a + (b - a) * t;
}

export function findActiveSegment(t0, t1, time) {
  let lo = 0,
    hi = t0.length - 1,
    ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (t0[mid] <= time) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans >= 0 && time <= t1[ans] ? ans : -1;
}

// ---- Color helpers ----

export function panelColor(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (lum < 110) {
    const k = ((110 - lum) / 110) * 0.6;
    r = Math.round(r + (255 - r) * k);
    g = Math.round(g + (255 - g) * k);
    b = Math.round(b + (255 - b) * k);
  }
  return `rgb(${r}, ${g}, ${b})`;
}

// ---- Packed-stream decoding (varint + zigzag) ----

export function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function varintDecode(bytes, idxRef) {
  let x = 0,
    s = 0;
  while (idxRef.i < bytes.length) {
    const b = bytes[idxRef.i++];
    x |= (b & 0x7f) << s;
    if ((b & 0x80) === 0) break;
    s += 7;
  }
  return x >>> 0;
}

export function zigzagDecode(u) {
  return (u >>> 1) ^ -(u & 1);
}

export function unpackStream(b64) {
  const bytes = b64ToBytes(b64);
  const out = [];
  const idx = { i: 0 };
  let prev = 0;
  while (idx.i < bytes.length) {
    const u = varintDecode(bytes, idx);
    const dz = zigzagDecode(u);
    const v = prev + dz;
    out.push(v);
    prev = v;
  }
  return out;
}

// ---- Shape decoding ----

export function decodeShapes(raw) {
  const out = {};
  for (const [id, s] of Object.entries(raw || {})) {
    out[id] = {
      lat: Int32Array.from(unpackStream(s.lat)),
      lon: Int32Array.from(unpackStream(s.lon)),
      d: Int32Array.from(unpackStream(s.d)),
    };
  }
  return out;
}

export function pointAlongShape(shape, dist) {
  const { lat, lon, d } = shape;
  let lo = 0,
    hi = d.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (d[mid] <= dist) lo = mid;
    else hi = mid - 1;
  }
  const span = d[lo + 1] - d[lo];
  const u = span > 0 ? Math.max(0, Math.min(1, (dist - d[lo]) / span)) : 0;
  return [
    interp(lat[lo], lat[lo + 1], u) / state.q,
    interp(lon[lo], lon[lo + 1], u) / state.q,
  ];
}