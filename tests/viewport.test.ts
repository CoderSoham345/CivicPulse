import assert from 'node:assert/strict';
import { test } from 'vitest';
import { withinViewport, groupNearby } from '../src/utils/viewport';

test('bounds are inclusive, tolerate empty filter and reject outside points', () => {
  const bounds = { south: 18, west: 72, north: 20, east: 74 };
  assert.equal(withinViewport({ lat: 18, lng: 74 }, bounds), true);
  assert.equal(withinViewport({ lat: 21, lng: 73 }, bounds), false);
  assert.equal(withinViewport({ lat: 19, lng: 71 }, bounds), false);
  assert.equal(withinViewport({ lat: 19, lng: 71 }, null), true);
});
test('wrapped longitudes and full-world viewport are handled', () => {
  const b = { south: -90, north: 90, west: 170, east: 190 };
  assert.equal(withinViewport({ lat: 0, lng: -175 }, b), true);
  assert.equal(withinViewport({ lat: 0, lng: 0 }, b), false);
  assert.equal(withinViewport({ lat: 0, lng: 0 }, { ...b, east: 530 }), true);
});
test('close projected pins group without dropping any, and separate at higher zoom', () => {
  const points = [{ x: 0, y: 0 }, { x: 20, y: 20 }, { x: 100, y: 100 }];
  assert.deepEqual(groupNearby(points, p => p), [[points[0], points[1]], [points[2]]]);
  assert.deepEqual(groupNearby(points, p => ({ x: p.x * 4, y: p.y * 4 })), points.map(p => [p]));
  assert.deepEqual(groupNearby([], p => p), []);
});
