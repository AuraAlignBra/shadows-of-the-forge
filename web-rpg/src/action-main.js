import * as THREE from 'three';
import { createCombatEnhancements, WhiteCladBoss, ElderJinchiBoss } from './combat-enhancements.js';
import './action.css';
import { mountWukongEntranceUI, normalizeCharacterModel } from './wukong-entry.js';
import { loadCharacterAsset } from './model-manifest.js';
import { DEITY_REGISTRY, DEITY_MOODS } from './deity-registry.js';
import { createCutsceneFSM, CUTSCENE_STATES } from './cutscene-fsm.js';
import { createStoryManager } from './story-manager.js';
import { createStaffEchoFinisher } from './staff-echo-finisher.js';
import { createMythicFlightArena } from './mythic-flight-arena.js';
import { clampToMountainPath } from './arena-bounds.js';
import { createMountainProgression, MOUNTAIN_ENCOUNTERS } from './mountain-progression.js';
import { createEssencePickups } from './essence-pickups.js';
import { ANIM_STATES, createCharacterAnimController } from './anim-controller.js';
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

const renderer=new THREE.WebGLRenderer({
  canvas,
  antialias: !isMobile,
  alpha:false,
  powerPreference:'high-performance'
});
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
const floor=new THREE.Mesh(new THREE.PlaneGeometry(isMobile||LITE_MODE?120:180,isMobile||LITE_MODE?320:180),new THREE.MeshBasicMaterial({color:0x34363a,side:THREE.DoubleSide}));floor.name='visible-arena-ground';floor.rotation.x=-Math.PI/2;floor.position.y=-.035;floor.position.z=isMobile||LITE_MODE?-55:0;floor.receiveShadow=!isMobile&&!LITE_MODE;scene.add(floor);
// Readable mountain skyline and arena approach: MeshBasicMaterial keeps the world visible
// even if Android WebView drops a light/shadow shader during context startup.
const skyline=new THREE.Group();skyline.name='render-safe-mountain-silhouette';scene.add(skyline);
const peakGeometry=new THREE.ConeGeometry(1,1,7);
const peakMaterial=new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true});
const peaks=new THREE.InstancedMesh(peakGeometry,peakMaterial,11);
const peakPose=new THREE.Object3D();
for(let i=0;i<11;i++){
 const h=17+(i%4)*5,w=7+(i%3)*2;
 peakPose.position.set((i-5)*12,h*.48,-47-(i%3)*5);
 peakPose.rotation.set(0,i*.31,0);peakPose.scale.set(w,h,w);peakPose.updateMatrix();
 peaks.setMatrixAt(i,peakPose.matrix);
 peaks.setColorAt(i,new THREE.Color(i%2?0x53666b:0x344b54));
}
peaks.instanceMatrix.needsUpdate=true;peaks.computeBoundingSphere();skyline.add(peaks);
const arenaDisc=new THREE.Mesh(new THREE.CylinderGeometry(10.5,11.5,.32,48),new THREE.MeshBasicMaterial({color:0x77736a}));arenaDisc.name='visible-jade-arena-disc';arenaDisc.position.set(0,.12,-11);arenaDisc.receiveShadow=true;scene.add(arenaDisc);
const arenaTrim=new THREE.Mesh(new THREE.TorusGeometry(10.1,.13,8,72),new THREE.MeshBasicMaterial({color:0xd1a45f}));arenaTrim.rotation.x=Math.PI/2;arenaTrim.position.set(0,.31,-11);scene.add(arenaTrim);
const arena=new THREE.Group();arena.name='instanced-cloud-arena';arena.position.z=-11;scene.add(arena);
const pillarGeometry=new THREE.CylinderGeometry(.48,.72,7,8);
const capGeometry=new THREE.BoxGeometry(1.7,.35,1.7);
const pillars=new THREE.InstancedMesh(pillarGeometry,stone,16);
const pillarCaps=new THREE.InstancedMesh(capGeometry,gold,16);
const arenaPose=new THREE.Object3D();
for(let i=0;i<16;i++){
 const a=i*Math.PI/8,r=15,x=Math.cos(a)*r,z=Math.sin(a)*r;
 arenaPose.position.set(x,3.5,z);arenaPose.rotation.set(0,0,0);arenaPose.scale.set(1,1,1);arenaPose.updateMatrix();pillars.setMatrixAt(i,arenaPose.matrix);
 arenaPose.position.set(x,7,z);arenaPose.updateMatrix();pillarCaps.setMatrixAt(i,arenaPose.matrix);
}
pillars.instanceMatrix.needsUpdate=true;pillarCaps.instanceMatrix.needsUpdate=true;
pillars.computeBoundingSphere();pillarCaps.computeBoundingSphere();pillars.castShadow=true;pillarCaps.castShadow=true;
arena.add(pillars,pillarCaps);
const rockGeometry=new THREE.DodecahedronGeometry(1,0);
const stoneRocks=new THREE.InstancedMesh(rockGeometry,stone,24);
const darkRocks=new THREE.InstancedMesh(rockGeometry,dark,12);
let stoneIndex=0,darkIndex=0;
for(let i=0;i<36;i++){
 const a=Math.random()*Math.PI*2,r=7+Math.random()*12,s=.35+Math.random()*.55;
 arenaPose.position.set(Math.cos(a)*r,.15,Math.sin(a)*r);
 arenaPose.rotation.set(Math.random(),Math.random(),Math.random());
 arenaPose.scale.setScalar(s);arenaPose.updateMatrix();
 if(i%3){stoneRocks.setMatrixAt(stoneIndex++,arenaPose.matrix);}
 else{darkRocks.setMatrixAt(darkIndex++,arenaPose.matrix);}
}
stoneRocks.instanceMatrix.needsUpdate=true;darkRocks.instanceMatrix.needsUpdate=true;
stoneRocks.computeBoundingSphere();darkRocks.computeBoundingSphere();
stoneRocks.castShadow=true;darkRocks.castShadow=true;arena.add(stoneRocks,darkRocks);
const watcher=new THREE.Group();scene.add(watcher);watcher.position.set(0,36,-150);watcher.scale.setScalar(3.1);const wb=new THREE.Mesh(new THREE.SphereGeometry(5,24,18),mat('#17131b',.4,.25));wb.scale.set(1.25,1.5,.55);watcher.add(wb);const wc=new THREE.Mesh(new THREE.ConeGeometry(6,5,8),mat('#29202a',.38,.45));wc.position.y=5;watcher.add(wc);for(const s of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.48,16,12),new THREE.MeshStandardMaterial({color:'#ff713b',emissive:'#ff3b1f',emissiveIntensity:.45,roughness:.25}));eye.position.set(s*2,1,2.2);watcher.add(eye);const horn=new THREE.Mesh(new THREE.ConeGeometry(.75,5,7),gold);horn.position.set(s*4,4,0);horn.rotation.z=s*.42;watcher.add(horn);}const halo=new THREE.Mesh(new THREE.TorusGeometry(6.3,.14,8,64),gold);halo.position.y=1.5;watcher.add(halo);const watcherLight=new THREE.PointLight('#e14d29',isMobile||LITE_MODE?0:75,32);watcherLight.position.set(0,1,4);if(!isMobile&&!LITE_MODE)watcher.add(watcherLight);const gazeBeams=new THREE.Group();gazeBeams.name='colossus-gaze-beams';watcher.add(gazeBeams);if(!isMobile&&!LITE_MODE){for(let i=0;i<2;i++){const beam=new THREE.Mesh(new THREE.ConeGeometry(2.6,20,18,1,true),new THREE.MeshBasicMaterial({color:'#e56a42',transparent:true,opacity:.055,depthWrite:false,side:THREE.DoubleSide}));beam.position.set(i?2:-2,-8,7);beam.rotation.x=-.28;gazeBeams.add(beam);}}else{gazeBeams.visible=false;}const altar=new THREE.Mesh(new THREE.CylinderGeometry(2.5,3.2,.8,12),dark);altar.position.set(0,.4,-11);scene.add(altar);const ring=new THREE.Mesh(new THREE.TorusGeometry(2.2,.07,10,80),gold);ring.rotation.x=Math.PI/2;ring.position.set(0,.9,-11);scene.add(ring);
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
const mythicFlight=createMythicFlightArena({scene,camera,hero,watcher,watcherLight,isMobile:isMobile||LITE_MODE});
if(isMobile||LITE_MODE)trimMobileOverdrawLayers(scene);
floor.visible=true;arena.visible=true;skyline.visible=true;arenaDisc.visible=true;arenaTrim.visible=true;altar.visible=true;ring.visible=true;
let activeHeroAnim=null,activeBossAnim=null,modelsReady={wukong:false,cinderWarden:false};
let heroAssetGroup=null,bossAssetGroup=null;
let animationFrame=0,contextLost=false;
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
 display:DEBUG?'block':'none'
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
  if(/gaze.?beam/i.test(object.name||''))object.visible=false;
 });
}
function enforceMobileRendererBudget(){
 if(!isMobile||liteBudgetApplied)return;
 const info=renderer.info;
 if(info.render.triangles<=180000&&info.memory.textures<=16&&info.memory.geometries<=140)return;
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
    activeHeroAnim?.attachWeapon?.(staff);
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
    activeBossAnim = asset.anim;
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
let enemies=[],boss=null,locked=null,started=false,phase='intro',health=100,focus=0,attack=null,dodge=0,invuln=0,combo=0,comboClock=0,elapsed=0,camYaw=0,camPitch=0,shake=0,finisherActive=false,fighterState='idle',hitStop=0,cutsceneLocked=false,heroStagger=0,arenaIntroCamera=0,whiteClad=null,jinchi=null,pillarStance=0,shockwaveCooldown=0,stamina=100,maxStamina=100,guarding=false,guardPointerHeld=false,staffReachBonus=0;
const waterWaves=[];
const $=id=>document.getElementById(id);function message(t){$('message').textContent=t;}
const combatFX=createCombatEnhancements({scene,camera,hero,game:$('game'),onDamage(amount){if(invuln>0||phase==='finisher')return;let taken=amount;if(guarding&&stamina>0){stamina=Math.max(0,stamina-18);taken*=.32;if(stamina<=0)guarding=false;}health=Math.max(0,health-taken);invuln=.55;heroStagger=.28;fighterState='stagger';activeHeroAnim?.play(ANIM_STATES.HIT,0.05);combatFX.damageFlash();message(guarding?'GUARD ABSORBED THE STRIKE':'WATER-BLADE SHOCKWAVE · ASH STEP');}});
const mountainProgression=createMountainProgression();
const essencePickups=createEssencePickups(scene);
essencePickups.drop({x:0,y:0,z:-38},2);essencePickups.drop({x:0,y:0,z:-78},1);essencePickups.drop({x:0,y:0,z:-112},1);
function spawnEnemy(b=false,x=0,z=-5){const mesh=b?waitingGod:new THREE.Group();mesh.name=b?'boss':'ash-sentinel-rig-slot';if(!b){mesh.add(warrior(false));mesh.scale.setScalar(1);scene.add(mesh);}mesh.position.set(x,0,z);mesh.visible=true;const e={mesh,boss:b,hp:b?520:115,max:b?520:115,mode:'approach',timer:1+Math.random(),hit:false,dead:false,phase:1};enemies.push(e);if(b){boss=e;whiteClad=new WhiteCladBoss(mesh);jinchi=new ElderJinchiBoss(mesh);}return e;}
spawnEnemy(false,-3,-5);spawnEnemy(false,3,-7);
function spawnMountainWave(encounter){
 locked=null;
 for(let i=0;i<encounter.count;i++){
  const offset=(i-(encounter.count-1)/2)*2.8;
  const zOffset=i%2? -1.8:1.8;
  spawnEnemy(false,encounter.x+offset,encounter.z+zOffset);
 }
 combatFX.setCheckpoint('mountain_'+encounter.id);
 $('objective').textContent=encounter.objective;
 $('phase').textContent=encounter.title;
 message(encounter.title+' · THE PATH IS BLOCKED');
}
function updateMountainProgression(){
 let living=enemies.some(e=>!e.boss&&!e.dead);
 const initialState=mountainProgression.getState();
 if(!initialState.unlocked&&!living&&enemies.length>0&&!boss){
  mountainProgression.unlockInitialRoute();
  combatFX.setCheckpoint('mountain_path');
  $('objective').textContent='FOLLOW THE MOUNTAIN WAY';
  $('phase').textContent='ACT II · PINE AMBUSH';
  message('THE MOUNTAIN WAY OPENS');
 }
 let state=mountainProgression.getState();
 if(state.active){const activeEncounter=MOUNTAIN_ENCOUNTERS[state.index];if(activeEncounter)hero.position.z=Math.max(hero.position.z,activeEncounter.z-activeEncounter.radius);}
 if(state.unlocked&&!state.active&&!state.journeyComplete){
  const encounter=mountainProgression.check(hero.position);
  if(encounter)spawnMountainWave(encounter);
 }
 state=mountainProgression.getState();
 living=enemies.some(e=>!e.boss&&!e.dead);
 if(state.active&&!living){
  const result=mountainProgression.completeEncounter();
  if(result.journeyComplete){
   $('objective').textContent='REACH THE CLOUD ARENA';
   $('phase').textContent='ACT V · CINDER WARDEN';
   message('THE SKYWARD GATE OPENS · THE WARDEN WAITS ABOVE');
  }else{
   const next=MOUNTAIN_ENCOUNTERS[result.nextIndex];
   $('objective').textContent='FOLLOW THE MOUNTAIN WAY';
   $('phase').textContent=next?.title||'MOUNTAIN WAY';
   message('ACT CLEARED · COLLECT THE ESSENCE · CONTINUE UPWARD');
  }
 }
 if(mountainProgression.getState().journeyComplete&&!boss&&!enemies.some(e=>!e.boss&&!e.dead))beginBoss();
}
function setSubtitleOverlay(el,line,opacity=1){if(!el)return;if(!line||opacity<=.01){el.style.opacity='0';el.style.pointerEvents='none';el.style.display='none';el.classList.remove('is-visible');return;}el.style.display='block';el.style.pointerEvents='none';el.style.opacity=String(THREE.MathUtils.clamp(opacity,0,1));el.textContent=line.text||'';el.classList.add('is-visible');}
const storyManager=createStoryManager({});
const subtitle=document.createElement('div');subtitle.id='story-subtitle';subtitle.setAttribute('role','status');subtitle.setAttribute('aria-live','polite');$('game').appendChild(subtitle);
const chapterAtBoot=storyManager.getChapter();
const cutsceneFSM=createCutsceneFSM({
 onLockInput(){cutsceneLocked=true;$('game').classList.add('cutscene-lock');},
 onUnlockInput(){cutsceneLocked=false;$('game').classList.remove('cutscene-lock');releaseStick();},
 onSubtitle(line){setSubtitleOverlay(subtitle,line,line?1:0);},
 onComplete(id){setSubtitleOverlay(subtitle,null,0);storyManager.setFlag(id+'_seen');mythicFlight.land();camYaw=hero.rotation.y;arenaIntroCamera=2.4;camera.fov=54;camera.updateProjectionMatrix();phase='combat';$('game').classList.add('is-playing');$('phase').textContent='CHAPTER I · PROLOGUE';$('objective').textContent=storyManager.getChapter().title;},
 onSkip(id){setSubtitleOverlay(subtitle,null,0);storyManager.setFlag(id+'_seen');mythicFlight.land();camYaw=hero.rotation.y;camera.fov=54;camera.updateProjectionMatrix();phase='combat';$('game').classList.add('is-playing');$('phase').textContent='CHAPTER I · PROLOGUE';$('objective').textContent=storyManager.getChapter().title;}
});
const staffEchoFinisher=createStaffEchoFinisher(scene,{
 onBanner:message,
 onShake(value){shake=Math.max(shake,value);hitStop=.12;},
 onImpact(){if(boss&&!boss.dead){essencePickups.drop(boss.mesh.position,5);boss.hp=0;boss.dead=true;boss.mode='defeated';activeBossAnim?.dispose?.();activeBossAnim=null;disposeObjectTree(boss.mesh);whiteClad=null;jinchi=null;if(!storyManager.getState().defeatedBosses.includes('cinder_warden')){storyManager.recordBossDefeat('cinder_warden');storyManager.addFavor(chapterAtBoot.deityId,1);}mythicFlight.setMood(DEITY_MOODS.FAVOR,1);}},
 onComplete(){finisherActive=false;phase='victory';$('objective').textContent='THE FIRST EMBER IS YOURS';$('phase').textContent='WARDEN · DEFEATED';message('THE FORGE REMEMBERS');storyManager.setFlag('cinder_warden_finisher_complete');}
});
function updateHud(){ $('health').style.width=health+'%';$('focus').style.width=focus+'%';$('stamina').style.width=(stamina/maxStamina*100)+'%';const save=combatFX.getSave();$('essence').textContent=save.essence;$('staff-tier').textContent=['I','II','III','IV','V'][Math.max(0,Math.min(4,save.stickTier-1))];const upgrade=$('actions').querySelector('[data-action=upgrade]');if(upgrade)upgrade.disabled=save.essence<3||save.stickTier>=5;const e=locked&&!locked.dead?locked:enemies.find(x=>!x.dead);$('enemybar').style.display=e?'block':'none';if(e){$('enemyname').textContent=e.boss?'CINDER WARDEN · EMBER SOVEREIGN':'ASHEN SENTINEL';$('enemyhealth').style.width=(e.hp/e.max*100)+'%';}}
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
   if(Math.abs(d-wave.radius)<1.15){wave.mesh.userData.hit.add(enemy);enemy.hp=Math.max(0,enemy.hp-44);enemy.mode='stagger';enemy.timer=.72;combatFX.impact(enemy.mesh.position,true);focus=Math.min(100,focus+5);
    if(enemy.hp<=0){enemy.dead=true;essencePickups.drop(enemy.mesh.position,enemy.boss?5:1);if(enemy.boss){activeBossAnim?.dispose?.();activeBossAnim=null;disposeObjectTree(enemy.mesh);whiteClad=null;jinchi=null;storyManager.recordBossDefeat('cinder_warden');storyManager.addFavor(chapterAtBoot.deityId,1);}else removeAndDispose(enemy.mesh);}
   }
  }
  if(wave.life>=.72){removeAndDispose(wave.mesh);waterWaves.splice(i,1);}
 }
}

