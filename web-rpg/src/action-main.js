import * as THREE from 'three';
import './action.css';
import { normalizeCharacterModel, mountWukongEntranceUI } from './wukong-entry.js';
import { createWukongCharacter } from './wukong-character.js';
import { DEITY_REGISTRY, DEITY_MOODS } from './deity-registry.js';
import { createCutsceneFSM, CUTSCENE_STATES } from './cutscene-fsm.js';
import { createStoryManager } from './story-manager.js';
import { createStaffEchoFinisher } from './staff-echo-finisher.js';
import { createMythicFlightArena } from './mythic-flight-arena.js';
import { ANIM_STATES, createCharacterAnimController } from './anim-controller.js';
import { attachAnimDebugHook } from './anim-debug-hook.js';
import { attachTouchAnimDebugButton } from './touch-anim-debug-button.js';
import { tickHeroStagger, canUseActionDuringStagger } from './systems/action-recovery.js';
import { createMountainJourney } from './mountain-journey.js';
const canvas=document.querySelector('#world'),renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
const scene=new THREE.Scene();scene.background=new THREE.Color('#182b31');scene.fog=new THREE.FogExp2('#607b7e',.0085);const enemyRoot=new THREE.Group();enemyRoot.name='enemies';scene.add(enemyRoot);
const camera=new THREE.PerspectiveCamera(54,innerWidth/innerHeight,.1,600);
scene.add(new THREE.HemisphereLight('#c6d7e8','#38251d',1.8));const rim=new THREE.DirectionalLight('#79b9c9',2.2);rim.position.set(9,8,-12);scene.add(rim);const sun=new THREE.DirectionalLight('#ffd8ad',3.1);sun.position.set(-8,14,5);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
const fill=new THREE.PointLight('#d35d32',85,58);fill.position.set(0,4,1);scene.add(fill);
const mat=(c,r=.75,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const stone=mat('#373238'),dark=mat('#17171c'),gold=mat('#bd8750',.3,.7),skin=mat('#a66d4c'),cloth=mat('#283a40'),ember=new THREE.MeshStandardMaterial({color:'#ff8a43',emissive:'#ff4c1c',emissiveIntensity:2});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(90,90),mat('#242126'));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const arena=new THREE.Group();scene.add(arena);
for(let i=0;i<16;i++){const a=i*Math.PI/8,r=15;const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.48,.72,7,8),stone);pillar.position.set(Math.cos(a)*r,3.5,Math.sin(a)*r);pillar.castShadow=true;arena.add(pillar);const cap=new THREE.Mesh(new THREE.BoxGeometry(1.7,.35,1.7),gold);cap.position.set(pillar.position.x,7,pillar.position.z);arena.add(cap);}
for(let i=0;i<36;i++){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.35+Math.random()*.55,0),i%3?stone:dark);const a=Math.random()*Math.PI*2,r=7+Math.random()*12;rock.position.set(Math.cos(a)*r,.15,Math.sin(a)*r);rock.rotation.set(Math.random(),Math.random(),Math.random());rock.castShadow=true;arena.add(rock);}
const watcher=new THREE.Group();scene.add(watcher);watcher.position.set(0,42,-72);watcher.scale.setScalar(5.2);const wb=new THREE.Mesh(new THREE.SphereGeometry(5,24,18),mat('#17131b',.4,.25));wb.scale.set(1.25,1.5,.55);watcher.add(wb);const wc=new THREE.Mesh(new THREE.ConeGeometry(6,5,8),mat('#29202a',.38,.45));wc.position.y=5;watcher.add(wc);for(const s of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.48,16,12),new THREE.MeshStandardMaterial({color:'#ff713b',emissive:'#ff3b1f',emissiveIntensity:.45,roughness:.25}));eye.position.set(s*2,1,2.2);watcher.add(eye);const horn=new THREE.Mesh(new THREE.ConeGeometry(.75,5,7),gold);horn.position.set(s*4,4,0);horn.rotation.z=s*.42;watcher.add(horn);}const halo=new THREE.Mesh(new THREE.TorusGeometry(6.3,.14,8,64),gold);halo.position.y=1.5;watcher.add(halo);const watcherLight=new THREE.PointLight('#e14d29',75,32);watcherLight.position.set(0,1,4);watcher.add(watcherLight);const gazeBeams=new THREE.Group();watcher.add(gazeBeams);for(let i=0;i<2;i++){const beam=new THREE.Mesh(new THREE.ConeGeometry(2.6,20,18,1,true),new THREE.MeshBasicMaterial({color:'#e56a42',transparent:true,opacity:.055,depthWrite:false,side:THREE.DoubleSide}));beam.position.set(i?2:-2,-8,7);beam.rotation.x=-.28;gazeBeams.add(beam);}const altar=new THREE.Mesh(new THREE.CylinderGeometry(2.5,3.2,.8,12),dark);altar.position.set(0,.4,-11);scene.add(altar);const ring=new THREE.Mesh(new THREE.TorusGeometry(2.2,.07,10,80),gold);ring.rotation.x=Math.PI/2;ring.position.set(0,.9,-11);scene.add(ring);
for(let i=0;i<6;i++){const flame=new THREE.Mesh(new THREE.ConeGeometry(.22,.8,8),ember);flame.position.set(Math.cos(i*Math.PI/3)*1.7,1.35,-11+Math.sin(i*Math.PI/3)*1.7);flame.visible=false;scene.add(flame);}
function celestialGod(){
 const root=new THREE.Group();root.name='boss';
 const obsidian=mat('#171d27',.34,.62),bronze=mat('#b98a48',.28,.86),robe=mat('#492b2c',.84,.05),fire=new THREE.MeshStandardMaterial({color:'#ff8a35',emissive:'#e34b16',emissiveIntensity:1.5,roughness:.28});
 const body=new THREE.Mesh(new THREE.CapsuleGeometry(.72,1.35,8,16),obsidian);body.position.y=1.95;root.add(body);
 const chest=new THREE.Mesh(new THREE.BoxGeometry(1.18,.82,.42),bronze);chest.position.set(0,2.35,.53);root.add(chest);
 const robeMesh=new THREE.Mesh(new THREE.ConeGeometry(1.02,1.55,12),robe);robeMesh.position.y=.9;root.add(robeMesh);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.48,20,16),obsidian);head.position.set(0,3.12,.08);root.add(head);
 const face=new THREE.Mesh(new THREE.SphereGeometry(.34,16,12),mat('#9a6748',.62));face.scale.set(1,.9,.55);face.position.set(0,3.08,.46);root.add(face);
 for(const side of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.075,12,10),fire);eye.position.set(side*.17,3.14,.75);root.add(eye);const horn=new THREE.Mesh(new THREE.ConeGeometry(.18,.95,9),bronze);horn.position.set(side*.39,3.62,.03);horn.rotation.z=side*.3;root.add(horn);const pauldron=new THREE.Mesh(new THREE.SphereGeometry(.42,14,10),bronze);pauldron.scale.set(1,.68,1);pauldron.position.set(side*.83,2.75,0);root.add(pauldron);const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.18,.88,5,10),obsidian);arm.position.set(side*.87,1.9,.08);arm.rotation.z=side*.12;root.add(arm);const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.22,.85,5,10),obsidian);leg.position.set(side*.34,.28,0);root.add(leg);}
 const halo=new THREE.Mesh(new THREE.TorusGeometry(.82,.075,12,64),bronze);halo.position.set(0,3.35,-.35);root.add(halo);halo.rotation.x=.22;
 const staff=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,4.2,12),bronze);staff.position.set(1.18,1.8,.18);staff.rotation.z=-.18;root.add(staff);
 const flameCrown=new THREE.Mesh(new THREE.ConeGeometry(.32,.9,8),fire);flameCrown.position.set(0,3.72,.02);root.add(flameCrown);
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return normalizeCharacterModel(root,4.0,0);
}
function warrior(isBoss=false){if(isBoss)return celestialGod();const root=new THREE.Group(),torso=new THREE.Mesh(new THREE.CapsuleGeometry(isBoss?.62:.38,isBoss?1.1:.65,5,10),isBoss?dark:cloth);torso.position.y=isBoss?1.65:1.15;root.add(torso);const head=new THREE.Mesh(new THREE.SphereGeometry(isBoss?.42:.27,16,12),skin);head.position.y=isBoss?2.55:2;root.add(head);const helm=new THREE.Mesh(new THREE.ConeGeometry(isBoss?.48:.31,.75,8),gold);helm.position.y=isBoss?2.95:2.25;root.add(helm);for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(isBoss?.19:.12,.7,4,8),dark);arm.position.set(side*(isBoss?.72:.48),1.6,.05);arm.rotation.z=side*.25;root.add(arm);const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.16,.72,4,8),dark);leg.position.set(side*.22,.48,0);root.add(leg);}const blade=new THREE.Mesh(new THREE.CylinderGeometry(.075,.095,isBoss?3.1:2.35,10),gold);blade.position.set(.72,1.25,.25);blade.rotation.z=-.24;root.add(blade);const aura=new THREE.PointLight(isBoss?'#d94b27':'#d58b4e',isBoss?18:5,5);aura.position.y=1.7;root.add(aura);root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return normalizeCharacterModel(root,isBoss?3.5:2.0,0);}
const waitingGod=new THREE.Group();waitingGod.name='boss';waitingGod.add(warrior(true));waitingGod.position.set(0,0,-10);waitingGod.rotation.y=0;waitingGod.visible=false;enemyRoot.add(waitingGod);
const hero=new THREE.Group();hero.name='wukong';const heroFallback=normalizeCharacterModel(createWukongCharacter(),2.0,0);hero.add(heroFallback);scene.add(hero);hero.position.set(0,0,5);hero.rotation.y=Math.PI;
hero.children.forEach(o=>{if(o.isMesh&&o.geometry?.type==='CylinderGeometry'&&o.geometry.parameters?.height===2.35)o.visible=false;});
const weaponHand=heroFallback.userData.hands?.[1]||heroFallback.userData.arms?.[1]||heroFallback.getObjectByName('right-arm')||hero;
const rigStaff=heroFallback.getObjectByName('ruyi-golden-staff');
const staff=rigStaff||new THREE.Group();
if(!staff.parent)weaponHand.add(staff);
staff.position.set(0,0,0);staff.rotation.set(.08,0,.08);staff.scale.set(1,rigStaff?2.8:1,1);staff.name='ruyi-golden-staff-grip';
if(!rigStaff){
 const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.105,.13,3.15,12),mat('#5b3928',.32,.55));staff.add(shaft);
 for(const y of [-1.48,1.48]){const cap=new THREE.Mesh(new THREE.ConeGeometry(.22,.55,8),gold);cap.position.y=y;cap.rotation.x=y<0?Math.PI:0;staff.add(cap);}
 for(const y of [-.92,.92]){const band=new THREE.Mesh(new THREE.TorusGeometry(.15,.045,8,20),ember);band.position.y=y;staff.add(band);}
}
staff.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
camera.position.set(0,16,13);camera.lookAt(0,0,0);
const mythicFlight=createMythicFlightArena({scene,camera,hero,watcher,watcherLight});
const mountainJourney=createMountainJourney({scene});
floor.visible=false;arena.visible=false;altar.visible=false;ring.visible=false;
mythicFlight.setCharacterModel('wukong',heroFallback);
let activeHeroAnim=createCharacterAnimController(heroFallback,[]),activeBossAnim=null;
const cleanupAnimDebug=attachAnimDebugHook(()=>({
  hero:{anim:activeHeroAnim,animations:[]},
  boss:{anim:activeBossAnim,animations:[]},
}));
const hudTeardown=[];
const showAnimDebug =
  import.meta.env.DEV ||
  new URLSearchParams(window.location.search).get('animDebug') === '1';

