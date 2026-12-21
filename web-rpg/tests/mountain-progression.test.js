import test from 'node:test';
import assert from 'node:assert/strict';
import { MOUNTAIN_ENCOUNTERS, findMountainEncounter, createMountainProgression } from '../src/mountain-progression.js';

test('mountain acts are ordered and have distinct route markers', () => {
  assert.deepEqual(MOUNTAIN_ENCOUNTERS.map(x => x.id), ['pine_ambush', 'spirit_ravine', 'skyward_gate']);
  assert.ok(MOUNTAIN_ENCOUNTERS[0].z > MOUNTAIN_ENCOUNTERS[1].z);
  assert.ok(MOUNTAIN_ENCOUNTERS[1].z > MOUNTAIN_ENCOUNTERS[2].z);
  assert.deepEqual(MOUNTAIN_ENCOUNTERS.map(x => x.count), [3, 3, 4]);
});

test('route markers trigger only when the player reaches the next act', () => {
  assert.equal(findMountainEncounter({ x: 0, z: 5 }, 0), null);
  assert.equal(findMountainEncounter({ x: 0, z: -12 }, 0), null);
  assert.equal(findMountainEncounter({ x: 0, z: -14 }, 0).id, 'pine_ambush');
  assert.equal(findMountainEncounter({ x: 0, z: -70 }, 1).id, 'spirit_ravine');
  assert.equal(findMountainEncounter({ x: 0, z: -108 }, 2).id, 'skyward_gate');
});

test('progression cannot skip acts and completes only after all three waves', () => {
  const route = createMountainProgression();
  assert.equal(route.check({ x: 0, z: -130 }), null);
  route.unlockInitialRoute();
  assert.equal(route.check({ x: 0, z: -30 }).id, 'pine_ambush');
  assert.equal(route.check({ x: 0, z: -130 }), null, 'active wave prevents skipping');
  assert.deepEqual(route.completeEncounter(), { completed: true, journeyComplete: false, nextIndex: 1 });
  assert.equal(route.check({ x: 0, z: -30 }), null, 'the ravine cannot trigger before its marker');
  assert.equal(route.check({ x: 0, z: -70 }).id, 'spirit_ravine');
  route.completeEncounter();
  assert.equal(route.check({ x: 0, z: -108 }).id, 'skyward_gate');
  assert.deepEqual(route.completeEncounter(), { completed: true, journeyComplete: true, nextIndex: 3 });
  assert.equal(route.check({ x: 0, z: -150 }), null);
});
