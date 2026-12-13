"""CSV loaders for the GTFS feeds."""

import csv
import math
import os
from collections import defaultdict

from .config import (
    ROUTES_CSV,
    TRIPS_CSV,
    STOPS_CSV,
    SHAPES_CSV,
    STOP_TIMES_CSV,
    ROUTE_FILTER,
    SHAPE_TOLERANCE_M,
)
from .encoding import hms_to_sec, norm_hex
from .geometry import simplify


def load_routes():
    """Load routes keyed by route_id: {rid: {short_name, color}}."""
    print("Loading routes...")
    routes = {}
    with open(ROUTES_CSV, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            rid = r["route_id"]
            if ROUTE_FILTER is not None and rid != ROUTE_FILTER:
                continue
            routes[rid] = {
                "short_name": r.get("route_short_name", "") or "",
                "color": norm_hex(r.get("route_color", "")),
            }
    return routes


def load_trips(routes):
    """Load trips keyed by trip_id, filtered to known routes."""
    print("Loading trips...")
    trip_to = {}
    with open(TRIPS_CSV, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            rid = r["route_id"]
            if ROUTE_FILTER is not None and rid != ROUTE_FILTER:
                continue
            if rid not in routes:
                continue
            trip_to[r["trip_id"]] = {
                "route_id": rid,
                "headsign": r.get("trip_headsign", "") or "",
                "shape_id": r.get("shape_id", "") or "",
            }
    return trip_to


def load_stops():
    """Load stops keyed by stop_id: {sid: (lat, lon)}."""
    print("Loading stops...")
    stops = {}
    with open(STOPS_CSV, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            try:
                stops[r["stop_id"]] = (float(r["stop_lat"]), float(r["stop_lon"]))
            except Exception:
                pass
    return stops


def load_shapes(trip_to):
    """Load and preprocess shapes used by the given trips.

    Returns {sid: {lat, lon, feed_dist, m, keep}}. Shapes without a
    shape_dist_traveled column are skipped so vehicles fall back to
    straight-line interpolation between stops.
    """
    print("Loading shapes...")
    shape_pts = defaultdict(list)
    shapes = {}
    if os.path.exists(SHAPES_CSV):
        used_shape_ids = {t["shape_id"] for t in trip_to.values() if t["shape_id"]}
        with open(SHAPES_CSV, newline="", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                sid = r["shape_id"]
                if sid not in used_shape_ids:
                    continue
                try:
                    dist = float(r["shape_dist_traveled"])
                except (KeyError, ValueError):
                    dist = None
                shape_pts[sid].append(
                    (
                        int(r["shape_pt_sequence"]),
                        float(r["shape_pt_lat"]),
                        float(r["shape_pt_lon"]),
                        dist,
                    )
                )
    else:
        print(f"  {SHAPES_CSV} not found; vehicles will move in straight lines between stops")

    for sid, pts in shape_pts.items():
        pts.sort()
        if len(pts) < 2 or any(p[3] is None for p in pts):
            continue
        lat_ref = math.radians(sum(p[1] for p in pts) / len(pts))
        xy = [(p[2] * 111_320 * math.cos(lat_ref), p[1] * 110_540) for p in pts]
        m = [0.0]
        for a, b in zip(xy, xy[1:]):
            m.append(m[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
        shapes[sid] = {
            "lat": [p[1] for p in pts],
            "lon": [p[2] for p in pts],
            "feed_dist": [p[3] for p in pts],
            "m": m,
            "keep": simplify(xy, SHAPE_TOLERANCE_M),
        }
    return shapes


def load_stop_times(trip_to):
    """Load stop_times keyed by trip_id: {tid: [{seq, t_arr, t_dep, stop_id, dist}]}."""
    print("Loading stop_times...")
    per_trip = defaultdict(list)

    with open(STOP_TIMES_CSV, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            tid = r["trip_id"]
            if tid not in trip_to:
                continue
            try:
                t_arr = hms_to_sec(r["arrival_time"])
                t_dep = hms_to_sec(r["departure_time"])
                seq = int(r["stop_sequence"])
            except Exception:
                continue

            sid = r["stop_id"]
            try:
                dist = float(r["shape_dist_traveled"])
            except (KeyError, ValueError):
                dist = None

            per_trip[tid].append(
                {"seq": seq, "t_arr": t_arr, "t_dep": t_dep, "stop_id": sid, "dist": dist}
            )
    return per_trip