"""Entry point: build all_trips.json from the GTFS CSV files in this directory.

The processing logic lives in the `py` package:
- py.config:    file paths and pipeline constants
- py.encoding:  time parsing, color normalization, packed-stream encoding
- py.geometry:  interpolation, shape simplification, distance lookup
- py.loaders:   CSV loading for routes, trips, stops, shapes, stop_times
- py.pipeline:  hour clipping, trip encoding, output assembly
"""

import json

from py.config import OUTPUT_JSON
from py.loaders import load_routes, load_trips, load_stops, load_shapes, load_stop_times
from py.pipeline import (
    build_trips_by_hour,
    encode_used_shapes,
    build_output,
)


def main():
    routes = load_routes()
    trip_to = load_trips(routes)
    stops = load_stops()
    shapes = load_shapes(trip_to)
    per_trip = load_stop_times(trip_to)

    trips_by_hour, used_shapes = build_trips_by_hour(per_trip, trip_to, shapes, stops)
    shapes_out = encode_used_shapes(shapes, used_shapes)
    output = build_output(routes, shapes_out, trips_by_hour)

    print("Writing combined JSON file...")
    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, separators=(",", ":"))

    print(f"Done. Wrote {OUTPUT_JSON}")


if __name__ == "__main__":
    main()