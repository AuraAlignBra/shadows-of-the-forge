import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ANIM_STATES, createCharacterAnimController } from '../src/anim-controller.js';

test('static imported character receives a procedural idle pose', () => {
  const model = new THREE.Group();
  const controller = createCharacterAnimController(model, []);
  assert.equal(controller.hasClips, false);
  assert.equal(controller.procedural, true);
  controller.update(0.04);
  assert.notEqual(model.position.y, 0);
  controller.dispose();
  assert.equal(model.position.y, 0);
  assert.equal(model.rotation.x, 0);
  assert.equal(model.rotation.z, 0);
});

test('procedural combat states animate and one-shots return to idle', () => {
  const model = new THREE.Group();
  const controller = createCharacterAnimController(model, []);

  assert.equal(controller.play(ANIM_STATES.ATTACK), true);
  controller.update(0.12);
  assert.equal(controller.current, ANIM_STATES.ATTACK);
  assert.ok(Math.abs(model.rotation.x) + Math.abs(model.rotation.z) > 0.01);

  assert.equal(controller.play(ANIM_STATES.DODGE), true);
  controller.update(0.12);
  assert.equal(controller.current, ANIM_STATES.DODGE);
  assert.ok(Math.abs(model.rotation.z) > 0.01);

  controller.play(ANIM_STATES.SLAM);
  controller.update(0.2);
  assert.equal(controller.current, ANIM_STATES.SLAM);

  controller.update(0.04);
  controller.update(0.04);
  controller.update(0.04);
  controller.update(0.04);
  controller.update(0.04);
  controller.update(0.04);
  controller.update(0.04);
  controller.update(0.04);
  controller.update(0.04);
  controller.update(0.04);
  controller.update(0.04);
  controller.update(0.04);
  assert.equal(controller.current, ANIM_STATES.IDLE);
  controller.dispose();
});

test('run state keeps imported character on its original ground plane', () => {
  const model = new THREE.Group();
  model.position.set(2, 0, -3);
  const controller = createCharacterAnimController(model, []);
  controller.play(ANIM_STATES.RUN);
  controller.update(0.04);
  assert.equal(model.position.x, 2);
  assert.equal(model.position.z, -3);
  assert.ok(model.position.y >= 0);
  controller.dispose();
  assert.deepEqual(model.position.toArray(), [2, 0, -3]);
});
