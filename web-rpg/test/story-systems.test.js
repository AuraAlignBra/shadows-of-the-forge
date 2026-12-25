import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStoryManager, SAVE_KEY, RPG_SAVE_KEY } from '../src/story-manager.js';
import { createCutsceneFSM, CUTSCENE_STATES } from '../src/cutscene-fsm.js';
import { createStaffEchoFinisher } from '../src/staff-echo-finisher.js';
import { createDeityMoodController, DEITY_MOODS, DEITY_REGISTRY } from '../src/deity-registry.js';
import { createMythicFlightArena } from '../src/mythic-flight-arena.js';
import { CHARACTER_MODEL_MANIFEST } from '../src/model-manifest.js';
import { ANIM_STATES, createCharacterAnimController } from '../src/anim-controller.js';

function memoryStorage(){
 const data=new Map();
 return {getItem:key=>data.has(key)?data.get(key):null,setItem:(key,value)=>data.set(key,String(value)),data};
}

test('story manager preserves unrelated RPG save fields and versions its own record',()=>{
 const storage=memoryStorage();
 const manager=createStoryManager({player:{level:7},inventory:{embers:12},flags:{oldQuest:true}},storage);
 manager.setFlag('intro_seen');
 manager.addFavor('dharmic_observer',2);
 manager.recordBossDefeat('cinder_warden');
 const saved=JSON.parse(storage.getItem(SAVE_KEY));
 assert.equal(saved.version,1);
 assert.equal(saved.player.level,7);
 assert.equal(saved.inventory.embers,12);
 assert.equal(saved.flags.oldQuest,true);
 assert.equal(saved.flags.intro_seen,true);
 assert.equal(saved.favor.dharmic_observer,2);
 assert.equal(manager.getChapter().id,'ch2_covenant');
});

test('story manager carries forward existing RPG save payload when versioning story state',()=>{
 const storage=memoryStorage();
 const rpgSave={version:2,map:'wilds',quest:'accepted',player:{level:9,hp:72},inventory:{embers:17},customFlags:{foundRelic:true}};
 storage.setItem(RPG_SAVE_KEY,JSON.stringify(rpgSave));
 const manager=createStoryManager({},storage);
 manager.setFlag('pantheon_seen');
 const saved=JSON.parse(storage.getItem(SAVE_KEY));
 assert.equal(saved.version,1);
 assert.equal(saved.rpgSave.version,2);
 assert.equal(saved.rpgSave.player.level,9);
 assert.equal(saved.rpgSave.inventory.embers,17);
 assert.equal(saved.rpgSave.customFlags.foundRelic,true);
 assert.equal(saved.rpgSave.quest,'accepted');
});

test('cutscene FSM clamps delta and always unlocks on skip and completion',()=>{
 const events=[];
 const fsm=createCutsceneFSM({onLockInput:()=>events.push('lock'),onUnlockInput:()=>events.push('unlock'),onComplete:id=>events.push('complete:'+id),onSkip:id=>events.push('skip:'+id)});
 fsm.play({id:'intro',duration:1,introDuration:.2,outroDuration:.2});
 assert.equal(fsm.getState(),CUTSCENE_STATES.INTRO);
 fsm.update(.05);fsm.update(.05);fsm.update(.05);fsm.update(.05);fsm.update(.05);
 assert.equal(fsm.getState(),CUTSCENE_STATES.ACTIVE);
 fsm.update(.05);
 fsm.skip();
 assert.equal(fsm.getState(),CUTSCENE_STATES.SKIPPED);
 assert.deepEqual(events,['lock','unlock','skip:intro']);
 fsm.play({id:'next',duration:.1,introDuration:0,outroDuration:0});
 fsm.update(.05);fsm.update(.05);
 assert.equal(fsm.getState(),CUTSCENE_STATES.COMPLETE);
 assert.equal(events.at(-1),'complete:next');
 assert.equal(events.filter(x=>x==='unlock').length,2);
});

test('deity mood controller updates gaze, cone opacity and eye emissive state',()=>{
 const entry={eyeMat:{emissiveIntensity:0},coneMat:{opacity:0},cone:{rotation:{z:0}}};
 const controller=createDeityMoodController([entry]);
 controller.setMood(DEITY_MOODS.WRATH,1);
 controller.update(1.2);
 assert.ok(entry.eyeMat.emissiveIntensity>0);
 assert.ok(entry.coneMat.opacity>0);
 assert.notEqual(entry.cone.rotation.z,0);
});

