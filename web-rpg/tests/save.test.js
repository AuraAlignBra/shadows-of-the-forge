import test from 'node:test';
import assert from 'node:assert/strict';
import {save,load,clear} from '../src/core/save.js';

const KEY='shadows-forge-web-save-v1';
function storage(seed=null){
 const values=new Map(seed===null?[]:[[KEY,seed]]);
 globalThis.localStorage={
  getItem:key=>values.has(key)?values.get(key):null,
  setItem:(key,value)=>values.set(key,String(value)),
  removeItem:key=>values.delete(key)
 };
 return values;
}
const valid={version:2,map:'wilds',quest:'accepted',sideQuest:'done',player:{
 x:4.5,y:8,hp:80,maxHp:100,mp:12,maxMp:28,atk:18,def:5,spd:3.2,xp:20,level:2,gold:40,
 weapon:'ironblade',armor:null,items:{potion:2,ether:1}
}};

test('save round-trips a valid journey and preserves campaign state',()=>{
 storage();assert.equal(save(valid),true);
 const loaded=load();assert.equal(loaded.map,'wilds');assert.equal(loaded.quest,'accepted');
 assert.equal(loaded.player.hp,80);assert.equal(loaded.player.items.potion,2);
});
test('corrupt JSON and non-object saves safely fall back to a new journey',()=>{
 storage('{broken');assert.equal(load(),null);
 storage('42');assert.equal(load(),null);
 storage('null');assert.equal(load(),null);
});
test('invalid map and out-of-range vitals are normalized before gameplay uses them',()=>{
 const bad={...valid,map:'../../outside',player:{...valid.player,hp:900,maxHp:100,mp:-9,maxMp:28,x:999,y:-4,gold:-1}};
 storage(JSON.stringify(bad));const loaded=load();
 assert.equal(loaded.map,'town');assert.equal(loaded.player.hp,100);assert.equal(loaded.player.mp,0);
 assert.equal(loaded.player.x,22.75);assert.equal(loaded.player.y,1.25);assert.equal(loaded.player.gold,0);
});
test('missing maximum vitals cannot restore health or mana above new-game defaults',()=>{
 const player={hp:999,maxHp:undefined,mp:999,maxMp:undefined};
 storage(JSON.stringify({...valid,player}));const loaded=load();
 assert.equal(loaded.player.hp,100);assert.equal(loaded.player.mp,28);
});
test('legacy saves retain the migration marker for old dead-object identifiers',()=>{
 const legacy={...valid,version:undefined,deadObjects:['chest:8:5']};
 storage(JSON.stringify(legacy));assert.equal(load().version,undefined);
 assert.deepEqual(load().deadObjects,['chest:8:5']);
});
test('malformed player records are rejected and unknown inventory keys are ignored',()=>{
 storage(JSON.stringify({...valid,player:[]}));assert.equal(load(),null);
 storage(JSON.stringify({...valid,player:{...valid.player,items:{potion:2,'../../bad':50,ether:-1}}}));
 assert.deepEqual(load().player.items,{potion:2});
});
test('storage failures do not crash the game loop',()=>{
 globalThis.localStorage={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')},removeItem(){throw Error('blocked')}};
 assert.equal(load(),null);assert.equal(save(valid),false);assert.equal(clear(),false);
});

test('save writes normalized values instead of retaining invalid runtime state',()=>{
 const values=storage();
 const dirty={...valid,map:'../../bad',quest:'admin',player:{...valid.player,x:999,hp:999,maxHp:100,mp:-5,maxMp:28,items:{potion:2,'../../bad':99}}};
 assert.equal(save(dirty),true);
 const written=JSON.parse(values.get(KEY));
 assert.equal(written.map,'town');assert.equal(written.quest,'none');
 assert.equal(written.player.x,22.75);assert.equal(written.player.hp,100);assert.equal(written.player.mp,0);
 assert.deepEqual(written.player.items,{potion:2});
});

test('unknown equipment and non-item inventory keys cannot break inventory rendering',()=>{
 const hostile={...valid,player:{...valid.player,weapon:'madeup-blade',armor:'admin',items:{potion:2,unknownitem:4,ether:1.8}}};
 storage(JSON.stringify(hostile));const loaded=load();
 assert.equal(loaded.player.weapon,undefined);assert.equal(loaded.player.armor,undefined);
 assert.deepEqual(loaded.player.items,{potion:2,ether:1});
});
