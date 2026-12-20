import test from 'node:test';
import assert from 'node:assert/strict';
import { createDirectionalInput } from '../src/systems/directional-input.js';

test('simultaneous horizontal and vertical pointers produce normalized diagonal movement', () => {
  const input = createDirectionalInput();
  input.press('right', 11);
  input.press('up', 12);
  const value = input.value();
  assert.ok(Math.abs(value.x - Math.SQRT1_2) < 1e-9);
  assert.ok(Math.abs(value.y + Math.SQRT1_2) < 1e-9);
});

test('releasing one finger preserves the other held direction', () => {
  const input = createDirectionalInput();
  input.press('right', 21);
  input.press('up', 22);
  input.release(22);
  assert.deepEqual(input.value(), { x: 1, y: 0 });
});

test('multiple fingers holding the same direction remain active until all release', () => {
  const input = createDirectionalInput();
  input.press('left', 31);
  input.press('left', 32);
  input.release(31);
  assert.deepEqual(input.value(), { x: -1, y: 0 });
  input.release(32);
  assert.deepEqual(input.value(), { x: 0, y: 0 });
});

test('opposite directions cancel and blur cleanup clears every pointer', () => {
  const input = createDirectionalInput();
  input.press('left', 41);
  input.press('right', 42);
  assert.deepEqual(input.value(), { x: 0, y: 0 });
  input.press('down', 43);
  input.clear();
  assert.deepEqual(input.value(), { x: 0, y: 0 });
  assert.equal(input.release(43), false);
});
