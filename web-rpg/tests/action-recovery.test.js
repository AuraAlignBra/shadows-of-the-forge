import test from 'node:test';
import assert from 'node:assert/strict';
import { tickHeroStagger, canUseActionDuringStagger } from '../src/systems/action-recovery.js';

test('hero stagger counts down once and clamps at zero', () => {
  let stagger = .28;
  stagger = tickHeroStagger(stagger, .1);
  assert.ok(Math.abs(stagger - .18) < 1e-9);
  stagger = tickHeroStagger(stagger, .1);
  assert.ok(Math.abs(stagger - .08) < 1e-9);
  stagger = tickHeroStagger(stagger, .1);
  assert.equal(stagger, 0);
  assert.equal(tickHeroStagger(stagger, .1), 0);
});

test('hero stagger ignores invalid and negative frame deltas', () => {
  assert.equal(tickHeroStagger(.28, -1), .28);
  assert.equal(tickHeroStagger(.28, Number.NaN), .28);
  assert.equal(tickHeroStagger(Number.NaN, .1), 0);
});

test('stagger blocks attacks and special moves but allows dodge and target lock', () => {
  for (const action of ['light', 'heavy', 'special']) {
    assert.equal(canUseActionDuringStagger(action, .2), false, action+' is locked during hit recovery');
  }
  assert.equal(canUseActionDuringStagger('dodge', .2), true);
  assert.equal(canUseActionDuringStagger('lock', .2), true);
  assert.equal(canUseActionDuringStagger('light', 0), true);
});