test('staff echo finisher uses one hero rig and completes its impact without clone meshes',()=>{
 const scene=new THREE.Scene(),hero=new THREE.Group(),boss=new THREE.Group(),staff=new THREE.Group();
 hero.add(staff);scene.add(hero,boss);
 boss.position.set(0,0,-4);hero.position.set(0,0,2);
 const events=[];
 const initialChildren=scene.children.length;
 const finisher=createStaffEchoFinisher(scene,{onImpact:()=>events.push('impact'),onComplete:()=>events.push('complete')});
 assert.equal(finisher.trigger({heroRig:hero,bossRig:boss,staff,originPos:hero.position.clone()}),true);
 assert.equal(scene.children.length,initialChildren+1);
 for(let i=0;i<60;i++)finisher.update(.05);
 assert.deepEqual(events,['impact','complete']);
 assert.equal(finisher.isActive(),false);
 assert.equal(scene.children.length,initialChildren+1);
 finisher.dispose();
 assert.equal(scene.children.length,initialChildren);
});

test('character manifest declares independently normalized hero and boss slots',()=>{
 assert.equal(CHARACTER_MODEL_MANIFEST.wukong.path,'./models/wukong.gltf');
 assert.equal(CHARACTER_MODEL_MANIFEST.cinderWarden.path,'./models/cinder-warden.gltf');
 assert.ok(CHARACTER_MODEL_MANIFEST.wukong.targetHeight>0);
 assert.ok(CHARACTER_MODEL_MANIFEST.cinderWarden.targetHeight>CHARACTER_MODEL_MANIFEST.wukong.targetHeight);
});

test('mythic flight scene disposes chapter-owned geometry and materials',()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),hero=new THREE.Group();
 const flight=createMythicFlightArena({scene,camera,hero});
 const fallback=new THREE.Group();hero.add(fallback);
 flight.setCharacterModel('wukong',fallback);
 const loadedHero=new THREE.Group();flight.setCharacterModel('wukong',loadedHero);
 assert.equal(hero.children.includes(loadedHero),true);
 assert.equal(hero.children.includes(fallback),false);
 const loadedWarden=new THREE.Group();flight.setCharacterModel('cinderWarden',loadedWarden);
 assert.equal(flight.getCharacterModel('cinderWarden'),loadedWarden);
 flight.start();flight.update(.5,2);
 assert.equal(scene.children.length,1);
 assert.ok(Number.isFinite(hero.position.z));
 flight.dispose();
 assert.equal(scene.children.length,0);
});


test('character animation controller supports cached states, one-shots and bounded updates',()=>{
 const root=new THREE.Group();
 const clips=[
  new THREE.AnimationClip('idle',.2,[]),
  new THREE.AnimationClip('Wukong_run',.2,[]),
  new THREE.AnimationClip('Armature|attack',.08,[]),
  new THREE.AnimationClip('slam',.08,[]),
  new THREE.AnimationClip('hit',.08,[]),
 ];
 const controller=createCharacterAnimController(root,clips);
 assert.equal(controller.hasClips,true);
 assert.equal(controller.current,ANIM_STATES.IDLE);
 assert.equal(controller.play(ANIM_STATES.RUN),true);
 assert.equal(controller.current,ANIM_STATES.RUN);
 assert.equal(controller.play(ANIM_STATES.ATTACK,.08),true);
 assert.equal(controller.current,ANIM_STATES.ATTACK);
 controller.update(0.04);controller.update(0.04);
 assert.equal(controller.current,ANIM_STATES.IDLE);
 controller.dispose();
});

test('fallback animation controller is safe without GLB clips',()=>{
 const root=new THREE.Group(),calls=[];
 const controller=createCharacterAnimController(root,[],(...args)=>calls.push(args));
 assert.equal(controller.hasClips,false);
 assert.equal(controller.play(ANIM_STATES.ATTACK),false);
 controller.update(.2);
 assert.deepEqual(calls,[[ANIM_STATES.ATTACK],['__tick',.04]]);
 controller.dispose();
});


test('opening deity subtitle uses SHADOWS celestial lore, not the retired Wheel and Lotus label', () => {
 const opening=DEITY_REGISTRY[0];
 assert.equal(opening.name,'The Colossus Watches');
 assert.equal(opening.tradition,'Celestial Myth');
 assert.equal(opening.title,'The Watcher Beyond Heaven');
 assert.doesNotMatch(opening.name+' · '+opening.tradition,/Wheel & Lotus|Dharmic \/ Eastern/);
});


test('three chapter bosses advance independently and stop after the final guardian', () => {
 const storage=memoryStorage();
 const manager=createStoryManager({},storage);
 assert.equal(manager.getChapter().bossId,'cinder_warden');
 manager.recordBossDefeat(manager.getChapter().bossId);
 assert.equal(manager.getChapter().id,'ch2_covenant');
 assert.equal(manager.getChapter().bossId,'covenant_warden');
 manager.recordBossDefeat(manager.getChapter().bossId);
 assert.equal(manager.getChapter().id,'ch3_lineage');
 assert.equal(manager.getChapter().bossId,'lineage_guardian');
 manager.recordBossDefeat(manager.getChapter().bossId);
 assert.equal(manager.getChapter().id,'ch3_lineage');
 assert.equal(manager.getChapter().next,null);
 assert.deepEqual(manager.getState().defeatedBosses,['cinder_warden','covenant_warden','lineage_guardian']);
});
