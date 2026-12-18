const NPC_TYPES = new Set(['elder','healer','merchant','scout']);
const TARGET_NAMES = {
  elder: 'ELDER WREXLIN',
  healer: 'SISTER VALE',
  merchant: "TOVIN'S FORGE",
  scout: 'ROOK',
  chest: 'HEARTHGLEN CHEST',
  enemy: 'ASHEN HUSK',
  boss: 'CINDER WARDEN',
  memory: 'MEMORY SHRINE',
  gate: 'FORGE GATE',
  door: 'SEALED DOOR',
  exit: 'TRAVEL POINT'
};

function displayName(object, mapId) {
  if (object.type === 'enemy') {
    if (object.enemy === 'wisp') return 'CINDER WISP';
    if (object.enemy === 'husk') return 'ASHEN HUSK';
    return object.enemy?.toUpperCase() || TARGET_NAMES.enemy;
  }
  if (object.type === 'chest') {
    return mapId === 'town' ? 'HEARTHGLEN CHEST' : object.reward ? 'RELIC CHEST' : 'ASHEN CHEST';
  }
  return object.label?.toUpperCase() || TARGET_NAMES[object.type] || object.type.toUpperCase();
}

function actionFor(object) {
  if (NPC_TYPES.has(object.type)) return 'TALK';
  if (object.type === 'memory') return 'READ';
  if (object.type === 'enemy' || object.type === 'boss') return 'FIGHT';
  if (object.type === 'chest') return object.opened ? 'CHECK' : 'OPEN';
  if (object.type === 'exit') return 'TRAVEL';
  return 'ACT';
}

/**
 * Grid-based proximity controller for the isometric Three.js RPG.
 * Object coordinates are top-left grid cells; player coordinates are grid-space
 * world coordinates (the same convention used by MAPS/OBJECTS in world.js).
 */
export function createInteractionSystem({
  getPlayer,
  getMap,
  getObjects,
  radius = 1.55,
  onChange = () => {}
}) {
  let nearest = null;
  let snapshot = { target: null, prompt: '', action: 'ACT', inRange: false };

  function update() {
    const player = getPlayer();
    const mapId = getMap();
    const objects = getObjects() || [];
    let best = null;
    let bestDistance = radius;

    for (const object of objects) {
      if (!object || object.dead || object.opened) continue;
      const x = object.x + 0.5;
      const y = object.y + 0.5;
      const distance = Math.hypot(x - player.x, y - player.y);
      if (distance <= bestDistance) {
        best = { object, distance, name: displayName(object, mapId) };
        bestDistance = distance;
      }
    }

    nearest = best?.object || null;
    const next = {
      target: nearest,
      distance: best?.distance ?? null,
      name: best?.name || '',
      prompt: best ? 'INTERACT · ' + best.name : '',
      action: best ? actionFor(best.object) : 'ACT',
      inRange: !!best
    };

    const changed = next.target !== snapshot.target ||
      next.prompt !== snapshot.prompt ||
      next.action !== snapshot.action;
    snapshot = next;
    if (changed) onChange({ ...snapshot });
    return { ...snapshot };
  }

  function getNearest() { return nearest; }
  function getState() { return { ...snapshot }; }
  function clear() {
    nearest = null;
    snapshot = { target: null, prompt: '', action: 'ACT', inRange: false };
    onChange({ ...snapshot });
  }

  return { update, getNearest, getState, clear };
}
