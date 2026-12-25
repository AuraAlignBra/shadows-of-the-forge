import * as THREE from 'three';
import { createCombatEnhancements, WhiteCladBoss, ElderJinchiBoss } from './combat-enhancements.js';
import { stepEncounter, ENCOUNTER_EVENT } from './systems/encounter-director.js';
import { createWorldRuntime } from './systems/world-runtime.js';
import './action.css';
import { mountWukongEntranceUI } from './wukong-entry.js';
import { loadCharacterAsset } from './model-manifest.js';
import { DEITY_REGISTRY, DEITY_MOODS } from './deity-registry.js';
import { createCutsceneFSM, CUTSCENE_STATES } from './cutscene-fsm.js';
import { createStoryManager } from './story-manager.js';
import { createStaffEchoFinisher } from './staff-echo-finisher.js';
import { createMythicFlightArena } from './mythic-flight-arena.js';
import { clampToArena } from './arena-bounds.js';
import { ANIM_STATES, createCharacterAnimController } from './anim-controller.js';
import { applyChapterBossLook } from './chapter-boss-look.js';
import { attachAnimDebugHook } from './anim-debug-hook.js';
import { attachTouchAnimDebugButton } from './touch-anim-debug-button.js';
const canvas=document.querySelector('#world');
if(!canvas) throw new Error('SHADOWS: #world canvas missing from action.html');

const isMobile =
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  navigator.maxTouchPoints > 1;
const urlParams = new URLSearchParams(window.location.search);
const DEBUG = urlParams.get('debug') === '1';
let LITE_MODE =
  urlParams.has('lite') || (isMobile && !urlParams.has('full'));

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    alpha:false,
    powerPreference:'high-performance'
  });
} catch (error) {
  const failure = document.createElement('section');
  failure.id = 'shadows-webgl-failure';
  failure.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:#080a0d;color:#f4e7d1;font:16px/1.5 system-ui,sans-serif;text-align:center';
  failure.innerHTML = '<div style="max-width:560px"><h1>SHADOWS cannot start its 3D renderer</h1><p>This browser could not create a WebGL 2 graphics context. Try a browser with hardware acceleration enabled, close other 3D tabs, and reload.</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere;color:#ffb8a0"></pre></div>';
  failure.querySelector('pre').textContent = error?.message || String(error);
  document.body.append(failure);
  console.error('[SHADOWS WEBGL INITIALIZATION]', error);
  throw error;
}
renderer.setClearColor(0x101820,1);
renderer.autoClear=true;
renderer.sortObjects=true;
renderer.debug.checkShaderErrors=!isMobile;
renderer.setPixelRatio(
  isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 2)
);
renderer.shadowMap.enabled = !isMobile && !LITE_MODE;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping = isMobile
  ? THREE.NoToneMapping
  : THREE.ACESFilmicToneMapping;

function disposeObjectTree(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    const objectMaterials = Array.isArray(object.material)
      ? object.material
      : [object.material];

    for (const material of objectMaterials) {
      if (!material) continue;
      materials.add(material);

      for (const value of Object.values(material)) {
        if (value?.isTexture) textures.add(value);
      }
      if (material.uniforms) {
        for (const uniform of Object.values(material.uniforms)) {
          const value = uniform?.value;
          if (value?.isTexture) textures.add(value);
          else if (Array.isArray(value)) {
            for (const item of value) {
              if (item?.isTexture) textures.add(item);
            }
          }
        }
      }
    }
  });

  root.parent?.remove(root);
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}
function removeAndDispose(root) {
  if (root) disposeObjectTree(root);
}
const scene=new THREE.Scene();scene.background=new THREE.Color('#101820');scene.fog=null;
const camera=new THREE.PerspectiveCamera(54,Math.max(1,innerWidth)/Math.max(1,innerHeight),.1,1200);
scene.add(new THREE.HemisphereLight('#c6d7e8','#38251d',1.8));
const rim=(!isMobile&&!LITE_MODE)?new THREE.DirectionalLight('#9bc9d8',3.0):null;if(rim){rim.position.set(9,8,-12);scene.add(rim);}
const sun=new THREE.DirectionalLight('#ffe0b8',4.2);sun.position.set(-8,14,5);sun.castShadow=!isMobile&&!LITE_MODE;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
const fill=new THREE.PointLight('#d35d32',isMobile||LITE_MODE?0:85,58);fill.position.set(0,4,1);if(!isMobile&&!LITE_MODE)scene.add(fill);
const mat=(c,r=.75,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const stone=mat('#373238'),dark=mat('#17171c'),gold=mat('#bd8750',.3,.7),skin=mat('#a66d4c'),cloth=mat('#283a40'),ember=new THREE.MeshStandardMaterial({color:'#ff8a43',emissive:'#ff4c1c',emissiveIntensity:2});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(180,180),new THREE.MeshBasicMaterial({color:0x34363a,side:THREE.DoubleSide}));floor.name='visible-arena-ground';floor.rotation.x=-Math.PI/2;floor.position.y=-.035;floor.receiveShadow=!isMobile&&!LITE_MODE;scene.add(floor);
scene.fog=new THREE.FogExp2(0x101820,isMobile?0.0045:0.0032);
const worldRuntime=createWorldRuntime(THREE,scene,{mobile:isMobile||LITE_MODE});
// Readable mountain skyline and arena approach: MeshBasicMaterial keeps the world visible
// even if Android WebView drops a light/shadow shader during context startup.
const skyline=new THREE.Group();skyline.name='render-safe-mountain-silhouette';scene.add(skyline);
for(let i=0;i<11;i++){const h=17+(i%4)*5,w=7+(i%3)*2;const peak=new THREE.Mesh(new THREE.ConeGeometry(w,h,7),new THREE.MeshBasicMaterial({color:i%2?0x39494d:0x293b42}));peak.position.set((i-5)*12,h*.48,-47-(i%3)*5);peak.rotation.y=i*.31;skyline.add(peak);}
const arenaDisc=new THREE.Mesh(new THREE.CylinderGeometry(10.5,11.5,.32,48),new THREE.MeshBasicMaterial({color:0x77736a}));arenaDisc.name='visible-jade-arena-disc';arenaDisc.position.set(0,.12,-11);arenaDisc.receiveShadow=true;scene.add(arenaDisc);
const arenaTrim=new THREE.Mesh(new THREE.TorusGeometry(10.1,.13,8,72),new THREE.MeshBasicMaterial({color:0xd1a45f}));arenaTrim.rotation.x=Math.PI/2;arenaTrim.position.set(0,.31,-11);scene.add(arenaTrim);
const arena=new THREE.Group();scene.add(arena);
for(let i=0;i<16;i++){const a=i*Math.PI/8,r=15;const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.48,.72,7,8),stone);pillar.position.set(Math.cos(a)*r,3.5,Math.sin(a)*r);pillar.castShadow=true;arena.add(pillar);const cap=new THREE.Mesh(new THREE.BoxGeometry(1.7,.35,1.7),gold);cap.position.set(pillar.position.x,7,pillar.position.z);arena.add(cap);}
for(let i=0;i<36;i++){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.35+Math.random()*.55,0),i%3?stone:dark);const a=Math.random()*Math.PI*2,r=7+Math.random()*12;rock.position.set(Math.cos(a)*r,.15,Math.sin(a)*r);rock.rotation.set(Math.random(),Math.random(),Math.random());rock.castShadow=true;arena.add(rock);}
const watcher=new THREE.Group();scene.add(watcher);watcher.position.set(0,42,-72);watcher.scale.setScalar(5.2);const wb=new THREE.Mesh(new THREE.SphereGeometry(5,24,18),mat('#17131b',.4,.25));wb.scale.set(1.25,1.5,.55);watcher.add(wb);const wc=new THREE.Mesh(new THREE.ConeGeometry(6,5,8),mat('#29202a',.38,.45));wc.position.y=5;watcher.add(wc);for(const s of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.48,16,12),new THREE.MeshStandardMaterial({color:'#ff713b',emissive:'#ff3b1f',emissiveIntensity:.45,roughness:.25}));eye.position.set(s*2,1,2.2);watcher.add(eye);const horn=new THREE.Mesh(new THREE.ConeGeometry(.75,5,7),gold);horn.position.set(s*4,4,0);horn.rotation.z=s*.42;watcher.add(horn);}const halo=new THREE.Mesh(new THREE.TorusGeometry(6.3,.14,8,64),gold);halo.position.y=1.5;watcher.add(halo);const watcherLight=new THREE.PointLight('#e14d29',isMobile||LITE_MODE?0:75,32);watcherLight.position.set(0,1,4);if(!isMobile&&!LITE_MODE)watcher.add(watcherLight);const gazeBeams=new THREE.Group();gazeBeams.name='colossus-gaze-beams';watcher.add(gazeBeams);if(!isMobile&&!LITE_MODE){for(let i=0;i<2;i++){const beam=new THREE.Mesh(new THREE.ConeGeometry(2.6,20,18,1,true),new THREE.MeshBasicMaterial({color:'#e56a42',transparent:true,opacity:.055,depthWrite:false,side:THREE.DoubleSide}));beam.position.set(i?2:-2,-8,7);beam.rotation.x=-.28;gazeBeams.add(beam);}}else{gazeBeams.visible=false;}const altar=new THREE.Mesh(new THREE.CylinderGeometry(2.5,3.2,.8,12),dark);altar.position.set(0,.4,-11);scene.add(altar);const ring=new THREE.Mesh(new THREE.TorusGeometry(2.2,.07,10,80),gold);ring.rotation.x=Math.PI/2;ring.position.set(0,.9,-11);scene.add(ring);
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
function warrior(isBoss=false){if(isBoss)return celestialGod();const root=new THREE.Group(),torso=new THREE.Mesh(new THREE.CapsuleGeometry(isBoss?.62:.38,isBoss?1.1:.65,5,10),isBoss?dark:cloth);torso.position.y=isBoss?1.65:1.15;root.add(torso);const head=new THREE.Mesh(new THREE.SphereGeometry(isBoss?.42:.27,16,12),skin);head.position.y=isBoss?2.55:2;root.add(head);const helm=new THREE.Mesh(new THREE.ConeGeometry(isBoss?.48:.31,.75,8),gold);helm.position.y=isBoss?2.95:2.25;root.add(helm);for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(isBoss?.19:.12,.7,4,8),dark);arm.position.set(side*(isBoss?.72:.48),1.6,.05);arm.rotation.z=side*.25;root.add(arm);const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.16,.72,4,8),dark);leg.position.set(side*.22,.48,0);root.add(leg);}const blade=new THREE.Mesh(new THREE.CylinderGeometry(.075,.095,isBoss?3.1:2.35,10),gold);blade.position.set(.72,1.25,.25);blade.rotation.z=-.24;root.add(blade);const aura=new THREE.PointLight(isBoss?'#d94b27':'#d58b4e',isMobile||LITE_MODE?0:(isBoss?18:5),5);aura.position.y=1.7;if(!isMobile&&!LITE_MODE)root.add(aura);root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return normalizeCharacterModel(root,isBoss?3.5:2.0,0);}
const waitingGod=new THREE.Group();waitingGod.name='boss';waitingGod.position.set(0,0,-10);waitingGod.rotation.y=0;waitingGod.visible=false;scene.add(waitingGod);
const hero=new THREE.Group();hero.name='wukong';scene.add(hero);hero.position.set(0,0,5);hero.rotation.y=Math.PI;
const staff=new THREE.Group();staff.position.set(.34,.78,.12);staff.rotation.set(.08,0,.08);staff.name='ruyi-golden-staff-grip';
const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.105,.13,3.15,12),mat('#5b3928',.32,.55));staff.add(shaft);
for(const y of [-1.48,1.48]){const cap=new THREE.Mesh(new THREE.ConeGeometry(.22,.55,8),gold);cap.position.y=y;cap.rotation.x=y<0?Math.PI:0;staff.add(cap);}
for(const y of [-.92,.92]){const band=new THREE.Mesh(new THREE.TorusGeometry(.15,.045,8,20),ember);band.position.y=y;staff.add(band);}
staff.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
camera.position.set(0,13,25);camera.lookAt(0,2,-10);
const mythicFlight=createMythicFlightArena({scene,camera,hero,watcher,watcherLight});
if(isMobile||LITE_MODE)trimMobileOverdrawLayers(scene);
floor.visible=true;arena.visible=true;altar.visible=true;ring.visible=true;
let activeHeroAnim=null,activeBossAnim=null,bossAnimations=[],bossAnimDisposed=false,nextChapterAvailable=false,lastDefeatedChapterId='ch1_pantheon',restoreBossLook=()=>{},modelsReady={wukong:false,cinderWarden:false};
let heroAssetGroup=null,bossAssetGroup=null;
let animationFrame=0,contextLost=false,loopFault=null;
let liteBudgetApplied=false;
const clock=new THREE.Clock();

