import test from 'node:test';
import assert from 'node:assert/strict';
import { grantExperience, normalizeProgression, spendAttributePoint, xpRequired } from '../src/systems/progression-system.js';

test('experience levels up repeatedly and awards one skill point per level', () => {
  const state = normalizeProgression();
  const result = grantExperience(state, 270);
  assert.equal(result.level, 2);
  assert.equal(result.levelsGained, 1);
  assert.equal(result.xp, 170);
  assert.equal(state.skillPoints, 1);
  assert.equal(xpRequired(2), 135);
});

test('attribute points are bounded and cannot be spent without points', () => {
  const state = normalizeProgression({ level: 3, skillPoints: 2 });
  assert.equal(spendAttributePoint(state, 'power').rank, 1);
  assert.equal(spendAttributePoint(state, 'vitality').rank, 1);
  assert.equal(spendAttributePoint(state, 'focus'), false);
  assert.equal(spendAttributePoint(state, 'invalid'), false);
});

test('save data is clamped to safe progression bounds', () => {
  const state = normalizeProgression({ level: -4, xp: -20, skillPoints: 999, attributes: { power: 40 } });
  assert.equal(state.level, 1);
  assert.equal(state.xp, 0);
  assert.equal(state.attributes.power, 10);
});
