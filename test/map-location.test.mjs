import test from "node:test";
import assert from "node:assert/strict";
import {
  browserLocation,
  operationsPoints,
  validMapPoint,
  locationZoom,
  locationFailure,
  defaultOperationsView,
} from "../lib/map-location.mjs";
test("Map accepts real geographic coordinates and excludes invalid/demo operation points", () => {
  assert.ok(validMapPoint({ latitude: 6.846, longitude: 7.418 }));
  assert.ok(validMapPoint({ latitude: 0, longitude: 0 }));
  for (const p of [
    null,
    { latitude: 91, longitude: 7 },
    { latitude: 6, longitude: 181 },
    { latitude: "6.8", longitude: 7 },
    { latitude: NaN, longitude: 7 },
  ])
    assert.equal(validMapPoint(p), false);
  const points = operationsPoints(
    [
      { location: { latitude: 6.846, longitude: 7.418 } },
      { location: { latitude: 6.454, longitude: 3.394, demo: true } },
      { location: null },
    ],
    [
      {
        pickup: { latitude: 6.841, longitude: 7.4 },
        route: {
          geometry: {
            coordinates: [
              [7.42, 6.85],
              ["bad", 6],
              [181, 6],
            ],
          },
        },
      },
    ],
  );
  assert.deepEqual(points, [
    [6.846, 7.418],
    [6.841, 7.4],
    [6.85, 7.42],
  ]);
  assert.ok(defaultOperationsView.zoom <= 6);
});
test("Browser fixes must be fresh and valid, with reported accuracy preserved", () => {
  const now = 100000;
  const position = {
    coords: { latitude: 6.846, longitude: 7.418, accuracy: 12 },
    timestamp: now,
  };
  assert.deepEqual(browserLocation(position, now), {
    latitude: 6.846,
    longitude: 7.418,
    accuracy: 12,
    timestamp: now,
  });
  assert.equal(browserLocation({ ...position, timestamp: now - 61000 }, now), null);
  assert.equal(browserLocation({ ...position, timestamp: now + 61000 }, now), null);
  assert.equal(
    browserLocation({ ...position, coords: { latitude: 999, longitude: 7 } }, now),
    null,
  );
  assert.equal(
    browserLocation({ ...position, coords: { ...position.coords, accuracy: -1 } }, now)
      .accuracy,
    null,
  );
});
test("Coarse locations use wider views and permission failures give actionable messages", () => {
  assert.ok(locationZoom(20000) < locationZoom(12));
  assert.ok(locationZoom(5000) < locationZoom(12));
  assert.match(locationFailure(1), /permission.*blocked/i);
  assert.match(locationFailure(3), /timed out/i);
  assert.match(locationFailure(2), /Enable device location/);
});