const auditOverlay=document.createElement('pre');
auditOverlay.id='shadows-mobile-audit';
Object.assign(auditOverlay.style,{
 position:'fixed',left:'6px',top:'6px',zIndex:'99999',
 maxWidth:'96vw',maxHeight:'45vh',overflow:'auto',margin:'0',padding:'8px',
 background:'rgba(0,0,0,.88)',color:'#aaffaa',
 border:'1px solid #77aa77',font:'9px/1.4 monospace',
 whiteSpace:'pre-wrap',pointerEvents:'none',
 display:(isMobile||DEBUG)?'block':'none'
});
document.body.appendChild(auditOverlay);

const auditState={
 startedAt:performance.now(),lastFrame:0,lastFPSUpdate:performance.now(),
 frames:0,fps:0,lastAction:'APPLICATION START',
 lastActionAt:new Date().toISOString(),lastEvent:'NONE',
 contextLost:false,models:{wukong:'WAITING',cinderWarden:'WAITING'}
};

function auditNote(actionName){
 auditState.lastAction=String(actionName);
 auditState.lastActionAt=new Date().toISOString();
}
function auditModel(slot,state){
 auditState.models[slot]=String(state);
 auditNote('MODEL '+slot+': '+state);
}
function auditSnapshot(reason='PERIODIC'){
 let gpu='UNAVAILABLE';
 try{
  const gl=renderer.getContext();
  const extension=gl.getExtension('WEBGL_debug_renderer_info');
  gpu=extension
   ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)
   : gl.getParameter(gl.RENDERER);
 }catch(error){gpu='GPU QUERY FAILED: '+error.message;}

 const memory=performance.memory?{
  usedMB:(performance.memory.usedJSHeapSize/1048576).toFixed(1),
  totalMB:(performance.memory.totalJSHeapSize/1048576).toFixed(1),
  limitMB:(performance.memory.jsHeapSizeLimit/1048576).toFixed(1)
 }:'NOT EXPOSED BY WEBVIEW';

 const snapshot={
  reason,timestamp:new Date().toISOString(),
  uptimeSeconds:((performance.now()-auditState.startedAt)/1000).toFixed(1),
  fps:auditState.fps,
  gpu,
  tris:renderer.info.render.triangles,
  calls:renderer.info.render.calls,
  geos:renderer.info.memory.geometries,
  tex:renderer.info.memory.textures,
  triangles:renderer.info.render.triangles,
  geometries:renderer.info.memory.geometries,
  textures:renderer.info.memory.textures,
  pixelRatio:renderer.getPixelRatio(),
  shadowMapEnabled:renderer.shadowMap.enabled,
  toneMapping:renderer.toneMapping,
  models:auditState.models,
  contextLost:auditState.contextLost,
  lastEvent:auditState.lastEvent,
  lastAction:auditState.lastAction,
  lastActionAt:auditState.lastActionAt,
  memory
 };
 auditOverlay.textContent=JSON.stringify(snapshot,null,2);
 console.warn('[SHADOWS AUDIT SNAPSHOT]',snapshot);
 return snapshot;
}
function trimMobileOverdrawLayers(root){
 if(!root)return;
 root.traverse(object=>{
  if(/cloud|mist|gaze.?beam/i.test(object.name||''))object.visible=false;
 });
}
function enforceMobileRendererBudget(){
 if(!isMobile||liteBudgetApplied)return;
 const info=renderer.info;
 if(info.render.triangles<=120000&&info.memory.textures<=16&&info.memory.geometries<=80)return;
 liteBudgetApplied=true;
 LITE_MODE=true;
 renderer.shadowMap.enabled=false;
 renderer.setPixelRatio(1);
 sun.castShadow=false;
 if(rim)scene.remove(rim);
 if(fill.parent)scene.remove(fill);
 if(watcherLight.parent)watcher.remove(watcherLight);
 disposeObjectTree(gazeBeams);
 gazeBeams.visible=false;
 disposeObjectTree(arena);
 arena.visible=false;
 disposeObjectTree(skyline);
 skyline.visible=false;
 trimMobileOverdrawLayers(scene);
 auditState.lastEvent='MOBILE GPU BUDGET EXCEEDED · LITE MODE';
 auditNote('FORCED LITE MODE');
 auditSnapshot('MOBILE GPU BUDGET EXCEEDED');
}
function auditFrame(time){
 if(auditState.lastFrame>0){
  const gap=time-auditState.lastFrame;
  if(gap>2000){
   auditState.lastEvent='RAF STALL: '+(gap/1000).toFixed(2)+' seconds';
   console.error('[SHADOWS] RAF STALL',auditState.lastEvent);
   auditSnapshot('ANIMATION FRAME STALL');
  }
 }
 auditState.lastFrame=time;
 auditState.frames++;
 if(time-auditState.lastFPSUpdate>=1000){
  auditState.fps=Math.round(
   auditState.frames*1000/(time-auditState.lastFPSUpdate||1)
  );
  auditState.frames=0;
  auditState.lastFPSUpdate=time;
  auditSnapshot('ONE SECOND SAMPLE');
 }
}
window.__SHADOWS_AUDIT__={
 note:auditNote,model:auditModel,snapshot:auditSnapshot
};

