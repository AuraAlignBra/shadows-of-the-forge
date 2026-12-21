import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEssencePickups } from '../src/essence-pickups.js';

test('essence drops are instanced, collectible and removed after collection', () => {
  const scene = new THREE.Scene();
  const pickups = createEssencePickups(scene, 4);
  assert.equal(pickups.drop(new THREE.Vector3(1, 0, 1), 2), 2);
  assert.equal(pickups.update(.016, new THREE.Vector3(20, 0, 20)), 0);
  assert.equal(pickups.update(.016, new THREE.Vector3(1, 0, 1)), 2);
  assert.equal(pickups.update(.016, new THREE.Vector3(1, 0, 1)), 0);
  pickups.dispose();
  assert.equal(scene.children.length, 0);
});

test('essence pickup capacity is bounded and can reuse collected slots', () => {
  const scene = new THREE.Scene();
  const pickups = createEssencePickups(scene, 2);
  const point = new THREE.Vector3(0, 0, 0);
  assert.equal(pickups.drop(point, 5), 2);
  assert.equal(pickups.drop(point, 1), 0);
  assert.equal(pickups.update(.016, point), 2);
  assert.equal(pickups.drop(point, 1), 1);
  pickups.dispose();
});
