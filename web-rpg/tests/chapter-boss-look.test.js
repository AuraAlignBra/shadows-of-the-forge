import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyChapterBossLook } from '../src/chapter-boss-look.js';

test('chapter two and three tint the imported boss model without replacing its geometry', () => {
  const root = new THREE.Group();
  const geometry = new THREE.BoxGeometry(1, 2, 1);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000 });
  const mesh = new THREE.Mesh(geometry, material);
  root.add(mesh);
  const restore = applyChapterBossLook(THREE, root, 'ch2_covenant');
  assert.notEqual(mesh.material, material);
  assert.notEqual(mesh.material.color.getHex(), material.color.getHex());
  assert.equal(mesh.geometry, geometry);
  restore();
  assert.equal(mesh.material, material);
  restore();
  geometry.dispose();
  material.dispose();
});

test('chapter one leaves the imported Warden materials unchanged', () => {
  const root = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material);
  root.add(mesh);
  const restore = applyChapterBossLook(THREE, root, 'ch1_pantheon');
  assert.equal(mesh.material, material);
  restore();
  material.dispose();
  mesh.geometry.dispose();
});