// Keep build/model diagnostics out of the normal player HUD. Enable them explicitly with ?debug=1.
const debugUI=DEBUG;
if(debugUI){
 const buildNumber=import.meta.env.VITE_BUILD_NUMBER||'LOCAL';
 const buildTimestamp=import.meta.env.VITE_BUILD_TIMESTAMP||new Date().toISOString();
 const modelDebug=document.createElement('aside');
 modelDebug.id='shadows-build-debug';
 modelDebug.setAttribute('role','status');
 modelDebug.setAttribute('aria-live','polite');
 modelDebug.innerHTML='<b>SHADOWS BUILD #'+buildNumber+'</b><small>'+buildTimestamp+'</small><div id="debug-wukong">WUKONG: WAITING</div><div id="debug-boss">BOSS: WAITING</div><pre id="debug-error" hidden></pre>';
 document.querySelector('#game').appendChild(modelDebug);
}
const setModelDebug=({slot,state,path,error})=>{
 auditModel(slot,state);
 const line=document.getElementById(slot==='wukong'?'debug-wukong':'debug-boss');
 if(line)line.textContent=(slot==='wukong'?'WUKONG: ':'BOSS: ')+(state==='LOADED'?'LOADED: '+path:state==='ERROR/FALLBACK'?'ERROR/FALLBACK: '+path:'LOADING: '+path);
 if(error){const detail=document.getElementById('debug-error');if(detail){detail.hidden=false;detail.textContent=slot+' '+path+'\\n'+error;}console.error('[SHADOWS MODEL DEBUG]',slot,path,error);}
};
const modelLoadTasks = [
  loadCharacterAsset('wukong', setModelDebug, {isMobile,LITE_MODE}).then(asset => {
    heroAssetGroup=asset.group;
    asset.group.add(staff);
    hero.add(asset.group);
    mythicFlight.setCharacterModel('wukong', asset.group);
    activeHeroAnim?.dispose?.();
    activeHeroAnim = asset.anim;
    modelsReady.wukong = true;
  }).catch(error => {
    setModelDebug({ slot: 'wukong', state: 'ERROR', path: './models/wukong.gltf', error: error?.message || String(error) });
    message('WUKONG MODEL FAILED TO LOAD · RELOAD AFTER RESTORING THE GLTF');
    console.error('[SHADOWS] Required Wukong GLTF failed', error);
  }),
  loadCharacterAsset('cinderWarden', setModelDebug, {isMobile,LITE_MODE}).then(asset => {
    bossAssetGroup=asset.group;
    waitingGod.add(asset.group);
    activeBossAnim?.dispose?.();
    bossAnimations=asset.animations||[];
    activeBossAnim = asset.anim;
    bossAnimDisposed=false;
    if(boss&&!boss.dead){restoreBossLook();restoreBossLook=applyChapterBossLook(THREE,bossAssetGroup,storyManager.getChapter().id);}
    modelsReady.cinderWarden = true;
    if (boss && !boss.dead) {
      whiteClad?.dispose();
      jinchi?.dispose();
      whiteClad = new WhiteCladBoss(waitingGod);
      jinchi = new ElderJinchiBoss(waitingGod);
    }
  }).catch(error => {
    setModelDebug({ slot: 'cinderWarden', state: 'ERROR', path: './models/cinder-warden.gltf', error: error?.message || String(error) });
    message('WARDEN MODEL FAILED TO LOAD · REQUIRED GLTF MISSING');
    console.error('[SHADOWS] Required Cinder Warden GLTF failed', error);
  }),
];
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
const frameForward=new THREE.Vector3(),frameRight=new THREE.Vector3(),frameInput=new THREE.Vector3(),frameEnemyVector=new THREE.Vector3(),frameDesired=new THREE.Vector3(),frameLook=new THREE.Vector3(),frameTargetLook=new THREE.Vector3(),frameRayDirection=new THREE.Vector3(),frameCameraOffset=new THREE.Vector3(),frameCameraPreset=new THREE.Vector3(9.5,8.6,14),cameraHits=[];
let enemies=[],boss=null,locked=null,started=false,phase='intro',health=100,focus=0,attack=null,dodge=0,invuln=0,combo=0,comboClock=0,elapsed=0,camYaw=0,camPitch=0,shake=0,finisherActive=false,fighterState='idle',hitStop=0,cutsceneLocked=false,heroStagger=0,arenaIntroCamera=0,whiteClad=null,jinchi=null,pillarStance=0,shockwaveCooldown=0;
const waterWaves=[];
const tuning={moveSpeed:4.6,dodgeDistance:2.25,attackDamage:1,enemyAggression:1,bossHealth:1,cameraDistance:8.2,particleDensity:1};
let activeBiome='',hintRefreshClock=0,lastHintText='';
const $=id=>document.getElementById(id);function message(t){$('message').textContent=t;}
const combatFX=createCombatEnhancements({scene,camera,hero,game:$('game'),onDamage(amount){if(invuln>0||phase==='finisher')return;health=Math.max(0,health-amount);invuln=.55;heroStagger=.28;fighterState='stagger';activeHeroAnim?.play(ANIM_STATES.HIT,0.05);combatFX.damageFlash();message('WATER-BLADE SHOCKWAVE · ASH STEP');}});
let hudSaveCache=combatFX.getSave(),lastHudSaveRefresh=-1;
const savedCheckpoint=combatFX.getSave().checkpoint;const savedPoint=worldRuntime.pointByName.get(savedCheckpoint);if(savedPoint)hero.position.set(savedPoint.position.x,0,savedPoint.position.z+2.4);
function spawnEnemy(b=false,x=0,z=-5){const mesh=b?waitingGod:new THREE.Group();const chapter=b?storyManager.getChapter():null;mesh.name=b?'boss':'ash-sentinel-rig-slot';if(!b){mesh.add(warrior(false));mesh.scale.setScalar(1);scene.add(mesh);}else{if(!mesh.parent)scene.add(mesh);mesh.scale.setScalar(1);if(bossAnimDisposed){activeBossAnim=createCharacterAnimController(bossAssetGroup||mesh,bossAnimations);bossAnimDisposed=false;}restoreBossLook();restoreBossLook=applyChapterBossLook(THREE,bossAssetGroup||mesh,chapter.id);}mesh.position.set(x,0,z);mesh.rotation.set(0,0,0);mesh.visible=true;const rank=chapter?.id==='ch3_lineage'?3:chapter?.id==='ch2_covenant'?2:1;const max=b?Math.round(520*tuning.bossHealth*(1+(rank-1)*.22)):115;const e={mesh,boss:b,hp:max,max,mode:'approach',timer:1+Math.random(),hit:false,dead:false,phase:1,attackIndex:0,windupScale:(1/Math.max(.5,tuning.enemyAggression))*(b?1-(rank-1)*.1:1)};enemies.push(e);if(b){boss=e;whiteClad=new WhiteCladBoss(mesh);jinchi=new ElderJinchiBoss(mesh);}return e;}
function mountDeveloperPanel(){
 if(!DEBUG)return;
 const panel=document.createElement('aside');panel.id='shadows-dev-panel';
 panel.innerHTML='<b>SHADOWS · LIVE TUNING</b><button type="button" data-quality>QUALITY: AUTO</button>'+
 [['moveSpeed','Movement speed',2,8,.1],['dodgeDistance','Dodge distance',1,4,.1],['attackDamage','Attack damage',.5,2,.05],['enemyAggression','Enemy aggression',.5,2,.05],['bossHealth','Boss health',.5,2,.05],['cameraDistance','Camera distance',5,13,.25],['particleDensity','Particle density',.2,1.5,.05]].map(([key,label,min,max,step])=>'<label>'+label+' <output data-out="'+key+'">'+tuning[key]+'</output><input data-tune="'+key+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+tuning[key]+'"></label>').join('');
 document.body.appendChild(panel);
 panel.addEventListener('input',event=>{const input=event.target.closest('[data-tune]');if(!input)return;const key=input.dataset.tune;tuning[key]=Number(input.value);const out=panel.querySelector('[data-out="'+key+'"]');if(out)out.value=tuning[key];if(key==='particleDensity')combatFX.setParticleDensity(tuning[key]);if(key==='enemyAggression')for(const enemy of enemies)enemy.windupScale=1/Math.max(.5,tuning.enemyAggression);});
 panel.querySelector('[data-quality]').addEventListener('click',event=>{LITE_MODE=!LITE_MODE;renderer.shadowMap.enabled=!isMobile&&!LITE_MODE;renderer.setPixelRatio(isMobile?1:(LITE_MODE?1:Math.min(devicePixelRatio||1,2)));sun.castShadow=renderer.shadowMap.enabled;event.currentTarget.textContent='QUALITY: '+(LITE_MODE?'LITE':'FULL');});
 window.addEventListener('pagehide',()=>panel.remove(),{once:true});
}
mountDeveloperPanel();
spawnEnemy(false,-3,-5);spawnEnemy(false,3,-7);
function setSubtitleOverlay(el,line,opacity=1){if(!el)return;if(!line||opacity<=.01){el.style.opacity='0';el.style.pointerEvents='none';el.style.display='none';el.classList.remove('is-visible');return;}el.style.display='block';el.style.pointerEvents='none';el.style.opacity=String(THREE.MathUtils.clamp(opacity,0,1));el.textContent=line.text||'';el.classList.add('is-visible');}
const storyManager=createStoryManager({});
const savedLandmarkFlags=storyManager.getState().flags;
for(const point of worldRuntime.points){if(savedLandmarkFlags['landmark_'+point.name])worldRuntime.markUsed(point.name);}
function retireBossRig(mesh){restoreBossLook();restoreBossLook=()=>{};activeBossAnim?.dispose?.();activeBossAnim=null;bossAnimDisposed=true;whiteClad?.dispose?.();jinchi?.dispose?.();whiteClad=null;jinchi=null;mesh.visible=false;mesh.parent?.remove(mesh);}
function recordCurrentBossDefeat(){const chapter=storyManager.getChapter();lastDefeatedChapterId=chapter.id;storyManager.recordBossDefeat(chapter.bossId);storyManager.addFavor(chapter.deityId,1);const next=storyManager.getChapter();nextChapterAvailable=!!next.bossId&&!storyManager.getState().defeatedBosses.includes(next.bossId);}
const subtitle=document.createElement('div');subtitle.id='story-subtitle';subtitle.setAttribute('role','status');subtitle.setAttribute('aria-live','polite');$('game').appendChild(subtitle);
const chapterAtBoot=storyManager.getChapter();

