"""Configuration constants for the GTFS processing pipeline."""

# Input CSV files
STOPS_CSV = "stops.txt"
TRIPS_CSV = "trips.txt"
ROUTES_CSV = "routes.txt"
SHAPES_CSV = "shapes.txt"
STOP_TIMES_CSV = "stop_times.txt"

# Output
OUTPUT_JSON = "all_trips.json"

# Pipeline options
ROUTE_FILTER = None
LATLON_SCALE = 50_000
SHAPE_TOLERANCE_M = 2.0

# Simulation time window (hours since midnight)
WINDOW_START_HOUR = 9
WINDOW_END_HOUR = 18