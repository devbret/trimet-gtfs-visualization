"""Geometry helpers: interpolation, polyline simplification, distance lookup."""

from bisect import bisect_right


def lerp(a: float, b: float, u: float) -> float:
    return a + (b - a) * u


def simplify(xy, tol):
    """Douglas-Peucker style simplification; returns kept indices."""
    keep = [False] * len(xy)
    keep[0] = keep[-1] = True
    stack = [(0, len(xy) - 1)]
    while stack:
        i, j = stack.pop()
        x0, y0 = xy[i]
        dx, dy = xy[j][0] - x0, xy[j][1] - y0
        L2 = dx * dx + dy * dy
        best, best_k = tol * tol, -1
        for k in range(i + 1, j):
            px, py = xy[k][0] - x0, xy[k][1] - y0
            u = max(0.0, min(1.0, (px * dx + py * dy) / L2)) if L2 > 0 else 0.0
            ex, ey = px - u * dx, py - u * dy
            d2 = ex * ex + ey * ey
            if d2 > best:
                best, best_k = d2, k
        if best_k >= 0:
            keep[best_k] = True
            stack.extend([(i, best_k), (best_k, j)])
    return [k for k, kept in enumerate(keep) if kept]


def feed_dist_to_m(shape, dist):
    """Map a shape_dist_traveled value to meters along the shape."""
    fd, m = shape["feed_dist"], shape["m"]
    i = bisect_right(fd, dist) - 1
    if i < 0:
        return m[0]
    if i >= len(fd) - 1:
        return m[-1]
    span = fd[i + 1] - fd[i]
    return lerp(m[i], m[i + 1], (dist - fd[i]) / span if span > 0 else 0.0)