activeBiome=worldRuntime.biomeAt(hero.position.z);
const cutsceneFSM=createCutsceneFSM({
 onLockInput(){cutsceneLocked=true;$('game').classList.add('cutscene-lock');},
 onUnlockInput(){cutsceneLocked=false;$('game').classList.remove('cutscene-lock');release();},
 onSubtitle(line){setSubtitleOverlay(subtitle,line,line?1:0);},
 onComplete(id){setSubtitleOverlay(subtitle,null,0);storyManager.setFlag(id+'_seen');mythicFlight.land();waitingGod.visible=true;arenaIntroCamera=2.4;camera.fov=54;camera.updateProjectionMatrix();phase='combat';$('game').classList.add('is-playing');$('phase').textContent=chapterAtBoot.id==='ch1_pantheon'?'CHAPTER I · PROLOGUE':chapterAtBoot.id==='ch2_covenant'?'CHAPTER II · ASCENT':'CHAPTER III · ASCENT';$('objective').textContent=storyManager.getChapter().title;},
 onSkip(id){setSubtitleOverlay(subtitle,null,0);storyManager.setFlag(id+'_seen');mythicFlight.land();camera.fov=54;camera.updateProjectionMatrix();phase='combat';$('game').classList.add('is-playing');$('phase').textContent=chapterAtBoot.id==='ch1_pantheon'?'CHAPTER I · PROLOGUE':chapterAtBoot.id==='ch2_covenant'?'CHAPTER II · ASCENT':'CHAPTER III · ASCENT';$('objective').textContent=storyManager.getChapter().title;}
});
const staffEchoFinisher=createStaffEchoFinisher(scene,{
 onBanner:message,
 onShake(value){shake=Math.max(shake,value);hitStop=.12;},
 onImpact(){if(boss&&!boss.dead){boss.hp=0;boss.dead=true;combatFX.grantExperience(350);boss.mode='defeated';retireBossRig(boss.mesh);recordCurrentBossDefeat();mythicFlight.setMood(DEITY_MOODS.FAVOR,1);}},

 onComplete(){finisherActive=false;phase='victory';const chapter=storyManager.getChapter();$('objective').textContent=nextChapterAvailable?'NEXT · '+chapter.title.toUpperCase():'THE FORGE REMEMBERS';$('phase').textContent='CHAPTER CLEARED';message(nextChapterAvailable?'THE PATH OPENS · '+chapter.title.toUpperCase():'THE FORGE REMEMBERS');storyManager.setFlag(lastDefeatedChapterId+'_finisher_complete');}
});
function updateHud(forceSaveRefresh=false){if(forceSaveRefresh||elapsed-lastHudSaveRefresh>=.2){hudSaveCache=combatFX.getSave();lastHudSaveRefresh=elapsed;}const save=hudSaveCache; const revive=$('actions').querySelector('[data-action=revive]');if(revive)revive.hidden=phase!=='down';const next=$('actions').querySelector('[data-action=continue]');if(next)next.hidden=phase!=='victory'||!nextChapterAvailable; $('health').style.width=health+'%';$('focus').style.width=focus+'%';$('essence').textContent=save.essence;const progression=save.progression;$('level').textContent=progression.level;$('xp').style.width=(progression.xp/progression.nextLevelXp*100)+'%';$('skill-points').textContent=progression.skillPoints;$('staff-tier').textContent=['I','II','III','IV','V'][Math.max(0,Math.min(4,save.stickTier-1))];const upgrade=$('actions').querySelector('[data-action=upgrade]');if(upgrade)upgrade.disabled=save.essence<3||save.stickTier>=5;const e=locked&&!locked.dead?locked:enemies.find(x=>!x.dead);$('enemybar').style.display=e?'block':'none';if(e){$('enemyname').textContent=e.boss?storyManager.getChapter().bossId.toUpperCase().replaceAll('_',' '):'ASHEN SENTINEL';$('enemyhealth').style.width=(e.hp/e.max*100)+'%';}}
function acquire(){let nearest=null,bestDistance=Infinity;for(const enemy of enemies){if(enemy.dead)continue;const distance=hero.position.distanceToSquared(enemy.mesh.position);if(distance<bestDistance){bestDistance=distance;nearest=enemy;}}return nearest;}
function startPillarStance(){
 if(!started||!['combat','boss'].includes(phase)||pillarStance>0||focus<35)return;
 focus-=35;pillarStance=3.2;shake=Math.max(shake,.08);message('PILLAR STANCE · FOCUS -35 · GUARD + POWER');
}
function launchWaterBlade(){
 if(!started||!['combat','boss'].includes(phase)||shockwaveCooldown>0||focus<25)return;
 focus-=25;shockwaveCooldown=.72;
 const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.075,10,64),new THREE.MeshBasicMaterial({color:'#8cecff',transparent:true,opacity:.92,side:THREE.DoubleSide}));
 ring.rotation.x=-Math.PI/2;ring.position.set(hero.position.x,.16,hero.position.z);ring.scale.setScalar(.55);ring.userData.hit=new Set();scene.add(ring);
 waterWaves.push({mesh:ring,radius:.55,life:0});
 message('WATER-BLADE · FOCUS -25');
}
function updateWaterWaves(dt){
 for(let i=waterWaves.length-1;i>=0;i--){
  const wave=waterWaves[i];wave.life+=dt;wave.radius=.55+wave.life*10.5;wave.mesh.scale.setScalar(wave.radius);
  wave.mesh.material.opacity=Math.max(0,.92-wave.life/.72);
  for(const enemy of enemies){
   if(enemy.dead||wave.mesh.userData.hit.has(enemy))continue;
   const d=Math.hypot(enemy.mesh.position.x-wave.mesh.position.x,enemy.mesh.position.z-wave.mesh.position.z);
   if(Math.abs(d-wave.radius)<1.15){wave.mesh.userData.hit.add(enemy);enemy.hp=Math.max(0,enemy.hp-44);enemy.mode='stagger';enemy.timer=.72;combatFX.impact(enemy.mesh.position,true);combatFX.recordEssence(enemy.hp<=0?(enemy.boss?5:1):0);focus=Math.min(100,focus+5);
    if(enemy.hp<=0){enemy.dead=true;combatFX.grantExperience(enemy.boss?350:45);if(enemy.boss){retireBossRig(enemy.mesh);recordCurrentBossDefeat();}else removeAndDispose(enemy.mesh);}
   }
  }
  if(wave.life>=.72){removeAndDispose(wave.mesh);waterWaves.splice(i,1);}
 }
}