if (showAnimDebug) {
  attachTouchAnimDebugButton(document.body, hudTeardown);
}
const cameraRaycaster=new THREE.Raycaster();const cameraBlockers=[];
let enemies=[],boss=null,locked=null,started=false,phase='intro',health=100,maxHealth=100,focus=0,attack=null,dodge=0,invuln=0,combo=0,comboClock=0,elapsed=0,camYaw=0,camPitch=0,shake=0,finisherActive=false,fighterState='idle',hitStop=0,cutsceneLocked=false,heroStagger=0,arenaIntroCamera=0,essenceCount=0,stickLevel=0,staffReachBonus=0,staffDamageBonus=0,shockwaveBonus=0,encounterActive=false,bossStarted=false;
function spawnEnemy(b=false,x=0,z=-5){const mesh=b?waitingGod:new THREE.Group();mesh.name=b?'boss':'mountain-spirit-enemy';if(!b){mesh.add(warrior(false));mesh.scale.setScalar(1);enemyRoot.add(mesh);}mesh.position.set(x,0,z);mesh.visible=true;const e={mesh,boss:b,hp:b?520:88,max:b?520:88,mode:'approach',timer:1+Math.random(),hit:false,dead:false,phase:1};enemies.push(e);if(b){boss=e;}return e;}
const $=id=>document.getElementById(id);function message(t){$('message').textContent=t;}
function setSubtitleOverlay(el,line,opacity=1){if(!el)return;if(!line||opacity<=.01){el.style.opacity='0';el.style.pointerEvents='none';el.style.display='none';el.classList.remove('is-visible');return;}el.style.display='block';el.style.pointerEvents='none';el.style.opacity=String(THREE.MathUtils.clamp(opacity,0,1));el.textContent=line.text||'';el.classList.add('is-visible');}
const storyManager=createStoryManager({});
const subtitle=document.createElement('div');subtitle.id='story-subtitle';subtitle.setAttribute('role','status');subtitle.setAttribute('aria-live','polite');$('game').appendChild(subtitle);
const chapterAtBoot=storyManager.getChapter();
const cutsceneFSM=createCutsceneFSM({
 onLockInput(){cutsceneLocked=true;$('game').classList.add('cutscene-lock');},
 onUnlockInput(){cutsceneLocked=false;$('game').classList.remove('cutscene-lock');release();},
 onSubtitle(line){setSubtitleOverlay(subtitle,line,line?1:0);},
 onComplete(id){setSubtitleOverlay(subtitle,null,0);storyManager.setFlag(id+'_seen');mythicFlight.land();waitingGod.visible=true;arenaIntroCamera=2.4;camera.fov=54;camera.updateProjectionMatrix();phase='combat';$('game').classList.add('is-playing');$('phase').textContent='CHAPTER I · PROLOGUE';$('objective').textContent=storyManager.getChapter().title;},
 onSkip(id){setSubtitleOverlay(subtitle,null,0);storyManager.setFlag(id+'_seen');mythicFlight.land();camera.fov=54;camera.updateProjectionMatrix();phase='combat';$('game').classList.add('is-playing');$('phase').textContent='CHAPTER I · PROLOGUE';$('objective').textContent=storyManager.getChapter().title;}
});
const staffEchoFinisher=createStaffEchoFinisher(scene,{
 onBanner:message,
 onShake(value){shake=Math.max(shake,value);hitStop=.12;},
 onImpact(){if(boss&&!boss.dead){const impact=220*(1+shockwaveBonus);boss.hp=Math.max(0,boss.hp-impact);boss.mode='stagger';boss.timer=1.5;shake=Math.max(shake,.42);if(boss.hp<=0){boss.dead=true;boss.mode='defeated';mountainJourney.dropEssence(boss.mesh.position,5);activeBossAnim?.dispose?.();activeBossAnim=null;enemyRoot.remove(boss.mesh);if(!storyManager.getState().defeatedBosses.includes('cinder_warden')){storyManager.recordBossDefeat('cinder_warden');storyManager.addFavor(chapterAtBoot.deityId,1);}mythicFlight.setMood(DEITY_MOODS.FAVOR,1);}}},
 onComplete(){finisherActive=false;if(boss?.dead){phase='victory';$('objective').textContent='THE FIRST EMBER IS YOURS';$('phase').textContent='MYTHICAL GOD · DEFEATED';message('THE FORGE REMEMBERS');storyManager.setFlag('cinder_warden_finisher_complete');}else{phase='boss';message('THE SOVEREIGN REELS · PRESS THE ASSAULT');}}
});
function updateHud(){ $('health').style.width=(health/maxHealth*100)+'%';$('focus').style.width=focus+'%';$('essence-value').textContent=String(essenceCount);$('stick-level').textContent='STICK · '+stickLevel;$('upgrade-cost').textContent=essenceCount>=2?'UPGRADE READY':'2 ESSENCE';const e=locked&&!locked.dead?locked:enemies.find(x=>!x.dead);$('enemybar').style.display=e?'block':'none';if(e){$('enemyname').textContent=e.boss?'MYTHICAL GOD · EMBER SOVEREIGN':'MOUNTAIN SPIRIT';$('enemyhealth').style.width=(e.hp/e.max*100)+'%';}}
function acquire(){const live=enemies.filter(e=>!e.dead);if(!live.length)return null;return live.sort((a,b)=>hero.position.distanceTo(a.mesh.position)-hero.position.distanceTo(b.mesh.position))[0];}
function startAttack(heavy=false){if(!started||!['combat','boss'].includes(phase)||attack||dodge>0||heroStagger>0)return;fighterState='strike';activeHeroAnim?.play(ANIM_STATES.ATTACK,0.08);attack={t:0,duration:heavy?.78:.52,heavy,hit:false};combo=comboClock>0?Math.min(4,combo+1):1;comboClock=.9;message(heavy?'CHARGED CUT':'EMBER STRIKE');}
function damage(e,heavy){const reach=(heavy?4.2:3.45)+staffReachBonus;const d=hero.position.distanceTo(e.mesh.position);const dir=new THREE.Vector3(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));const to=e.mesh.position.clone().sub(hero.position).setY(0).normalize();if(d>reach||dir.dot(to)<-.15)return false;hitStop=Math.max(hitStop,.055);const dmg=(heavy?58:28)*(1+(combo-1)*.12)*(1+staffDamageBonus+(heavy?shockwaveBonus:0));e.hp=Math.max(0,e.hp-dmg);if(e.boss)activeBossAnim?.play(ANIM_STATES.HIT,0.05);e.mode='stagger';e.timer=heavy?.85:.5;e.mesh.position.add(to.multiplyScalar(heavy?.9:.42));focus=Math.min(100,focus+(heavy?19:11));shake=.13;if(e.hp<=0){e.dead=true;mountainJourney.dropEssence(e.mesh.position,e.boss?5:1);if(e.boss){activeBossAnim?.dispose?.();activeBossAnim=null;}enemyRoot.remove(e.mesh);if(e.boss&&!storyManager.getState().defeatedBosses.includes('cinder_warden')){storyManager.recordBossDefeat('cinder_warden');storyManager.addFavor(chapterAtBoot.deityId,1);}message(e.boss?'THE MYTHICAL GOD FALLS':'SPIRIT BROKEN');}else message(heavy?'HEAVY IMPACT':'HIT CONFIRMED');return true;}
function beginBoss(){if(bossStarted||boss||enemies.some(e=>!e.dead))return;bossStarted=true;storyManager.setFlag('cinder_warden_encounter_started');boss=spawnEnemy(true,0,-122);locked=boss;phase='boss';$('objective').textContent='ACT V · CLOUD ARENA DUEL';$('phase').textContent='MYTHICAL GOD · PHASE I';message('THE MYTHICAL GOD DESCENDS');}
function triggerMultiCloneCombo(){if(phase!=='boss'||!boss||boss.dead||focus<100||finisherActive)return;focus=0;attack=null;finisherActive=staffEchoFinisher.trigger({heroRig:hero,bossRig:boss.mesh,staff,originPos:hero.position.clone()});if(finisherActive){activeHeroAnim?.play(ANIM_STATES.SLAM,0.06);phase='finisher';message('RUYI ECHO · STAFF ASCENSION');}}function upgradeStick(){if(essenceCount<2){message('NEED 2 SPIRIT ESSENCE');return;}essenceCount-=2;stickLevel++;const path=(stickLevel-1)%3;if(path===0){staffReachBonus+=.65;message('RUYI EXTENSION · STAFF REACH +');}else if(path===1){staffDamageBonus+=.18;shockwaveBonus+=.22;message('GOLDEN CORE · IMPACT POWER +');}else{maxHealth+=15;health=Math.min(maxHealth,health+25);message('JADE HEART · VITALITY RESTORED');}updateHud();}
function action(name){if(cutsceneLocked||!canUseActionDuringStagger(name,heroStagger))return;if(name==='upgrade'){upgradeStick();return;}if(name==='special'){startFinisher();return;}if(name==='light')startAttack(false);if(name==='heavy')startAttack(true);if(name==='dodge'&&started&&['combat','boss'].includes(phase)&&dodge<=0){heroStagger=0;attack=null;combo=0;fighterState='dodge';activeHeroAnim?.play(ANIM_STATES.DODGE,0.04);dodge=.42;invuln=.34;const forward=new THREE.Vector3(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));hero.position.addScaledVector(forward,2.25);message('ASH STEP');}if(name==='lock'){locked=locked?null:acquire();message(locked?'TARGET LOCKED':'TARGET RELEASED');}}
function startFinisher(){return triggerMultiCloneCombo();}
document.querySelectorAll('[data-action]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();action(b.dataset.action);});});
let introStart=0;let stick={x:0,y:0};const keys=new Set();const journeyHud=document.createElement('div');journeyHud.id='journey-hud';journeyHud.innerHTML='<span>SPIRIT ESSENCE <b id="essence-value">0</b></span><span id="stick-level">STICK · 0</span><span id="upgrade-cost">2 ESSENCE</span>';document.getElementById('game').appendChild(journeyHud);const pad=$('stick'),knob=pad.firstElementChild;function stickMove(e){const r=pad.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),m=Math.min(1,len/43);stick.x=len?dx/len*m:0;stick.y=len?dy/len*m:0;knob.style.transform='translate('+stick.x*38+'px,'+stick.y*38+'px)';}pad.addEventListener('pointerdown',e=>{pad.setPointerCapture(e.pointerId);stickMove(e);});pad.addEventListener('pointermove',e=>{if(e.buttons)stickMove(e);});function release(){stick={x:0,y:0};knob.style.transform=''}pad.addEventListener('pointerup',release);pad.addEventListener('pointercancel',release);
const entranceUI=mountWukongEntranceUI($('game'),{onStart:()=>{
 started=true;phase='cinematic';introStart=elapsed;mythicFlight.start();message('THE WATCHING PEAKS AWAKEN');
 const chapter=storyManager.getChapter(),deity=DEITY_REGISTRY.find(d=>d.id===chapter.deityId)||DEITY_REGISTRY[0];
 cutsceneFSM.play({id:chapter.cutsceneId,duration:5.8,introDuration:.55,outroDuration:.5,subtitles:[{at:.15,text:deity.name+' · '+deity.tradition+'\n'+deity.teaching}],onTick(progress,time,dt,state){mythicFlight.update(progress,time);const remaining=5.8-time;const fade=state===CUTSCENE_STATES.TRANSITION?Math.min(1,Math.max(0,remaining/.5)):1;if(subtitle.textContent)setSubtitleOverlay(subtitle,{text:subtitle.textContent},fade);}});
}});
function resize(){const w=Math.max(1,Math.round(window.visualViewport?.width||document.documentElement.clientWidth||innerWidth));const h=Math.max(1,Math.round(window.visualViewport?.height||document.documentElement.clientHeight||innerHeight));camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.setSize(w,h,false);canvas.style.width='100%';canvas.style.height='100%';}addEventListener('resize',resize,{passive:true});addEventListener('orientationchange',resize,{passive:true});window.visualViewport?.addEventListener('resize',resize,{passive:true});resize();
const clock=new THREE.Clock();function loop(){requestAnimationFrame(loop);const rawDt=Math.min(clock.getDelta(),.04);const dt=hitStop>0?0:rawDt;hitStop=Math.max(0,hitStop-rawDt);elapsed+=rawDt;const t=elapsed;
const picked=mountainJourney.update(dt,hero.position,t);if(picked){essenceCount+=picked;message('SPIRIT ESSENCE +'+picked);updateHud();}
activeHeroAnim?.update(dt);activeBossAnim?.update(dt);
if(started){if(phase==='cinematic'){cutsceneFSM.update(rawDt);}
if(phase==='combat'||phase==='boss'||phase==='finisher'){
heroStagger=tickHeroStagger(heroStagger,dt);
const forward=new THREE.Vector3(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));const right=new THREE.Vector3(forward.z,0,-forward.x);const keyX=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),keyY=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0);const input=cutsceneLocked||phase==='finisher'||heroStagger>0?new THREE.Vector3():right.clone().multiplyScalar(THREE.MathUtils.clamp(stick.x+keyX,-1,1)).add(forward.clone().multiplyScalar(THREE.MathUtils.clamp(-stick.y+keyY,-1,1)));if(input.lengthSq()>.01){input.normalize();hero.rotation.y=Math.atan2(input.x,input.z);hero.position.addScaledVector(input,dt*4.6);}
if(!cutsceneLocked&&locked&&!locked.dead&&Math.hypot(stick.x,stick.y,keyX,keyY)<.12&&phase!=='finisher'){const dx=locked.mesh.position.x-hero.position.x,dz=locked.mesh.position.z-hero.position.z;const wanted=Math.atan2(dx,dz);hero.rotation.y+=Math.atan2(Math.sin(wanted-hero.rotation.y),Math.cos(wanted-hero.rotation.y))*Math.min(1,dt*2.8);}
if(finisherActive){staffEchoFinisher.update(dt);}
if(attack){attack.t+=dt;if(attack.t>.18&&attack.t<attack.duration*.72&&!attack.hit){attack.hit=true;const target=locked&&!locked.dead?locked:acquire();if(target)damage(target,attack.heavy);}if(attack.t>=attack.duration)attack=null;}
if(dodge>0){dodge=Math.max(0,dodge-dt);fighterState='dodge';}else if(heroStagger>0){fighterState='hit';}else if(!attack)fighterState=input.lengthSq()>.01?'move':'idle';
if(phase!=='finisher'&&!attack&&dodge<=0&&heroStagger<=0)activeHeroAnim?.play(input.lengthSq()>.01?ANIM_STATES.RUN:ANIM_STATES.IDLE,0.14);if(invuln>0)invuln-=dt;if(comboClock>0)comboClock-=dt;else combo=0;
for(const e of enemies){if(e.dead||phase==='finisher')continue;const v=hero.position.clone().sub(e.mesh.position);v.y=0;const dist=v.length();e.mesh.rotation.y=Math.atan2(v.x,v.z);e.timer-=dt;
if(e.mode==='stagger'){if(e.timer<=0)e.mode='approach';}
else if(e.mode==='approach'){if(dist>2.5)e.mesh.position.addScaledVector(v.normalize(),dt*(e.boss?1.35:1.65));else{e.mode='windup';e.timer=e.boss?1.15:.82;message(e.boss?'WARDEN · CRUSHING TELL':'SENTINEL · ATTACK TELL');}}
else if(e.mode==='windup'&&e.timer<=0){e.mode='strike';e.timer=.24;}
else if(e.mode==='strike'){if(e.timer<=0){if(dist<3.15&&invuln<=0){health=Math.max(0,health-(e.boss?23:12));heroStagger=.42;attack=null;combo=0;fighterState='hit';activeHeroAnim?.play(ANIM_STATES.HIT,0.05);message('YOU ARE STRUCK');}else if(dist<3.15&&invuln>0){focus=Math.min(100,focus+16);message('PERFECT ASH STEP · FOCUS +');}e.mode='recover';e.timer=e.boss?.95:.7;}}
else if(e.mode==='recover'&&e.timer<=0)e.mode='approach';
if(e.boss&&e.hp<e.max*.66&&e.phase===1){e.phase=2;$('phase').textContent='CELESTIAL GOD · PHASE II';message('THE SOVEREIGN IGNITES');e.mesh.scale.setScalar(1.12);}
if(e.boss&&e.hp<e.max*.33&&e.phase===2){e.phase=3;$('phase').textContent='CELESTIAL GOD · PHASE III';message('THE HEAVENS BREAK OPEN');}
}
if(health<=0){phase='down';message('FALLEN · REPLAY THE CLOUD FLIGHT');started=false;entranceUI?.show?.();}
if(!encounterActive&&phase==='combat'&&mountainJourney.hasMoreEncounters()){const next=mountainJourney.checkEncounter(hero.position);if(next){encounterActive=true;locked=null;$('objective').textContent=next.title+' · '+next.objective;$('phase').textContent=next.title;message(next.id==='pine_ambush'?'THE PINES MOVE · AMBUSH!':next.id==='spirit_ravine'?'THE SPIRITS RISE FROM THE MIST':'WARDENS BLOCK THE SKYWARD GATE');for(let i=0;i<next.count;i++){const side=i%2?1:-1;spawnEnemy(false,side*(2.4+Math.floor(i/2)*1.8),next.z+(Math.floor(i/2)*3));}}}if(encounterActive&&enemies.filter(e=>!e.boss&&!e.dead).length===0){encounterActive=false;const last=mountainJourney.completeEncounter();locked=null;message(last?'THE CLOUD ARENA OPENS':'ESSENCE CLAIMED · FOLLOW THE GOLDEN PATH');$('objective').textContent=last?'ASCEND TO THE CLOUD ARENA':'FOLLOW THE MOUNTAIN WAY';}if(mountainJourney.isJourneyComplete()&&!bossStarted&&hero.position.z<-108)beginBoss();
if(phase==='boss'&&boss&&!boss.dead&&boss.hp<boss.max*.66)mythicFlight.setMood(DEITY_MOODS.JUDGMENT,.8);if(phase==='boss'&&boss&&!boss.dead&&boss.hp<boss.max*.33)mythicFlight.setMood(DEITY_MOODS.WRATH,1);
if(boss?.dead){phase='victory';$('objective').textContent='THE FIRST EMBER IS YOURS';message('VICTORY · THE FORGE REMEMBERS');}
updateHud();
}
}
if(!started){const orbit=t*.105;camera.position.set(Math.sin(orbit)*24,12+Math.sin(orbit*.7)*1.8,18+Math.cos(orbit)*24);camera.lookAt(0,20,-34);}
if(phase!=='cinematic')mythicFlight.update(1,t);watcher.rotation.y=Math.sin(t*.13)*.08;const breath=1+Math.sin(t*.72)*.018;watcher.scale.setScalar(5.2*breath);mythicFlight.updateMood(t);gazeBeams.rotation.y=Math.sin(t*.22)*.22;gazeBeams.position.x=Math.sin(t*.17)*1.2;halo.rotation.z=t*.08;const focusTarget=locked&&!locked.dead?locked.mesh.position:hero.position;if(started&&phase!=='finisher'){if(phase!=='cinematic'){if(arenaIntroCamera>0){arenaIntroCamera=Math.max(0,arenaIntroCamera-dt);camera.position.lerp(new THREE.Vector3(9.5,8.6,14),1-Math.exp(-dt*1.8));camera.lookAt(0,1.4,-3);}else{const forward=new THREE.Vector3(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));const desired=new THREE.Vector3(hero.position.x-forward.x*8.2,hero.position.y+3.8,hero.position.z-forward.z*8.2);const cameraEnemy=locked&&!locked.dead?locked:(phase==='boss'&&boss&&!boss.dead?boss:acquire());const look=new THREE.Vector3(hero.position.x+forward.x*1.5,1.5,hero.position.z+forward.z*1.5);if(cameraEnemy){const targetLook=new THREE.Vector3(cameraEnemy.mesh.position.x,1.65,cameraEnemy.mesh.position.z);look.lerp(targetLook,.28);}cameraRaycaster.set(look,desired.clone().sub(look).normalize());cameraRaycaster.far=desired.distanceTo(look);const hits=cameraRaycaster.intersectObjects(arena.children,true);if(hits.length){const safe=Math.max(4.8,hits[0].distance-.9);desired.copy(look).add(cameraRaycaster.ray.direction.clone().multiplyScalar(safe));}camera.position.lerp(desired,1-Math.exp(-dt*6));camera.lookAt(look);}}}if(started&&phase!=='finisher'){hero.rotation.x=THREE.MathUtils.clamp(hero.rotation.x*.7,-.18,.18);hero.rotation.z=THREE.MathUtils.clamp(hero.rotation.z*.7,-.18,.18);hero.position.y=0;for(const enemy of enemies){if(!enemy.dead){enemy.mesh.rotation.x=THREE.MathUtils.clamp(enemy.mesh.rotation.x*.7,-.18,.18);enemy.mesh.rotation.z=THREE.MathUtils.clamp(enemy.mesh.rotation.z*.7,-.18,.18);enemy.mesh.position.y=0;}}}else if(started&&phase==='finisher'){for(const enemy of enemies){if(!enemy.dead){enemy.mesh.rotation.x=THREE.MathUtils.clamp(enemy.mesh.rotation.x*.7,-.18,.18);enemy.mesh.rotation.z=THREE.MathUtils.clamp(enemy.mesh.rotation.z*.7,-.18,.18);enemy.mesh.position.y=0;}}}
if(shake>0){camera.position.x+=(Math.random()-.5)*shake;camera.position.y+=(Math.random()-.5)*shake;shake=Math.max(0,shake-dt);}
for(let i=0;i<12;i++){const x=(i*13.7+t*.12)%32-16;const y=1.2+Math.sin(t+i)*.65;const z=-((i*7.1)%22);/* embers are represented by arena glow and light, kept lightweight on mobile */void x;void y;void z;}
renderer.render(scene,camera);}
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k==='escape'&&cutsceneFSM.isBlocking()){cutsceneFSM.skip();return;}if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k))keys.add(k);if(k==='j')action('light');if(k==='k')action('heavy');if(k===' ')action('dodge');if(k==='e')action('upgrade');if(k==='l')action('lock');});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('pagehide',()=>{cutsceneFSM.skip();hudTeardown.forEach(fn=>fn());hudTeardown.length=0;cleanupAnimDebug();activeHeroAnim?.dispose?.();activeBossAnim?.dispose?.();mythicFlight.dispose();mountainJourney.dispose();staffEchoFinisher.dispose();});
loop();updateHud();
