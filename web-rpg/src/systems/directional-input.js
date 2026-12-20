const DIRECTIONS = Object.freeze({
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
});

export function createDirectionalInput() {
  const active = new Map(Object.keys(DIRECTIONS).map((direction) => [direction, new Set()]));

  function press(direction, pointerId) {
    const pointers = active.get(direction);
    if (!pointers || pointerId === undefined || pointerId === null) return false;
    pointers.add(pointerId);
    return true;
  }

  function release(pointerId) {
    let changed = false;
    for (const pointers of active.values()) changed = pointers.delete(pointerId) || changed;
    return changed;
  }

  function clear() {
    for (const pointers of active.values()) pointers.clear();
  }

  function value() {
    let x = (active.get('right').size ? 1 : 0) - (active.get('left').size ? 1 : 0);
    let y = (active.get('down').size ? 1 : 0) - (active.get('up').size ? 1 : 0);
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    return { x, y };
  }

  return { press, release, clear, value };
}