function startAttack(heavy=false){if(!started||!['combat','boss'].includes(phase)||attack||dodge>0)return;const target=locked&&!locked.dead?locked:acquire();if(target){const dx=target.mesh.position.x-hero.position.x,dz=target.mesh.position.z-hero.position.z;if(dx*dx+dz*dz<56.25)hero.rotation.y=Math.atan2(dx,dz);}fighterState='strike';activeHeroAnim?.play(ANIM_STATES.ATTACK,0.08);attack={t:0,duration:heavy?.78:.52,heavy,hit:false};combo=comboClock>0?Math.min(4,combo+1):1;comboClock=.9;message(heavy?'CHARGED CUT':'EMBER STRIKE');}
function damage(e,heavy){const reach=heavy?5.2:4.35;const d=hero.position.distanceTo(e.mesh.position);const dir=new THREE.Vector3(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));const to=e.mesh.position.clone().sub(hero.position).setY(0).normalize();if(d>reach||dir.dot(to)<-.15)return false;fighterState='strike';hitStop=Math.max(hitStop,.055);const progression=combatFX.getSave().progression;const dmg=(heavy?58:28)*(1+(combo-1)*.12)*(1+(combatFX.getSave().stickTier-1)*.18)*(1+(progression.attributes.power||0)*.04)*tuning.attackDamage*(pillarStance>0?1.3:1);e.hp=Math.max(0,e.hp-dmg);combatFX.impact(e.mesh.position,heavy);jinchi?.recordPlayerComboHit(hero.position,heavy);if(e.boss)activeBossAnim?.play(ANIM_STATES.HIT,0.05);e.mode='stagger';e.timer=heavy?.85:.5;e.mesh.position.add(to.multiplyScalar(heavy?.9:.42));focus=Math.min(100,focus+(heavy?19:11));shake=.13;if(e.hp<=0){e.dead=true;combatFX.recordEssence(e.boss?5:2);combatFX.grantExperience(e.boss?350:45);if(e.boss){retireBossRig(e.mesh);recordCurrentBossDefeat();}else removeAndDispose(e.mesh);message(e.boss?'THE WARDEN FALLS':'SENTINEL BROKEN');}else message(heavy?'HEAVY IMPACT':'HIT CONFIRMED');return true;}
function beginBoss(){if(boss||enemies.some(e=>!e.dead))return;const chapter=storyManager.getChapter();combatFX.setCheckpoint('arena');storyManager.setFlag(chapter.bossId+'_encounter_started');boss=spawnEnemy(true,0,-10);locked=boss;phase='boss';$('objective').textContent='CHALLENGE '+chapter.bossId.toUpperCase().replaceAll('_',' ');$('phase').textContent=chapter.title.toUpperCase()+' · PHASE I';message('THE COLOSSUS DESCENDS · '+chapter.title.toUpperCase());}
function triggerMultiCloneCombo(){if(phase!=='boss'||!boss||boss.dead||focus<100||finisherActive)return;focus=0;attack=null;finisherActive=staffEchoFinisher.trigger({heroRig:hero,bossRig:boss.mesh,staff,originPos:hero.position.clone()});if(finisherActive){activeHeroAnim?.play(ANIM_STATES.SLAM,0.06);phase='finisher';message('RUYI ECHO · STAFF ASCENSION');}}function action(name){auditNote('PLAYER ACTION: '+name);if(cutsceneLocked)return;if(name==='continue'){startNextChapter();return;}if(name==='revive'){if(phase!=='down')return;health=100;focus=0;hero.position.set(0,0,5);hero.rotation.set(0,Math.PI,0);heroStagger=0;attack=null;dodge=0;invuln=1.6;fighterState='idle';phase=boss&&!boss.dead?'boss':'combat';locked=boss&&!boss.dead?boss:acquire();message('BACK TO THE FORGE · ASH STEP READY');updateHud();return;}if(name==='interact'){const point=worldRuntime.interact(hero.position);if(!point){message('NO SHRINE OR CACHE WITHIN REACH');return;}storyManager.setFlag('landmark_'+point.name);if(point.kind==='shrine'){health=100;focus=Math.min(100,focus+30);combatFX.setCheckpoint(point.name);combatFX.recordEssence(1);combatFX.grantExperience(35);message(point.name.toUpperCase()+' · VITALITY RESTORED · CHECKPOINT SET');}else if(point.kind==='essence'){combatFX.recordEssence(1);combatFX.grantExperience(20);message(point.name.toUpperCase()+' · +1 ESSENCE');}else{combatFX.recordEssence(4);combatFX.grantExperience(90);message('CLOUDBREAK CACHE · 4 ESSENCE · RELIC FOUND');}updateHud(true);return;}if(name==='skill'){const result=combatFX.spendSkillPoint('power');if(!result){message('NO SKILL POINTS · EARN EXPERIENCE');}else{message('RUYI MASTERY · POWER '+result.rank);updateHud(true);}return;}if(name==='upgrade'){const tier=combatFX.upgradeStick(3);if(!tier){message('NEED 3 ESSENCE · MAX STAFF TIER IS V');}else{message('RUYI STAFF ASCENDED · TIER '+tier);updateHud(true);}return;}if(name==='special'){startFinisher();return;}if(name==='pillar'){startPillarStance();return;}if(name==='water'){launchWaterBlade();return;}if(name==='light')startAttack(false);if(name==='heavy')startAttack(true);if(name==='dodge'&&started&&dodge<=0){activeHeroAnim?.play(ANIM_STATES.DODGE,0.04);dodge=.42;invuln=.34;const forward=new THREE.Vector3(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));hero.position.addScaledVector(forward,tuning.dodgeDistance);clampToArena(hero.position);message('ASH STEP');}if(name==='lock'){locked=locked?null:acquire();message(locked?'TARGET LOCKED':'TARGET RELEASED');}}
function startNextChapter(){if(phase!=='victory'||!nextChapterAvailable)return false;const chapter=storyManager.getChapter();nextChapterAvailable=false;if(!chapter?.bossId)return false;boss=null;locked=null;enemies.length=0;phase='combat';health=100;heroStagger=0;attack=null;dodge=0;invuln=1.5;fighterState='idle';hero.position.set(0,0,5);hero.rotation.set(0,Math.PI,0);spawnEnemy(false,-3,-5);spawnEnemy(false,3,-7);mythicFlight.setMood(DEITY_MOODS.WATCHING,.55);$('phase').textContent=chapter.title.toUpperCase();$('objective').textContent='DEFEAT THE SENTINELS · '+chapter.title.toUpperCase();message('ASCENT BEGINS · '+chapter.title.toUpperCase());updateHud();return true;}
function startFinisher(){return triggerMultiCloneCombo();}
// Delegate combat input from the stable controls root. Pointer events cover touch, pen and mouse;
// click remains a keyboard/accessibility fallback without double-firing after a pointer press.
const actionRoot=document.querySelector('#actions');
let lastActionPointerAt=0;
actionRoot?.addEventListener('pointerdown',e=>{
 const button=e.target.closest('button[data-action]');
 if(!button||!actionRoot.contains(button))return;
 e.preventDefault();e.stopPropagation();lastActionPointerAt=performance.now();
 if(button.setPointerCapture&&e.pointerId!==undefined){try{button.setPointerCapture(e.pointerId);}catch{}}
 action(button.dataset.action);
},{passive:false});
actionRoot?.addEventListener('click',e=>{
 const button=e.target.closest('button[data-action]');
 if(!button||!actionRoot.contains(button))return;
 if(performance.now()-lastActionPointerAt<700){e.preventDefault();return;}
 e.preventDefault();action(button.dataset.action);
});
let introStart=0;let stick={x:0,y:0};let stickPointerId=null;const pad=$('stick'),knob=pad.firstElementChild;function stickMove(e){const r=pad.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),m=Math.min(1,len/43);stick.x=len?dx/len*m:0;stick.y=len?dy/len*m:0;knob.style.transform='translate('+stick.x*38+'px,'+stick.y*38+'px)';}function releaseStick(e){if(e&&stickPointerId!==null&&e.pointerId!==stickPointerId)return;stickPointerId=null;stick={x:0,y:0};knob.style.transform='';}pad.addEventListener('pointerdown',e=>{e.preventDefault();if(stickPointerId!==null)return;stickPointerId=e.pointerId;try{pad.setPointerCapture(e.pointerId);}catch{}stickMove(e);},{passive:false});pad.addEventListener('pointermove',e=>{if(e.pointerId===stickPointerId)stickMove(e);},{passive:true});pad.addEventListener('pointerup',releaseStick);pad.addEventListener('pointercancel',releaseStick);pad.addEventListener('lostpointercapture',releaseStick);
const entranceUI=mountWukongEntranceUI($('game'),{onStart:()=>{
 if(!modelsReady.wukong||!modelsReady.cinderWarden){message('WAITING FOR REQUIRED GLTF MODELS');return false;}started=true;phase='cinematic';introStart=elapsed;combatFX.setCheckpoint('ambush');mythicFlight.start();message('THE WATCHING PEAKS AWAKEN');
 const chapter=storyManager.getChapter(),deity=DEITY_REGISTRY.find(d=>d.id===chapter.deityId)||DEITY_REGISTRY[0];
 cutsceneFSM.play({id:chapter.cutsceneId,duration:5.8,introDuration:.55,outroDuration:.5,subtitles:[{at:.15,text:deity.name+' · '+deity.tradition+'\n'+deity.teaching}],onTick(progress,time,dt,state){mythicFlight.update(progress,time);const remaining=5.8-time;const fade=state===CUTSCENE_STATES.TRANSITION?Math.min(1,Math.max(0,remaining/.5)):1;if(subtitle.textContent)setSubtitleOverlay(subtitle,{text:subtitle.textContent},fade);}});return true;
}});
function resize(){
 const w=Math.max(1,Math.round(window.innerWidth||document.documentElement.clientWidth||1));
 const h=Math.max(1,Math.round(window.innerHeight||document.documentElement.clientHeight||1));
 camera.aspect=w/h;camera.near=.1;camera.far=1200;camera.updateProjectionMatrix();
 renderer.setPixelRatio(isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 2));
 renderer.setSize(w,h,false);
 camera.updateMatrixWorld(true);
 // Do not assign canvas.width/height here: doing so resets the WebGL drawing context after Three.js configures its viewport. renderer.setSize() owns the drawing-buffer dimensions.
 canvas.style.position='fixed';canvas.style.inset='0';canvas.style.width='100vw';canvas.style.height='100vh';canvas.style.maxWidth='none';canvas.style.maxHeight='none';canvas.style.display='block';canvas.style.zIndex='0';
}
let resizeFrame=0;
function scheduleResize(){
 if(resizeFrame)return;
 resizeFrame=requestAnimationFrame(()=>{
  resizeFrame=0;
  resize();
 });
}
window.addEventListener('resize',scheduleResize,{passive:true});
window.addEventListener('orientationchange',scheduleResize,{passive:true});
window.visualViewport?.addEventListener('resize',scheduleResize,{passive:true});
window.visualViewport?.addEventListener('scroll',scheduleResize,{passive:true});

