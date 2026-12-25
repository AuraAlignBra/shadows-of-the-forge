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
  assert.ok(scene.getObjectByName('cloudMount').children.length >= 15, 'cloud mount should be a layered volumetric puff cluster');
  assert.equal(scene.getObjectByName('arena').visible, true);
  flight.start();
  flight.update(.35, 2.1);
  assert.ok(hero.position.y > 1, 'hero should remain airborne during the cloud ride');
  assert.ok(scene.getObjectByName('cloudMount').visible);
  flight.land();
  assert.equal(hero.position.y, 0);
  assert.ok(scene.getObjectByName('landing-cloud-burst').visible, 'landing should trigger a cloud and shockwave burst');
  assert.equal(scene.getObjectByName('arena').visible, true);
  assert.equal(scene.getObjectByName('cloudMount').visible, false);
  flight.dispose();
  assert.equal(scene.getObjectByName('celestial-mountains-cloud-realm'), undefined);
});


test('flight frame reuses scratch vectors instead of allocating Three.js vectors per tick', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../src/mythic-flight-arena.js', import.meta.url), 'utf8');
  const updateStart = source.indexOf('    update(progress, elapsed = 0) {');
  const updateEnd = source.indexOf('    land() {', updateStart);
  assert.ok(updateStart >= 0 && updateEnd > updateStart, 'flight update block should exist');
  const update = source.slice(updateStart, updateEnd);
  assert.equal(update.includes('new THREE.Vector3'), false, 'hot update path should not allocate vectors');
  assert.equal(update.includes('.clone()'), false, 'hot update path should not clone vectors');
  assert.equal(update.includes('.forEach('), false, 'hot update path should not allocate callback closures');
  assert.ok(source.includes('const heroLookTarget = new THREE.Vector3()'));
  assert.ok(source.includes('const cameraBackOffset = new THREE.Vector3()'));
});
