"""Pipeline stages: hour clipping, trip encoding, and output assembly."""

from .config import WINDOW_START_HOUR, WINDOW_END_HOUR, LATLON_SCALE
from .encoding import b64_stream
from .geometry import lerp, feed_dist_to_m


def clip_and_encode_trip_to_hour(trip_id, route_id, headsign, shape_id, rows, hour):
    """Clip a trip's segments to one hour window and pack them. Returns None if empty."""
    start = hour * 3600
    end = start + 3600
    raw = []

    for a, b in zip(rows, rows[1:]):
        t0, t1 = a["t_dep"], b["t_arr"]
        if t1 <= t0:
            continue
        p0, p1 = a["pos"], b["pos"]
        if p0 is None or p1 is None:
            continue

        if t1 <= start or t0 >= end:
            continue
        ta = max(t0, start)
        tb = min(t1, end)
        if tb <= ta:
            continue

        u_a = (ta - t0) / (t1 - t0)
        u_b = (tb - t0) / (t1 - t0)
        pa = [lerp(x0, x1, u_a) for x0, x1 in zip(p0, p1)]
        pb = [lerp(x0, x1, u_b) for x0, x1 in zip(p0, p1)]

        raw.append((int(ta), int(tb), pa, pb))

    if not raw:
        return None

    T_stream, P_stream = [], []
    q = 1 if shape_id else LATLON_SCALE
    for (ta, tb, pa, pb) in raw:
        T_stream.extend([ta, tb])
        P_stream.extend(int(round(x * q)) for x in pa + pb)

    trip = {
        "trip_id": trip_id,
        "route_id": route_id,
        "headsign": headsign,
    }
    if shape_id:
        trip["shape_id"] = shape_id
        trip["segments_packed"] = {
            "t": b64_stream(T_stream),
            "d": b64_stream(P_stream),
            "n": len(raw),
        }
    else:
        trip["segments_packed"] = {
            "t": b64_stream(T_stream),
            "p": b64_stream(P_stream),
            "n": len(raw),
        }
    return trip


def encode_used_shapes(shapes, used_shapes):
    """Encode only the shapes that are referenced by at least one trip."""
    print(f"Encoding {len(used_shapes)} shapes...")
    shapes_out = {}
    q = LATLON_SCALE
    for sid in sorted(used_shapes):
        s = shapes[sid]
        keep = s["keep"]
        shapes_out[sid] = {
            "lat": b64_stream(int(round(s["lat"][k] * q)) for k in keep),
            "lon": b64_stream(int(round(s["lon"][k] * q)) for k in keep),
            "d": b64_stream(int(round(s["m"][k])) for k in keep),
            "n": len(keep),
        }
    return shapes_out


def build_trips_by_hour(per_trip, trip_to, shapes, stops):
    """Split trips into hour buckets, resolving positions via shapes or stops."""
    print("Building hour-chunked trips...")
    trips_by_hour = {h: [] for h in range(WINDOW_START_HOUR, WINDOW_END_HOUR)}
    used_shapes = set()

    for tid, rows in per_trip.items():
        rows.sort(key=lambda x: x["seq"])
        info = trip_to[tid]

        shape = shapes.get(info["shape_id"])
        if shape and all(r["dist"] is not None for r in rows):
            shape_id = info["shape_id"]
            for r in rows:
                r["pos"] = (feed_dist_to_m(shape, r["dist"]),)
        else:
            shape_id = None
            for r in rows:
                r["pos"] = stops.get(r["stop_id"])

        for h in range(WINDOW_START_HOUR, WINDOW_END_HOUR):
            trip_h = clip_and_encode_trip_to_hour(
                tid, info["route_id"], info["headsign"], shape_id, rows, h
            )
            if trip_h is not None:
                trips_by_hour[h].append(trip_h)
                if shape_id:
                    used_shapes.add(shape_id)

    return trips_by_hour, used_shapes


def build_output(routes, shapes_out, trips_by_hour):
    """Assemble the final output document."""
    return {
        "meta": {
            "q": LATLON_SCALE,
            "window": {
                "start_hour": WINDOW_START_HOUR,
                "end_hour": WINDOW_END_HOUR,
            },
        },
        "routes": routes,
        "shapes": shapes_out,
        "trips_by_hour": [
            {"hour": h, "trips": trips_by_hour[h]}
            for h in range(WINDOW_START_HOUR, WINDOW_END_HOUR)
        ],
    }