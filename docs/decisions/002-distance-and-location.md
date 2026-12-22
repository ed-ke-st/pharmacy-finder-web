# ADR 002: Straight-line distance, worked out in the browser

Status: accepted, 2026-12-22

**Context.** "Nearest" could mean straight-line or travel distance. Travel distance needs a routing service, which would receive the user's location.

**Decision.** Use the haversine formula with a mean Earth radius of 6,371,008.8 m, and label the result as a straight line. Compare unrounded distances, and break exact ties by id. The iOS app must use the same formula and pass the same fixtures, because platform distance functions differ slightly.

Location is requested once, on a button press, with a 15 second limit and a fix no older than one minute. If the user picks a place while a request is running, the late answer is ignored.

Each distance can be off by the accuracy radius. When the gap between the first two results is under twice that radius, the app says another pharmacy may be closer.

**Consequences.** Rivers, lakes and islands can make the straight-line winner a longer trip. The next three pharmacies are listed so that people can judge.
