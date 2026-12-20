import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMythicFlightArena } from '../src/mythic-flight-arena.js';

test('mythic flight scene contains Chinese mountain forest and a floating cloud arena', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, 1, .1, 600);
  const hero = new THREE.Group();
  const flight = createMythicFlightArena({ scene, camera, hero });
  assert.ok(scene.getObjectByName('celestial-mountains-cloud-realm'));
  assert.ok(scene.getObjectByName('layered-jade-mountain-ranges'));
  assert.ok(scene.getObjectByName('ancient-chinese-pine-forest'));
  assert.ok(scene.getObjectByName('arena'));
  assert.ok(scene.getObjectByName('cloudMount'));
  assert.equal(scene.getObjectByName('cloudMount').children.length, 14, 'cloud mount should be a layered volumetric puff cluster');
  assert.equal(scene.getObjectByName('arena').visible, true);
  flight.start();
  flight.update(.35, 2.1);
  assert.ok(hero.position.y > 1, 'hero should remain airborne during the cloud ride');
  assert.ok(scene.getObjectByName('wukong-flying-cloud-mount').visible);
  flight.land();
  assert.equal(hero.position.y, 0);
  assert.ok(scene.getObjectByName('landing-cloud-burst').visible, 'landing should trigger a cloud and shockwave burst');
  assert.equal(scene.getObjectByName('floating-cloud-arena').visible, true);
  assert.equal(scene.getObjectByName('wukong-flying-cloud-mount').visible, false);
  flight.dispose();
  assert.equal(scene.getObjectByName('celestial-mountains-cloud-realm'), undefined);
});
