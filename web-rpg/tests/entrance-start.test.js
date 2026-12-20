import test from 'node:test';
import assert from 'node:assert/strict';
import { bindEntranceStart } from '../src/wukong-entry.js';

function fakeElement() {
  const listeners = new Map();
  return {
    disabled: false,
    classList: {
      values: new Set(),
      add(value) { this.values.add(value); },
      contains(value) { return this.values.has(value); },
    },
    addEventListener(type, callback) { listeners.set(type, callback); },
    removeEventListener(type, callback) {
      if (listeners.get(type) === callback) listeners.delete(type);
    },
    click() { listeners.get('click')?.(); },
    listenerCount() { return listeners.size; },
  };
}

test('entrance stays visible and can be retried while required GLTF models load', () => {
  const button = fakeElement();
  const overlay = fakeElement();
  let ready = false;
  let starts = 0;
  const unbind = bindEntranceStart(button, overlay, () => {
    starts++;
    return ready;
  });

  button.click();
  assert.equal(starts, 1);
  assert.equal(overlay.classList.contains('is-hidden'), false);
  assert.equal(button.disabled, false);

  ready = true;
  button.click();
  assert.equal(starts, 2);
  assert.equal(overlay.classList.contains('is-hidden'), true);
  assert.equal(button.disabled, true);

  button.click();
  assert.equal(starts, 2, 'a successful start cannot be triggered twice');
  unbind();
  assert.equal(button.listenerCount(), 0);
});

test('entrance remains available when the start callback declines to start', () => {
  const button = fakeElement();
  const overlay = fakeElement();
  bindEntranceStart(button, overlay, () => false);
  button.click();
  assert.equal(overlay.classList.contains('is-hidden'), false);
  assert.equal(button.disabled, false);
});
