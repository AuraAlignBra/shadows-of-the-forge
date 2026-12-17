import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnemy, playerAttack, enemyAttack } from '../src/systems/combat.js';
import { ENEMIES, ITEMS } from '../src/data/content.js';

test('player basic attack applies defence and can critically strike', () => {
  const oldRandom = Math.random;
  const rolls = [0, 0.99];
  Math.random = () => rolls.shift() ?? 0.99;
  try {
    const enemy = { hp: 30, def: 2 };
    const result = playerAttack({ atk: 10 }, enemy);
    assert.equal(result.crit, false);
    assert.equal(result.dmg, 8);
    assert.equal(enemy.hp, 22);
  } finally { Math.random = oldRandom; }
});

test('Emberbrand uses skill power and ignores random critical rolls', () => {
  const oldRandom = Math.random; Math.random = () => 0.99;
  try {
    const enemy = { hp: 30, def: 2 };
    const result = playerAttack({ atk: 10 }, enemy, { power: 1.8 });
    assert.equal(result.dmg, 16);
    assert.equal(enemy.hp, 14);
  } finally { Math.random = oldRandom; }
});

test('guard reduces incoming damage by 60 percent', () => {
  const oldRandom = Math.random; Math.random = () => 0;
  try {
    const player = { hp: 50, def: 2 };
    const enemy = { id: 'husk', atk: 10, hp: 20, maxHp: 20, turns: 0 };
    const damage = enemyAttack(player, enemy, true);
    assert.equal(damage, 3);
    assert.equal(player.hp, 47);
  } finally { Math.random = oldRandom; }
});

test('Cinder Warden warns on a three-turn cycle and heavy attacks are guardable', () => {
  const oldRandom = Math.random; Math.random = () => 0;
  try {
    const boss = makeEnemy('boss');
    const player = { hp: 100, def: 4 };
    assert.equal(boss.turns, 0);
    enemyAttack(player, boss);
    enemyAttack(player, boss);
    const normalHp = player.hp;
    const heavy = enemyAttack(player, boss);
    assert.equal(boss.lastHeavy, true);
    assert.equal(heavy, 17);
    assert.equal(normalHp - player.hp, 17);

    const guardedBoss = makeEnemy('boss');
    enemyAttack(player, guardedBoss);
    enemyAttack(player, guardedBoss);
    const guarded = enemyAttack(player, guardedBoss, true);
    assert.equal(guardedBoss.lastHeavy, true);
    assert.equal(guarded, 6);
  } finally { Math.random = oldRandom; }
});

test('Warden enters its enraged phase below half health', () => {
  const oldRandom = Math.random; Math.random = () => 0;
  try {
    const boss = makeEnemy('boss'); boss.hp = 70;
    const player = { hp: 100, def: 4 };
    const damage = enemyAttack(player, boss);
    assert.equal(boss.enraged, true);
    assert.equal(damage, 12);
  } finally { Math.random = oldRandom; }
});

test('enemy defeat clamps health to zero and reports death', () => {
  const enemy = { hp: 2, def: 0 };
  const oldRandom = Math.random; Math.random = () => 0.99;
  try {
    const result = playerAttack({ atk: 12 }, enemy);
    assert.equal(result.dead, true);
    assert.equal(enemy.hp, 0);
  } finally { Math.random = oldRandom; }
});

test('enemy loot tables reference valid consumables and the Warden guarantees a relic draught', () => {
  for (const [id, enemy] of Object.entries(ENEMIES)) {
    if (!enemy.drop) continue;
    assert.ok(ITEMS[enemy.drop.item], id+' drop item exists');
    assert.ok(enemy.drop.chance >= 0 && enemy.drop.chance <= 1, id+' drop chance is bounded');
    assert.ok(Number.isInteger(enemy.drop.count) && enemy.drop.count > 0, id+' drop count is positive');
  }
  assert.equal(ENEMIES.boss.drop.chance, 1);
});
