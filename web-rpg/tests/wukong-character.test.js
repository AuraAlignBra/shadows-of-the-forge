import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWukongCharacter } from '../src/wukong-character.js';
import { normalizeCharacterModel } from '../src/wukong-entry.js';
import { createCharacterAnimController, ANIM_STATES } from '../src/anim-controller.js';

test('Wukong fallback builds a detailed articulated hero with the supplied design language', () => {
  const model = createWukongCharacter();
  assert.equal(model.name, 'sun-wukong-hero-rig');
  assert.equal(model.userData.character, 'sun-wukong');
  assert.equal(model.userData.arms.length, 2);
  assert.equal(model.userData.legs.length, 2);
  assert.ok(model.getObjectByName('golden-circlet'));
  assert.ok(model.getObjectByName('crimson-sash'));
  assert.ok(model.getObjectByName('curved-monkey-tail'));
  assert.ok(model.getObjectByName('dragon-buckle'));
  assert.ok(model.getObjectByName('overlapping-chest-scale'));
  assert.ok(model.getObjectByName('chest-sun-emblem'));
  assert.ok(model.getObjectByName('circlet-jade-seal'));
  assert.ok(model.getObjectByName('wind-swept-crimson-sash'));
  assert.ok(model.getObjectByName('monkey-toe'));
  assert.ok(model.getObjectByName('shoulder-fur-plume'));
  assert.ok(model.userData.tail.isGroup, 'tail must have a movable root pivot');
  assert.ok(model.getObjectByName('tail-fur-fringe'));
  assert.ok(model.userData.sash.isGroup, 'sash must animate from its cloth root');
  let meshes = 0;
  model.traverse((object) => { if (object.isMesh) meshes += 1; });
  assert.ok(meshes >= 65, `expected detailed model, found ${meshes} meshes`);
});

test('normalized Wukong fallback retains its procedural combat animation hook', () => {
  const normalized = normalizeCharacterModel(createWukongCharacter(), 2, 0);
  normalized.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(normalized);
  assert.equal(normalized.userData.arms.length, 2, 'normalized rig must expose its articulated hands');
  assert.ok(normalized.userData.head);
  assert.ok(normalized.userData.tail);
  assert.ok(Math.abs(bounds.getSize(new THREE.Vector3()).y - 2) < .001);
  const controller = createCharacterAnimController(normalized, []);
  controller.play(ANIM_STATES.RUN);
  controller.update(.04);
  assert.equal(controller.current, ANIM_STATES.RUN);
  controller.play(ANIM_STATES.ATTACK);
  controller.update(.04);
  assert.equal(controller.current, ANIM_STATES.ATTACK);
  controller.dispose();
});
