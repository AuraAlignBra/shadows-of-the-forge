import test from 'node:test';
import assert from 'node:assert/strict';
import { clampToArena, clampToMountainPath } from '../src/arena-bounds.js';

test('player remains at the same position while inside the walkable arena', () => {
  const position = { x: 3, y: 0, z: -4 };
  assert.equal(clampToArena(position), false);
  assert.deepEqual(position, { x: 3, y: 0, z: -4 });
});

test('movement beyond the arena rim is clamped to the playable radius', () => {
  const position = { x: 0, y: 0, z: 12 };
  assert.equal(clampToArena(position), true);
  assert.ok(Math.abs(Math.hypot(position.x, position.z + 11) - 17.1) < 1e-9);
});

test('arena clamping preserves direction and handles the arena center', () => {
  const position = { x: 30, y: 0, z: -11 };
  assert.equal(clampToArena(position), true);
  assert.ok(position.x > 0);
  assert.ok(Math.abs(position.z + 11) < 1e-9);
  const center = { x: 0, y: 0, z: -11 };
  assert.equal(clampToArena(center), false);
});


test('mountain path clamp allows travel beyond the old circular arena', () => {
  const position = { x: 5, y: 0, z: -122 };
  assert.equal(clampToMountainPath(position), false);
  assert.deepEqual(position, { x: 5, y: 0, z: -122 });
});

test('mountain path clamp keeps the hero inside corridor and summit bounds', () => {
  const position = { x: 48, y: 0, z: -180 };
  assert.equal(clampToMountainPath(position), true);
  assert.deepEqual(position, { x: 22, y: 0, z: -140 });
});
