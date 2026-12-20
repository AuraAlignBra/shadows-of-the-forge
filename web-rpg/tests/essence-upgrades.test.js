import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCombatEnhancements } from '../src/combat-enhancements.js';

test('essence rewards fund permanent staff tiers and enforce upgrade costs and cap', () => {
  const fx = createCombatEnhancements({
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    hero: new THREE.Group(),
  });

  assert.equal(fx.getSave().essence, 0);
  assert.equal(fx.upgradeStick(3), false, 'cannot upgrade without enough essence');

  fx.recordEssence(2);
  assert.equal(fx.upgradeStick(3), false, 'two essence is not enough for the first tier');
  fx.recordEssence(1);
  assert.equal(fx.upgradeStick(3), 2);
  assert.equal(fx.getSave().essence, 0);

  fx.recordEssence(12);
  assert.equal(fx.upgradeStick(3), 3);
  assert.equal(fx.getSave().essence, 9);
  assert.equal(fx.upgradeStick(3), 4);
  assert.equal(fx.upgradeStick(3), 5);
  assert.equal(fx.upgradeStick(3), false, 'tier five is the cap');
  assert.equal(fx.getSave().essence, 3);
  fx.dispose();
});
