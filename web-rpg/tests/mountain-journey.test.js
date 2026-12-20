import test from 'node:test';
import assert from 'node:assert/strict';
import { MOUNTAIN_ENCOUNTERS, findMountainEncounter } from '../src/mountain-journey.js';

test('mountain journey has ordered ambush, spirit ravine and skyward gate acts', () => {
  assert.deepEqual(MOUNTAIN_ENCOUNTERS.map(x => x.id), ['pine_ambush','spirit_ravine','skyward_gate']);
  assert.ok(MOUNTAIN_ENCOUNTERS[0].z > MOUNTAIN_ENCOUNTERS[1].z);
  assert.ok(MOUNTAIN_ENCOUNTERS[1].z > MOUNTAIN_ENCOUNTERS[2].z);
  assert.ok(MOUNTAIN_ENCOUNTERS.every(x => x.count >= 3 && x.radius >= 10));
});

test('encounter triggers when the hero reaches or passes its route marker', () => {
  assert.equal(findMountainEncounter({x:0,z:5},0), null);
  assert.equal(findMountainEncounter({x:0,z:-12},0), null);
  assert.equal(findMountainEncounter({x:0,z:-14},0).id, 'pine_ambush');
  assert.equal(findMountainEncounter({x:0,z:-70},1).id, 'spirit_ravine');
  assert.equal(findMountainEncounter({x:0,z:-108},2).id, 'skyward_gate');
});

test('encounter lookup cannot skip ahead or return after the final act', () => {
  assert.equal(findMountainEncounter({x:0,z:-130},3), null);
  assert.equal(findMountainEncounter({x:0,z:-30},1), null);
});
