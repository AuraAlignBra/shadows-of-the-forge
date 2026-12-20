import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnemy, playerAttack, playerHeavyAttack, playerMend, enemyAttack, resolveParry, tickEnemyStagger } from '../src/systems/combat.js';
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

test('Ashen Husk telegraphs and lands a crushing swing every third turn', () => {
  const oldRandom = Math.random; Math.random = () => 0;
  try {
    const player = { hp: 100, def: 2, mp: 0 };
    const husk = { id: 'husk', atk: 10, hp: 25, maxHp: 25, turns: 0 };
    enemyAttack(player, husk); enemyAttack(player, husk);
    const damage = enemyAttack(player, husk);
    assert.equal(husk.lastHeavy, true);
    assert.equal(damage, 11);
    assert.equal(player.hp, 73);
  } finally { Math.random = oldRandom; }
});

test('Hollow Knight telegraphs a heavier cleave every third attack', () => {
  const oldRandom = Math.random; Math.random = () => 0;
  try {
    const player = { hp: 100, def: 2, mp: 0 };
    const knight = { id: 'knight', atk: 11, hp: 42, maxHp: 42, turns: 0 };
    enemyAttack(player, knight); enemyAttack(player, knight);
    const damage = enemyAttack(player, knight);
    assert.equal(knight.lastHeavy, true);
    assert.equal(damage, 14);
    assert.equal(player.hp, 68);
  } finally { Math.random = oldRandom; }
});

test('Cinder Wisp drains MP on every second attack, even through Guard', () => {
  const oldRandom = Math.random; Math.random = () => 0;
  try {
    const player = { hp: 50, def: 2, mp: 8 };
    const wisp = { id: 'wisp', atk: 6, hp: 19, maxHp: 19, turns: 0 };
    enemyAttack(player, wisp);
    assert.equal(player.mp, 8);
    const damage = enemyAttack(player, wisp, true);
    assert.equal(wisp.lastDrain, true);
    assert.equal(wisp.lastDrainAmount, 3);
    assert.equal(player.mp, 5);
    assert.equal(damage, 1);
  } finally { Math.random = oldRandom; }
});


test('a successful parry consumes the enemy attack and staggers normal foes longer than bosses', async () => {
  const husk = { id: 'husk', turns: 2 };
  const boss = { id: 'boss', turns: 4 };
  assert.equal(resolveParry(husk), 1.1);
  assert.equal(husk.turns, 3);
  assert.equal(resolveParry(boss), .62);
  assert.equal(boss.turns, 5);
  assert.equal(resolveParry(null), 0);
});


test('real-time hits build posture and trigger a break at the enemy threshold', () => {
  const enemy = makeEnemy('husk'); enemy.hp = 100; enemy.maxHp = 100;
  const player = { atk: 10 };
  const oldRandom = Math.random; Math.random = () => .99;
  try {
    const first = playerAttack(player, enemy);
    assert.equal(first.staggered, false);
    assert.equal(enemy.posture, 14);
    playerAttack(player, enemy); playerAttack(player, enemy);
    const fourth = playerAttack(player, enemy);
    assert.equal(fourth.staggered, true);
    assert.equal(enemy.posture, 0);
  } finally { Math.random = oldRandom; }
});


test('heavy finisher deals stronger damage and adds more posture than a light strike', () => {
  const enemy = makeEnemy('knight'); enemy.hp = 200; enemy.maxHp = 200;
  const player = { atk: 20 };
  const heavy = playerHeavyAttack(player, enemy);
  assert.equal(heavy.dmg, 29);
  assert.equal(enemy.posture, 34);
  assert.equal(heavy.staggered, false);
});


test('Forge Ascension deals decisive damage and major posture pressure', async () => {
  const { playerForgeAscension } = await import('../src/systems/combat.js');
  const enemy = makeEnemy('boss'); enemy.hp = 200; enemy.maxHp = 200;
  const result = playerForgeAscension({ atk: 20 }, enemy);
  assert.equal(result.dmg, 48); assert.equal(result.posture, 72);
  assert.equal(result.staggered, false); assert.equal(enemy.hp, 152);
});

test('Kindle spends five MP and restores up to 32 missing HP',()=>{
 const player={hp:40,maxHp:100,mp:10};
 assert.deepEqual(playerMend(player),{healed:32,mpSpent:5,reason:null});
 assert.equal(player.hp,72);assert.equal(player.mp,5);
});
test('Kindle cannot be used without MP or at full health',()=>{
 const tired={hp:40,maxHp:100,mp:4};assert.equal(playerMend(tired).reason,'mp');assert.equal(tired.hp,40);assert.equal(tired.mp,4);
 const full={hp:100,maxHp:100,mp:10};assert.equal(playerMend(full).reason,'full');assert.equal(full.mp,10);
});


test('basic attack chains gain escalating damage across four deliberate hits',()=>{
 const oldRandom=Math.random;Math.random=()=>.99;
 try{const enemy=makeEnemy('husk');enemy.hp=200;enemy.maxHp=200;const p={atk:10};const hits=[1,2,3,4].map(combo=>playerAttack(p,enemy,null,combo));assert.ok(hits[0].dmg<hits[1].dmg);assert.ok(hits[1].dmg<=hits[2].dmg);assert.ok(hits[2].dmg<hits[3].dmg);}
 finally{Math.random=oldRandom;}
});

test('Cinder Warden escalates through three distinct health phases',async()=>{
 const {bossPhase}=await import('../src/systems/combat.js');const boss=makeEnemy('boss');assert.equal(bossPhase(boss),1);boss.hp=95;assert.equal(bossPhase(boss),2);boss.hp=45;assert.equal(bossPhase(boss),3);
});

test('Warden phase three accelerates crushing attacks to every second turn',()=>{
 const oldRandom=Math.random;Math.random=()=>0;
 try{const boss=makeEnemy('boss');boss.hp=40;const p={hp:200,def:0,mp:0};enemyAttack(p,boss);assert.equal(boss.lastHeavy,false);enemyAttack(p,boss);assert.equal(boss.lastHeavy,true);assert.equal(boss.phase,3);}
 finally{Math.random=oldRandom;}
});


test('enemy stagger recovery ticks once, pauses AI until expiry, and clamps at zero', () => {
  const combat = { enemyStaggerTimer: 1.35 };
  assert.equal(tickEnemyStagger(combat, .4), true);
  assert.ok(Math.abs(combat.enemyStaggerTimer - .95) < 1e-9);
  assert.equal(tickEnemyStagger(combat, .94), true);
  assert.ok(Math.abs(combat.enemyStaggerTimer - .01) < 1e-9);
  assert.equal(tickEnemyStagger(combat, .02), false);
  assert.equal(combat.enemyStaggerTimer, 0);
  assert.equal(tickEnemyStagger(combat, .5), false);
  assert.equal(combat.enemyStaggerTimer, 0);
});

test('enemy stagger recovery treats invalid or negative frame deltas as zero', () => {
  const combat = { enemyStaggerTimer: .75 };
  assert.equal(tickEnemyStagger(combat, -1), true);
  assert.equal(combat.enemyStaggerTimer, .75);
  assert.equal(tickEnemyStagger(combat, Number.NaN), true);
  assert.equal(combat.enemyStaggerTimer, .75);
  assert.equal(tickEnemyStagger(null, .1), false);
});