function startAttack(heavy=false){if(!started||!['combat','boss'].includes(phase)||attack||dodge>0)return;const staminaCost=heavy?20:8;if(stamina<staminaCost){message('LOW STAMINA · RECOVER');return;}stamina-=staminaCost;const target=locked&&!locked.dead?locked:acquire();if(target){const to=target.mesh.position.clone().sub(hero.position).setY(0);const distance=to.length();const reach=(heavy?5.3:4.55)+staffReachBonus;const engage=heavy?8.2:7.2;if(distance>0.001&&distance<=engage){to.normalize();hero.rotation.y=Math.atan2(to.x,to.z);const lunge=Math.min(2.4,Math.max(0,distance-(reach-.12)));if(lunge>0){hero.position.addScaledVector(to,lunge);clampToMountainPath(hero.position);}locked=target;}}fighterState='strike';activeHeroAnim?.play(ANIM_STATES.ATTACK,0.08);attack={t:0,duration:heavy?.78:.62,heavy,hit:false};combo=comboClock>0?Math.min(4,combo+1):1;comboClock=.9;message(heavy?'CHARGED CUT':'EMBER STRIKE');}
function damage(e,heavy){const reach=(heavy?5.3:4.55)+staffReachBonus;const d=hero.position.distanceTo(e.mesh.position);const dir=new THREE.Vector3(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));const to=e.mesh.position.clone().sub(hero.position).setY(0).normalize();if(d>reach||dir.dot(to)<-.15)return false;fighterState='strike';hitStop=Math.max(hitStop,.055);const dmg=(heavy?58:28)*(1+(combo-1)*.12)*(1+(combatFX.getSave().stickTier-1)*.18)*(pillarStance>0?1.3:1);e.hp=Math.max(0,e.hp-dmg);combatFX.impact(e.mesh.position,heavy);jinchi?.recordPlayerComboHit(hero.position,heavy);if(e.boss)activeBossAnim?.play(ANIM_STATES.HIT,0.05);e.mode='stagger';e.timer=heavy?.85:.5;e.mesh.position.add(to.multiplyScalar(heavy?.9:.42));focus=Math.min(100,focus+(heavy?19:11));shake=.13;if(e.hp<=0){e.dead=true;essencePickups.drop(e.mesh.position,e.boss?5:1);if(e.boss){activeBossAnim?.dispose?.();activeBossAnim=null;disposeObjectTree(e.mesh);whiteClad=null;jinchi=null;}else removeAndDispose(e.mesh);if(e.boss&&!storyManager.getState().defeatedBosses.includes('cinder_warden')){storyManager.recordBossDefeat('cinder_warden');storyManager.addFavor(chapterAtBoot.deityId,1);}message(e.boss?'THE WARDEN FALLS':'SENTINEL BROKEN');}else message(heavy?'HEAVY IMPACT':'HIT CONFIRMED');return true;}
function beginBoss(){if(boss||enemies.some(e=>!e.dead))return;combatFX.setCheckpoint('summit');storyManager.setFlag('cinder_warden_encounter_started');boss=spawnEnemy(true,0,-122);locked=boss;phase='boss';$('objective').textContent='CHALLENGE THE CINDER WARDEN';$('phase').textContent='CINDER WARDEN · PHASE I';message('THE CINDER WARDEN DESCENDS');}
function triggerMultiCloneCombo(){if(phase!=='boss'||!boss||boss.dead||focus<100||finisherActive)return;focus=0;attack=null;finisherActive=staffEchoFinisher.trigger({heroRig:hero,bossRig:boss.mesh,staff,originPos:hero.position.clone()});if(finisherActive){activeHeroAnim?.play(ANIM_STATES.SLAM,0.06);phase='finisher';message('RUYI ECHO · STAFF ASCENSION');}}
function action(name){
 auditNote('PLAYER ACTION: '+name);
 if(cutsceneLocked)return;
 if(name==='upgrade'){
  const tier=combatFX.upgradeStick(3);
  if(!tier){message('NEED 3 ESSENCE · MAX STAFF TIER IS V');}
  else{staffReachBonus=Math.min(1.1,staffReachBonus+.25);maxStamina=Math.min(150,maxStamina+10);stamina=maxStamina;message('RUYI STAFF ASCENDED · TIER '+tier+' · REACH + STAMINA');updateHud();}
  return;
 }
 if(name==='guard'){guarding=!guarding;message(guarding?'GUARD RAISED':'GUARD LOWERED');return;}
 if(name==='special'){startFinisher();return;}
 if(name==='pillar'){startPillarStance();return;}
 if(name==='water'){launchWaterBlade();return;}
 if(name==='light')startAttack(false);
 if(name==='heavy')startAttack(true);
 if(name==='dodge'&&started&&dodge<=0){
  if(stamina<24){message('LOW STAMINA · CANNOT DODGE');return;}
  stamina-=24;activeHeroAnim?.play(ANIM_STATES.DODGE,0.04);dodge=.42;invuln=.34;
  const forward=new THREE.Vector3(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));
  hero.position.addScaledVector(forward,2.25);clampToMountainPath(hero.position);message('ASH STEP');
 }
 if(name==='lock'){locked=locked?null:acquire();message(locked?'TARGET LOCKED':'TARGET RELEASED');}
}
if(urlParams.get('test')==='1'){
 window.__SHADOWS_TEST__=Object.freeze({
  snapshot(){
   const save=combatFX.getSave();
   return {
    started,phase,health,focus,stamina,maxStamina,guarding,staffReachBonus,dodge,invuln,journey:mountainProgression.getState(),fighterState,
    hero:{x:hero.position.x,y:hero.position.y,z:hero.position.z,rotationY:hero.rotation.y},
    models:{...modelsReady},
    world:{arenaVisible:arena.visible,skylineVisible:skyline.visible,arenaCenterZ:arena.position.z,pillarInstances:pillars.count,peakInstances:peaks.count},
    enemies:enemies.map(e=>({boss:e.boss,hp:e.hp,max:e.max,dead:e.dead,mode:e.mode,position:{x:e.mesh.position.x,z:e.mesh.position.z}})),
    attack:attack?{t:attack.t,duration:attack.duration,heavy:attack.heavy,hit:attack.hit}:null,
    locked:locked&&!locked.dead?{boss:locked.boss,hp:locked.hp,distance:hero.position.distanceTo(locked.mesh.position),rotationY:hero.rotation.y}:null,
    message:$('message')?.textContent||'',
    save,pickups:essencePickups.getState(),
    renderer:{pixelRatio:renderer.getPixelRatio(),fps:auditState.fps,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,contextLost}
   };
  }
 });
}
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
 if(button.dataset.action==='guard'){guardPointerHeld=true;guarding=true;message('GUARD RAISED');return;}
 action(button.dataset.action);
},{passive:false});
actionRoot?.addEventListener('pointerup',e=>{if(guardPointerHeld){guardPointerHeld=false;guarding=false;message('GUARD LOWERED');}});
actionRoot?.addEventListener('pointercancel',e=>{if(guardPointerHeld){guardPointerHeld=false;guarding=false;message('GUARD LOWERED');}});
actionRoot?.addEventListener('click',e=>{
 const button=e.target.closest('button[data-action]');
 if(!button||!actionRoot.contains(button))return;
 if(performance.now()-lastActionPointerAt<700){e.preventDefault();return;}
 e.preventDefault();if(button.dataset.action==='guard'){guarding=!guarding;message(guarding?'GUARD RAISED':'GUARD LOWERED');return;}action(button.dataset.action);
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
 const rawDt=Math.min(clock.getDelta(),.04);
 const dt=hitStop>0?0:rawDt;
 hitStop=Math.max(0,hitStop-rawDt);
 elapsed+=rawDt;
 const t=elapsed;
 try{activeHeroAnim?.update(dt);}catch(error){console.error('[SHADOWS] HERO ANIMATION UPDATE',error);auditNote('HERO ANIMATION UPDATE ERROR');}
 try{activeBossAnim?.update(dt);}catch(error){console.error('[SHADOWS] BOSS ANIMATION UPDATE',error);auditNote('BOSS ANIMATION UPDATE ERROR');}
if(started){if(phase==='cinematic'){cutsceneFSM.update(rawDt);}
if(phase==='combat'||phase==='boss'||phase==='finisher'){whiteClad?.update(dt,hero);jinchi?.update(dt,hero);
const forward=frameForward.set(Math.sin(camYaw),0,Math.cos(camYaw));const right=frameRight.set(forward.z,0,-forward.x);const input=frameInput.set(0,0,0);if(!cutsceneLocked&&phase!=='finisher'&&heroStagger<=0)input.copy(right).multiplyScalar(stick.x).addScaledVector(forward,-stick.y);if(input.lengthSq()>.01){input.normalize();hero.rotation.y=Math.atan2(input.x,input.z);hero.position.addScaledVector(input,dt*4.6);clampToMountainPath(hero.position);}
if(!cutsceneLocked&&locked&&!locked.dead&&Math.hypot(stick.x,stick.y)<.12&&phase!=='finisher'){const dx=locked.mesh.position.x-hero.position.x,dz=locked.mesh.position.z-hero.position.z;const wanted=Math.atan2(dx,dz);hero.rotation.y+=Math.atan2(Math.sin(wanted-hero.rotation.y),Math.cos(wanted-hero.rotation.y))*Math.min(1,dt*2.8);}
if(finisherActive){staffEchoFinisher.update(dt);}
if(attack){attack.t+=dt;if(attack.t>.18&&attack.t<attack.duration*.72&&!attack.hit){attack.hit=true;const target=locked&&!locked.dead?locked:acquire();if(target)damage(target,attack.heavy);}if(attack.t>=attack.duration)attack=null;}
if(heroStagger>0){heroStagger=Math.max(0,heroStagger-dt);if(heroStagger===0&&fighterState==='stagger')fighterState='idle';}if(dodge>0){dodge=Math.max(0,dodge-dt);fighterState='dodge';}else if(!attack&&fighterState!=='stagger')fighterState=input.lengthSq()>.01?'move':'idle';
if(phase!=='finisher'&&!attack&&dodge<=0&&fighterState!=='stagger')activeHeroAnim?.play(input.lengthSq()>.01?ANIM_STATES.RUN:ANIM_STATES.IDLE,0.14);if(invuln>0)invuln-=dt;if(pillarStance>0)pillarStance=Math.max(0,pillarStance-dt);if(shockwaveCooldown>0)shockwaveCooldown=Math.max(0,shockwaveCooldown-dt);if(comboClock>0)comboClock-=dt;else combo=0;if(guarding){stamina=Math.max(0,stamina-dt*16);if(stamina<=0){guarding=false;message('GUARD BROKEN · STAMINA EMPTY');}}else if(!attack&&dodge<=0)stamina=Math.min(maxStamina,stamina+dt*18);
for(const e of enemies){if(e.dead||phase==='finisher')continue;const v=frameEnemyVector.copy(hero.position).sub(e.mesh.position);v.y=0;const dist=v.length();e.mesh.rotation.y=Math.atan2(v.x,v.z);e.timer-=dt;
if(e.mode==='stagger'){if(e.timer<=0)e.mode='approach';}
else if(e.mode==='approach'){if(dist>2.5)e.mesh.position.addScaledVector(v.normalize(),dt*(e.boss?1.35:1.65));else{e.mode='windup';e.timer=e.boss?1.15:.82;if(e.boss)whiteClad?.setCombatState('TELEGRAPH');combatFX.telegraph(e.mesh.position,e.boss);combatFX.audioFX('whoosh');message(e.boss?'WARDEN · CRUSHING TELL':'SENTINEL · ATTACK TELL');}}
else if(e.mode==='windup'&&e.timer<=0){e.mode='strike';e.timer=.24;if(e.boss){whiteClad?.setCombatState('STRIKE');if(e.phase>=2)combatFX.bossSlam(e.mesh.position);}}
else if(e.mode==='strike'){if(e.timer<=0){if(dist<3.15&&invuln<=0){let incoming=(e.boss?23:12)*(pillarStance>0?.55:1);if(guarding&&stamina>0){stamina=Math.max(0,stamina-22);incoming*=.32;message('GUARD ABSORBS THE IMPACT');}health=Math.max(0,health-incoming);combatFX.damageFlash();heroStagger=.28;fighterState='stagger';activeHeroAnim?.play(ANIM_STATES.HIT,0.05);if(!guarding)message('YOU ARE STRUCK');}else if(dist<3.15&&invuln>0){focus=Math.min(100,focus+16);message('PERFECT ASH STEP · FOCUS +');}e.mode='recover';e.timer=e.boss?.95:.7;}}
else if(e.mode==='recover'&&e.timer<=0){e.mode='approach';if(e.boss)whiteClad?.setCombatState('ADVANCE');}
if(e.boss&&e.hp<e.max*.66&&e.phase===1){e.phase=2;combatFX.bossPhase(2,e.mesh.position);jinchi?.setWeaponMode('WAND');$('phase').textContent='CINDER WARDEN · PHASE II';message('THE WARDEN IGNITES');e.mesh.scale.setScalar(1.12);}
if(e.boss&&e.hp<e.max*.33&&e.phase===2){e.phase=3;combatFX.bossPhase(3,e.mesh.position);$('phase').textContent='CINDER WARDEN · PHASE III';message('THE HEAVENS BREAK OPEN');}
}
if(health<=0){phase='down';message('FALLEN · TAP ENTER THE FORGE TO RETURN');}
updateMountainProgression();const collectedEssence=essencePickups.update(rawDt,hero.position,t);if(collectedEssence){combatFX.recordEssence(collectedEssence);message('ESSENCE ABSORBED · +'+collectedEssence);}
if(phase==='boss'&&boss&&!boss.dead&&boss.hp<boss.max*.66)mythicFlight.setMood(DEITY_MOODS.JUDGMENT,.8);if(phase==='boss'&&boss&&!boss.dead&&boss.hp<boss.max*.33)mythicFlight.setMood(DEITY_MOODS.WRATH,1);
if(boss?.dead){combatFX.recordTime(Math.round(elapsed*1000));phase='victory';$('objective').textContent='THE FIRST EMBER IS YOURS';message('VICTORY · THE FORGE REMEMBERS');}
updateHud();
}
}
if(!started){const orbit=t*.035;camera.position.set(Math.sin(orbit)*22,11+Math.sin(orbit*.7)*1.2,23+Math.cos(orbit)*3);camera.lookAt(0,2.5,-10);}
if(phase!=='cinematic')mythicFlight.update(1,t);watcher.rotation.y=Math.sin(t*.13)*.08;const breath=1+Math.sin(t*.72)*.018;watcher.scale.setScalar(3.1*breath);mythicFlight.updateMood(t);if(gazeBeams.visible){gazeBeams.rotation.y=Math.sin(t*.22)*.22;gazeBeams.position.x=Math.sin(t*.17)*1.2;}halo.rotation.z=t*.08;const focusTarget=locked&&!locked.dead?locked.mesh.position:hero.position;if(started&&phase!=='finisher'){if(phase!=='cinematic'){if(arenaIntroCamera>0){arenaIntroCamera=Math.max(0,arenaIntroCamera-dt);camera.position.lerp(frameCameraPreset,1-Math.exp(-dt*1.8));camera.lookAt(0,1.4,-3);}else{const forward=frameForward.set(Math.sin(camYaw),0,Math.cos(camYaw));const desired=frameDesired.set(hero.position.x-forward.x*8.2,hero.position.y+3.8,hero.position.z-forward.z*8.2);desired.x=THREE.MathUtils.clamp(desired.x,-28,28);desired.z=THREE.MathUtils.clamp(desired.z,-148,18);const cameraEnemy=locked&&!locked.dead?locked:(phase==='boss'&&boss&&!boss.dead?boss:acquire());const look=frameLook.set(hero.position.x+forward.x*1.5,1.5,hero.position.z+forward.z*1.5);if(cameraEnemy){const targetLook=frameTargetLook.set(cameraEnemy.mesh.position.x,1.65,cameraEnemy.mesh.position.z);look.lerp(targetLook,.28);}frameRayDirection.copy(desired).sub(look).normalize();cameraRaycaster.set(look,frameRayDirection);cameraRaycaster.far=desired.distanceTo(look);cameraHits.length=0;if(!(isMobile||LITE_MODE))cameraRaycaster.intersectObjects(arena.children,true,cameraHits);if(cameraHits.length){const safe=Math.max(4.8,cameraHits[0].distance-.9);frameCameraOffset.copy(cameraRaycaster.ray.direction).multiplyScalar(safe);desired.copy(look).add(frameCameraOffset);}desired.x=THREE.MathUtils.clamp(desired.x,-28,28);desired.z=THREE.MathUtils.clamp(desired.z,-148,18);camera.position.lerp(desired,1-Math.exp(-dt*6));camera.lookAt(look);}}}if(started&&phase!=='finisher'){hero.rotation.x=THREE.MathUtils.clamp(hero.rotation.x*.7,-.18,.18);hero.rotation.z=THREE.MathUtils.clamp(hero.rotation.z*.7,-.18,.18);hero.position.y=0;for(const enemy of enemies){if(!enemy.dead){enemy.mesh.rotation.x=THREE.MathUtils.clamp(enemy.mesh.rotation.x*.7,-.18,.18);enemy.mesh.rotation.z=THREE.MathUtils.clamp(enemy.mesh.rotation.z*.7,-.18,.18);enemy.mesh.position.y=0;}}}else if(started&&phase==='finisher'){for(const enemy of enemies){if(!enemy.dead){enemy.mesh.rotation.x=THREE.MathUtils.clamp(enemy.mesh.rotation.x*.7,-.18,.18);enemy.mesh.rotation.z=THREE.MathUtils.clamp(enemy.mesh.rotation.z*.7,-.18,.18);enemy.mesh.position.y=0;}}}
updateWaterWaves(rawDt);combatFX.update(rawDt);if(shake>0){camera.position.x+=(Math.random()-.5)*shake;camera.position.y+=(Math.random()-.5)*shake;shake=Math.max(0,shake-dt);}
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
 essencePickups.dispose();
 staffEchoFinisher.dispose();
});
// One synchronous first frame prevents a blank WebView while the RAF loop wakes up.
try{renderer.render(scene,camera);}catch(firstFrameError){console.error('[SHADOWS FIRST FRAME]',firstFrameError);}
loop();updateHud();
