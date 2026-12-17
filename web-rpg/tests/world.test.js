import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, OBJECTS } from '../src/data/world.js';
import { ITEMS, DIALOGUE, LORE, TUTORIAL_STEPS } from '../src/data/content.js';

const blocked = new Set(['#', 'w', 't']);
function reachable(mapId) {
  const map = MAPS[mapId];
  const start = [Math.floor(map.spawn.x), Math.floor(map.spawn.y)];
  const key = (x,y) => x+','+y;
  const seen = new Set([key(...start)]), queue = [start];
  while (queue.length) {
    const [x,y] = queue.shift();
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx=x+dx, ny=y+dy;
      if (nx<0||ny<0||nx>=map.w||ny>=map.h||blocked.has(map.tiles[ny][nx])) continue;
      const k=key(nx,ny); if (!seen.has(k)) { seen.add(k); queue.push([nx,ny]); }
    }
  }
  return seen;
}

test('every map has a valid, walkable spawn and closed perimeter', () => {
  for (const [id,map] of Object.entries(MAPS)) {
    assert.ok(!blocked.has(map.tiles[Math.floor(map.spawn.y)][Math.floor(map.spawn.x)]), id+' spawn is blocked');
    for(let x=0;x<map.w;x++) {
      assert.equal(map.tiles[0][x], '#', id+' top boundary');
      assert.equal(map.tiles[map.h-1][x], '#', id+' bottom boundary');
    }
    for(let y=0;y<map.h;y++) {
      assert.equal(map.tiles[y][0], '#', id+' left boundary');
      assert.equal(map.tiles[y][map.w-1], '#', id+' right boundary');
    }
  }
});

test('every world objective can be approached from the spawn region', () => {
  for (const [id,objects] of Object.entries(OBJECTS)) {
    const map=MAPS[id], seen=reachable(id);
    for (const o of objects) {
      const adjacent=[[o.x-1,o.y],[o.x+1,o.y],[o.x,o.y-1],[o.x,o.y+1]];
      const canReach=adjacent.some(([x,y])=>seen.has(x+','+y));
      assert.ok(canReach, id+' '+o.type+' at '+o.x+','+o.y+' is unreachable');
    }
  }
});

test('campaign has the required key, gate, dungeon exit, and Warden encounter', () => {
  assert.ok(OBJECTS.wilds.some(o=>o.type==='chest'));
  assert.ok(OBJECTS.wilds.some(o=>o.type==='gate'));
  assert.ok(OBJECTS.dungeon.some(o=>o.type==='exit'));
  assert.ok(OBJECTS.dungeon.some(o=>o.type==='boss'&&o.enemy==='boss'));
});

test('opening story gives the hero, allies, and optional quest distinct motivations', () => {
  assert.ok(DIALOGUE.elder.length >= 4);
  assert.match(DIALOGUE.elder.map(line => line.text).join(' '), /last ember-mark/i);
  assert.match(DIALOGUE.scout.map(line => line.text).join(' '), /sister/i);
  assert.match(DIALOGUE.healer.map(line => line.text).join(' '), /sanctuary/i);
  assert.match(DIALOGUE.merchant.map(line => line.text).join(' '), /watch/i);
});

test('first-run tutorial teaches controls and shipped RPG systems', () => {
  assert.equal(TUTORIAL_STEPS.length, 6);
  const guide = TUTORIAL_STEPS.map(step => step.title+' '+step.body+' '+step.practice).join(' ');
  for (const term of ['D-pad','WASD','TALK','JOURNAL','EMBERBRAND','GUARD','XP','gold','Tovin']) assert.ok(guide.includes(term), 'tutorial covers '+term);
});

test('exploration includes reachable story shrines with narrative clues', () => {
  for (const [zone,id] of [['town','hearthstone'],['wilds','streamstone']]) {
    const shrine = OBJECTS[zone].find(o => o.type === 'memory' && o.id === id);
    assert.ok(shrine, zone+' contains '+id);
    const seen = reachable(zone);
    const adjacent = [[shrine.x-1,shrine.y],[shrine.x+1,shrine.y],[shrine.x,shrine.y-1],[shrine.x,shrine.y+1]];
    assert.ok(adjacent.some(([x,y]) => seen.has(x+','+y)), id+' is reachable');
    assert.ok(LORE[id]?.length, id+' has lore text');
    assert.ok(LORE[id][0].text.length > 80, id+' contains a meaningful discovery');
  }
});

test('Rook side quest targets the Ashen Husk and Cinder Wisp in Cinderwood', () => {
  const targets = OBJECTS.wilds.filter(o => o.type === 'enemy').map(o => o.enemy).sort();
  assert.deepEqual(targets, ['husk', 'wisp']);
});

test('Hollow Watch contains two reachable relic caches with meaningful upgrades', () => {
  const caches = OBJECTS.dungeon.filter(o => o.type === 'chest' && o.reward);
  assert.deepEqual(caches.map(o => o.reward).sort(), ['starforged', 'wardenplate']);
  const seen = reachable('dungeon');
  for (const chest of caches) {
    const adjacent = [[chest.x-1,chest.y],[chest.x+1,chest.y],[chest.x,chest.y-1],[chest.x,chest.y+1]];
    assert.ok(adjacent.some(([x,y]) => seen.has(x+','+y)), chest.reward+' cache is reachable');
  }
  assert.ok(ITEMS.starforged.atk > ITEMS.ironblade.atk);
  assert.ok(ITEMS.wardenplate.def > ITEMS.ward.def);
});