canvas.addEventListener('webglcontextlost',event=>{
 event.preventDefault();
 contextLost=true;
 auditState.contextLost=true;
 auditState.lastEvent='WEBGL CONTEXT LOST';
 cancelAnimationFrame(animationFrame);
 auditNote('WEBGL CONTEXT LOST');
 auditSnapshot('WEBGL CONTEXT LOST');
 message('GRAPHICS CONTEXT LOST · WAITING FOR RESTORE');
});
canvas.addEventListener('webglcontextrestored',()=>{
 contextLost=false;
 auditState.contextLost=false;
 auditState.lastEvent='WEBGL CONTEXT RESTORED';
 clock.start();
 auditNote('WEBGL CONTEXT RESTORED');
 auditSnapshot('WEBGL CONTEXT RESTORED');
 animationFrame=requestAnimationFrame(loop);
});
window.addEventListener('error',event=>{
 auditState.lastEvent='WINDOW ERROR: '+(event.message||'unknown');
 auditNote('WINDOW ERROR');
 const detail=document.getElementById('debug-error');
 if(detail){detail.hidden=false;detail.textContent='RUNTIME ERROR: '+(event.message||'unknown')+' @ '+(event.filename||'')+':'+(event.lineno||'');}
 console.error('[SHADOWS RUNTIME]',event.error||event.message);
 auditSnapshot('JAVASCRIPT ERROR');
});
window.addEventListener('unhandledrejection',event=>{
 auditState.lastEvent='UNHANDLED REJECTION: '+(event.reason?.message||String(event.reason));
 auditNote('UNHANDLED PROMISE REJECTION');
 const detail=document.getElementById('debug-error');
 if(detail){detail.hidden=false;detail.textContent='ASYNC ERROR: '+(event.reason?.stack||event.reason?.message||String(event.reason));}
 console.error('[SHADOWS ASYNC]',event.reason);
 auditSnapshot('ASYNC ERROR');
});
window.addEventListener('pagehide',()=>auditSnapshot('PAGE HIDDEN'));
resize();
function loop(time=performance.now()){
 animationFrame=requestAnimationFrame(loop);
 if(contextLost)return;
 if(loopFault){
  try{renderer.render(scene,camera);auditFrame(time||performance.now());}
  catch(renderError){auditState.lastEvent='RENDER FAILED AFTER LOOP ERROR: '+(renderError?.message||String(renderError));}
  return;
 }
 try{
 const rawDt=Math.min(clock.getDelta(),.04);
 const dt=hitStop>0?0:rawDt;
 hitStop=Math.max(0,hitStop-rawDt);
 elapsed+=rawDt;
 const t=elapsed;
 try{activeHeroAnim?.update(dt);}catch(error){console.error('[SHADOWS] HERO ANIMATION UPDATE',error);auditNote('HERO ANIMATION UPDATE ERROR');}
 try{activeBossAnim?.update(dt);}catch(error){console.error('[SHADOWS] BOSS ANIMATION UPDATE',error);auditNote('BOSS ANIMATION UPDATE ERROR');}
if(started){if(phase==='cinematic'){cutsceneFSM.update(rawDt);}
if(phase==='combat'||phase==='boss'||phase==='finisher'){whiteClad?.update(dt,hero);jinchi?.update(dt,hero);
const forward=frameForward.set(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));const right=frameRight.set(forward.z,0,-forward.x);const input=frameInput.set(0,0,0);if(!cutsceneLocked&&phase!=='finisher'&&heroStagger<=0)input.copy(right).multiplyScalar(stick.x).addScaledVector(forward,-stick.y);if(input.lengthSq()>.01){input.normalize();hero.rotation.y=Math.atan2(input.x,input.z);hero.position.addScaledVector(input,dt*tuning.moveSpeed);clampToArena(hero.position);}
if(!cutsceneLocked&&locked&&!locked.dead&&Math.hypot(stick.x,stick.y)<.12&&phase!=='finisher'){const dx=locked.mesh.position.x-hero.position.x,dz=locked.mesh.position.z-hero.position.z;const wanted=Math.atan2(dx,dz);hero.rotation.y+=Math.atan2(Math.sin(wanted-hero.rotation.y),Math.cos(wanted-hero.rotation.y))*Math.min(1,dt*2.8);}
if(finisherActive){staffEchoFinisher.update(dt);}
if(attack){attack.t+=dt;if(attack.t>.18&&attack.t<attack.duration*.72&&!attack.hit){attack.hit=true;const target=locked&&!locked.dead?locked:acquire();if(target)damage(target,attack.heavy);}if(attack.t>=attack.duration)attack=null;}
if(heroStagger>0){heroStagger=Math.max(0,heroStagger-dt);if(heroStagger===0&&fighterState==='stagger')fighterState='idle';}if(dodge>0){dodge=Math.max(0,dodge-dt);fighterState='dodge';}else if(!attack&&fighterState!=='stagger')fighterState=input.lengthSq()>.01?'move':'idle';
if(phase!=='finisher'&&!attack&&dodge<=0&&fighterState!=='stagger')activeHeroAnim?.play(input.lengthSq()>.01?ANIM_STATES.RUN:ANIM_STATES.IDLE,0.14);if(invuln>0)invuln-=dt;if(pillarStance>0)pillarStance=Math.max(0,pillarStance-dt);if(shockwaveCooldown>0)shockwaveCooldown=Math.max(0,shockwaveCooldown-dt);if(comboClock>0)comboClock-=dt;else combo=0;
for(const e of enemies){if(e.dead||phase==='finisher')continue;const v=frameEnemyVector.copy(hero.position).sub(e.mesh.position);v.y=0;const dist=v.length();e.mesh.rotation.y=Math.atan2(v.x,v.z);
const encounterEvent=stepEncounter(e,dt,dist);
if(encounterEvent&ENCOUNTER_EVENT.MOVE){e.mesh.position.addScaledVector(v.normalize(),dt*(e.boss?1.35:1.65)*tuning.enemyAggression);if(e.boss)activeBossAnim?.play(ANIM_STATES.RUN,.14);}
if(encounterEvent&ENCOUNTER_EVENT.TELEGRAPH){if(e.boss){whiteClad?.setCombatState('TELEGRAPH');activeBossAnim?.play(ANIM_STATES.ATTACK,.06);}combatFX.telegraph(e.mesh.position,e.boss,e.attackKind);combatFX.audioFX(e.attackKind==='slam'?'slam':e.attackKind==='charge'?'charge':'whoosh');message(e.boss?'WARDEN · CRUSHING TELL':'SENTINEL · ATTACK TELL');}
if(encounterEvent&ENCOUNTER_EVENT.STRIKE){if(e.boss){whiteClad?.setCombatState('STRIKE');activeBossAnim?.play(ANIM_STATES.ATTACK,.04);if(e.attackKind==='charge'){e.mesh.position.addScaledVector(v.normalize(),Math.max(0,Math.min(3.1,dist-1.4)));combatFX.audioFX('whoosh');}if(e.attackKind==='slam')combatFX.bossSlam(e.mesh.position);}}
if(encounterEvent&ENCOUNTER_EVENT.CONTACT){const strikeRange=e.boss?(e.attackKind==='slam'?5.2:e.attackKind==='sweep'?4.65:3.7):3.15;if(dist<strikeRange&&invuln<=0){health=Math.max(0,health-(e.boss?(e.attackKind==='slam'?28:e.attackKind==='charge'?25:20):12)*(pillarStance>0?.55:1));combatFX.damageFlash();heroStagger=.28;fighterState='stagger';activeHeroAnim?.play(ANIM_STATES.HIT,0.05);message('YOU ARE STRUCK');}else if(dist<strikeRange&&invuln>0){focus=Math.min(100,focus+16);message('PERFECT ASH STEP · FOCUS +');}}
if(encounterEvent&ENCOUNTER_EVENT.RECOVERED){if(e.boss){whiteClad?.setCombatState('ADVANCE');activeBossAnim?.play(ANIM_STATES.IDLE,.12);}}
if(e.boss&&e.hp<e.max*.66&&e.phase===1){e.phase=2;whiteClad&&(whiteClad.phase=2);combatFX.bossPhase(2,e.mesh.position);jinchi?.setWeaponMode('WAND');$('phase').textContent='CELESTIAL GOD · PHASE II';message('THE SOVEREIGN IGNITES');e.mesh.scale.setScalar(1.12);}
if(e.boss&&e.hp<e.max*.33&&e.phase===2){e.phase=3;whiteClad&&(whiteClad.phase=3);combatFX.bossPhase(3,e.mesh.position);$('phase').textContent='CELESTIAL GOD · PHASE III';message('THE HEAVENS BREAK OPEN');}
}
if(health<=0){phase='down';message('FALLEN · TAP ENTER THE FORGE TO RETURN');}
if(!boss&&!enemies.some(e=>!e.boss&&!e.dead))beginBoss();
if(phase==='boss'&&boss&&!boss.dead&&boss.hp<boss.max*.66)mythicFlight.setMood(DEITY_MOODS.JUDGMENT,.8);if(phase==='boss'&&boss&&!boss.dead&&boss.hp<boss.max*.33)mythicFlight.setMood(DEITY_MOODS.WRATH,1);
if(boss?.dead&&phase!=='victory'){combatFX.recordTime(Math.round(elapsed*1000));phase='victory';const chapter=storyManager.getChapter();$('objective').textContent=nextChapterAvailable?'NEXT · '+chapter.title.toUpperCase():'THE FORGE REMEMBERS';$('phase').textContent='CHAPTER CLEARED';message(nextChapterAvailable?'VICTORY · ASCEND TO '+chapter.title.toUpperCase():'VICTORY · THE FORGE REMEMBERS');}
updateHud();
}
}
if(!started){const orbit=t*.035;camera.position.set(Math.sin(orbit)*22,11+Math.sin(orbit*.7)*1.2,23+Math.cos(orbit)*3);camera.lookAt(0,2.5,-10);}
if(phase!=='cinematic')mythicFlight.update(1,t);watcher.rotation.y=Math.sin(t*.13)*.08;const breath=1+Math.sin(t*.72)*.018;watcher.scale.setScalar(5.2*breath);mythicFlight.updateMood(t);if(gazeBeams.visible){gazeBeams.rotation.y=Math.sin(t*.22)*.22;gazeBeams.position.x=Math.sin(t*.17)*1.2;}halo.rotation.z=t*.08;const focusTarget=locked&&!locked.dead?locked.mesh.position:hero.position;if(started&&phase!=='finisher'){if(phase!=='cinematic'){if(arenaIntroCamera>0){arenaIntroCamera=Math.max(0,arenaIntroCamera-dt);camera.position.lerp(frameCameraPreset,1-Math.exp(-dt*1.8));camera.lookAt(0,1.4,-3);}else{const forward=frameForward.set(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));const desired=frameDesired.set(hero.position.x-forward.x*tuning.cameraDistance,hero.position.y+3.8,hero.position.z-forward.z*tuning.cameraDistance);const radial=Math.hypot(desired.x,desired.z);if(radial>75){const scale=75/radial;desired.x*=scale;desired.z*=scale;}const cameraEnemy=locked&&!locked.dead?locked:(phase==='boss'&&boss&&!boss.dead?boss:acquire());const look=frameLook.set(hero.position.x+forward.x*1.5,1.5,hero.position.z+forward.z*1.5);if(cameraEnemy){const targetLook=frameTargetLook.set(cameraEnemy.mesh.position.x,1.65,cameraEnemy.mesh.position.z);look.lerp(targetLook,.28);}frameRayDirection.copy(desired).sub(look).normalize();cameraRaycaster.set(look,frameRayDirection);cameraRaycaster.far=desired.distanceTo(look);cameraHits.length=0;cameraRaycaster.intersectObjects(arena.children,true,cameraHits);if(cameraHits.length){const safe=Math.max(4.8,cameraHits[0].distance-.9);frameCameraOffset.copy(cameraRaycaster.ray.direction).multiplyScalar(safe);desired.copy(look).add(frameCameraOffset);}camera.position.lerp(desired,1-Math.exp(-dt*6));camera.lookAt(look);}}}if(started&&phase!=='finisher'){hero.rotation.x=THREE.MathUtils.clamp(hero.rotation.x*.7,-.18,.18);hero.rotation.z=THREE.MathUtils.clamp(hero.rotation.z*.7,-.18,.18);hero.position.y=0;for(const enemy of enemies){if(!enemy.dead){enemy.mesh.rotation.x=THREE.MathUtils.clamp(enemy.mesh.rotation.x*.7,-.18,.18);enemy.mesh.rotation.z=THREE.MathUtils.clamp(enemy.mesh.rotation.z*.7,-.18,.18);enemy.mesh.position.y=0;}}}else if(started&&phase==='finisher'){for(const enemy of enemies){if(!enemy.dead){enemy.mesh.rotation.x=THREE.MathUtils.clamp(enemy.mesh.rotation.x*.7,-.18,.18);enemy.mesh.rotation.z=THREE.MathUtils.clamp(enemy.mesh.rotation.z*.7,-.18,.18);enemy.mesh.position.y=0;}}}
worldRuntime.update(rawDt);hintRefreshClock+=rawDt;if(hintRefreshClock>=.15){hintRefreshClock=0;const nearbyLandmark=worldRuntime.nearest(hero.position);const hintText=nearbyLandmark?'TAP INTERACT · '+nearbyLandmark.name.toUpperCase():phase==='boss'?'WARDEN TELLS: DODGE THE WIND-UP · STRIKE IN RECOVERY':phase==='down'?'FALLEN · TAP RETURN · REVIVE':phase==='finisher'?'RUYI ECHO · CLONES STRIKE':phase==='victory'?(nextChapterAvailable?'TAP ASCEND · NEXT CHAPTER':'THE FORGE REMEMBERS'):phase==='combat'?'MOVE: LEFT STICK · STAFF: ATTACK · DODGE: ASH STEP':'WATCH THE COLOSSUS';if(hintText!==lastHintText){$('hint').textContent=hintText;lastHintText=hintText;}}const nextBiome=worldRuntime.biomeAt(hero.position.z);if(started&&nextBiome!==activeBiome){activeBiome=nextBiome;message('ENTERING · '+activeBiome);}combatFX.update(rawDt);if(shake>0){camera.position.x+=(Math.random()-.5)*shake;camera.position.y+=(Math.random()-.5)*shake;shake=Math.max(0,shake-dt);}
for(let i=0;i<12;i++){const x=(i*13.7+t*.12)%32-16;const y=1.2+Math.sin(t+i)*.65;const z=-((i*7.1)%22);/* embers are represented by arena glow and light, kept lightweight on mobile */void x;void y;void z;}
try{
 renderer.render(scene,camera);
 enforceMobileRendererBudget();
 auditFrame(time||performance.now());
}catch(error){
 const detail=document.getElementById('debug-error');
 if(detail){detail.hidden=false;detail.textContent='RENDER ERROR: '+(error?.stack||error?.message||String(error));}
 console.error('[SHADOWS RENDER]',error);
 auditState.lastEvent='RENDER ERROR: '+(error?.message||String(error));
 auditNote('RENDER ERROR');
 auditSnapshot('RENDER FAILURE');
 message('RENDER ERROR · SEE MOBILE AUDIT');
 }
 } catch(loopError) {
  loopFault=loopError;
  const detail=document.getElementById('debug-error');
  if(detail){detail.hidden=false;detail.textContent='GAME LOOP ERROR: '+(loopError?.stack||loopError?.message||String(loopError));}
  console.error('[SHADOWS GAME LOOP]',loopError);
  auditState.lastEvent='GAME LOOP ERROR: '+(loopError?.message||String(loopError));
  auditNote('GAME LOOP ERROR');
  try{auditSnapshot('GAME LOOP ERROR');}catch(snapshotError){console.error('[SHADOWS AUDIT FAILURE]',snapshotError);}
  message('GAME UPDATE ERROR · SEE MOBILE AUDIT');
  try{renderer.render(scene,camera);}catch(renderError){console.error('[SHADOWS RENDER AFTER LOOP ERROR]',renderError);}
 }
}
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&cutsceneFSM.isBlocking()){e.preventDefault();cutsceneFSM.skip();}});
window.addEventListener('pagehide',()=>{
 combatFX.dispose();
 cutsceneFSM.skip();
 hudTeardown.forEach(fn=>fn());
 hudTeardown.length=0;
 cleanupAnimDebug();
 activeHeroAnim?.dispose?.();
 activeBossAnim?.dispose?.();
 restoreBossLook();
 restoreBossLook=()=>{};
 activeHeroAnim=null;
 activeBossAnim=null;
 staff.parent?.remove(staff);
 disposeObjectTree(heroAssetGroup);
 heroAssetGroup=null;
 disposeObjectTree(waitingGod);
 bossAssetGroup=null;
 whiteClad=null;
 jinchi=null;
 mythicFlight.dispose();
  worldRuntime.dispose();
 staffEchoFinisher.dispose();
});
// One synchronous first frame prevents a blank WebView while the RAF loop wakes up.
try{renderer.render(scene,camera);}catch(firstFrameError){console.error('[SHADOWS FIRST FRAME]',firstFrameError);}
loop();updateHud();
