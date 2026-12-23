import test from 'node:test';
import assert from 'node:assert/strict';
import { ENCOUNTER_EVENT as EVENT, stepEncounter } from '../src/systems/encounter-director.js';

function advanceTo(enemy, expected, distance = 2) {
  for (let frame = 0; frame < 100; frame++) {
    const event = stepEncounter(enemy, 0.05, distance);
    if (event === expected) return event;
  }
  assert.fail('Encounter did not reach event ' + expected + ' from mode ' + enemy.mode);
}

test('enemy advances through approach, telegraph, strike, contact and recovery', () => {
  const enemy = { mode: 'approach', timer: 0, boss: false, dead: false };
  assert.equal(stepEncounter(enemy, 0.016, 8), EVENT.MOVE);
  assert.equal(enemy.mode, 'approach');
  assert.equal(stepEncounter(enemy, 0.016, 2), EVENT.TELEGRAPH);
  assert.equal(enemy.mode, 'windup');
  assert.equal(enemy.timer, 0.82);
  advanceTo(enemy, EVENT.STRIKE);
  assert.equal(enemy.mode, 'strike');
  advanceTo(enemy, EVENT.CONTACT);
  assert.equal(enemy.mode, 'recover');
  assert.equal(enemy.timer, 0.7);
  advanceTo(enemy, EVENT.RECOVERED);
  assert.equal(enemy.mode, 'approach');
});

test('boss uses longer windup and recovery windows', () => {
  const boss = { mode: 'approach', timer: 0, boss: true, dead: false };
  assert.equal(stepEncounter(boss, 0.016, 2), EVENT.TELEGRAPH);
  assert.equal(boss.timer, 1.15);
  assert.equal(boss.attackKind, 'sweep');
  assert.equal(boss.attackIndex, 1);
  advanceTo(boss, EVENT.STRIKE);
  advanceTo(boss, EVENT.CONTACT);
  assert.equal(boss.timer, 0.95);
});

test('stagger prevents actions until its timer expires', () => {
  const enemy = { mode: 'stagger', timer: 0.3, boss: false, dead: false };
  assert.equal(stepEncounter(enemy, 0.05, 1), 0);
  assert.equal(enemy.mode, 'stagger');
  advanceTo(enemy, EVENT.STAGGER_CLEARED);
  assert.equal(enemy.mode, 'approach');
});

test('dead enemies and invalid deltas are safe', () => {
  const dead = { mode: 'approach', timer: 0, boss: false, dead: true };
  assert.equal(stepEncounter(dead, 0.02, 1), 0);
  const enemy = { mode: 'approach', timer: 0, boss: false, dead: false };
  assert.equal(stepEncounter(enemy, NaN, 1), EVENT.TELEGRAPH);
  assert.equal(enemy.timer, 0.82);
});

test('large frame deltas are clamped to a 50ms simulation step', () => {
  const enemy = { mode: 'windup', timer: 1, boss: false, dead: false };
  assert.equal(stepEncounter(enemy, 10, 1), 0);
  assert.equal(enemy.timer, 0.95);
});

test('boss cycles through distinct sweep, slam and charge patterns', () => {
  const boss = { mode: 'approach', timer: 0, boss: true, dead: false };
  const expected = ['sweep', 'slam', 'charge', 'sweep'];
  for (const pattern of expected) {
    assert.equal(stepEncounter(boss, 0.016, 2), EVENT.TELEGRAPH);
    assert.equal(boss.attackKind, pattern);
    advanceTo(boss, EVENT.STRIKE);
    advanceTo(boss, EVENT.CONTACT);
    advanceTo(boss, EVENT.RECOVERED);
  }
});

test('debug aggression scales telegraph duration without unbounded timers', () => {
  const enemy = { mode: 'approach', timer: 0, boss: true, dead: false, windupScale: 0.5 };
  assert.equal(stepEncounter(enemy, 0.016, 2), EVENT.TELEGRAPH);
  assert.equal(enemy.timer, 0.575);
});

test('phase two and three alter the boss pattern mix', () => {
  const phaseTwo = { mode: 'approach', timer: 0, boss: true, dead: false, phase: 2 };
  assert.equal(stepEncounter(phaseTwo, 0.016, 2), EVENT.TELEGRAPH);
  assert.equal(phaseTwo.attackKind, 'sweep');
  const phaseThree = { mode: 'approach', timer: 0, boss: true, dead: false, phase: 3 };
  assert.equal(stepEncounter(phaseThree, 0.016, 2), EVENT.TELEGRAPH);
  assert.equal(phaseThree.attackKind, 'charge');
});
