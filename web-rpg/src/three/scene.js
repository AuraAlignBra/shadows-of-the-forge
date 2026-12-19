import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const mat=(color,roughness=.78,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const palette={grass:['#344a32','#3b5236','#40583a'],path:['#665747','#71604e','#5d4f43'],stone:['#34343b','#3c3a40','#454149'],water:'#244e61'};
const geo={head:new RoundedBoxGeometry(1.42,1.28,1.12,5,.22),sphere:new THREE.SphereGeometry(1,18,14),small:new THREE.SphereGeometry(1,12,10),box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(1,1,1,12),cone:new THREE.ConeGeometry(1,1,8),torus:new THREE.TorusGeometry(.5,.06,8,24),shadow:new THREE.CircleGeometry(1,24)};
function mesh(g,m,p,pos=V(),scale=V(1,1,1),rot){const o=new THREE.Mesh(g,m);o.position.copy(pos);o.scale.copy(scale);if(rot)o.rotation.set(...rot);p.add(o);return o;}

function createVinylFigure({skin='#b97850',coat='#263e4b',accent='#d58a45',hair='#211d22',boots='#30282b',scale=1,kind='hero'}={}){
 const root=new THREE.Group();root.scale.setScalar(scale);const M={skin:mat(skin,.48),coat:mat(coat),accent:mat(accent,.48,.08),hair:mat(hair),boots:mat(boots),dark:mat('#17171b',.28),shine:mat('#fff2d5',.22),metal:mat('#b8a17c',.3,.65),cloak:mat(kind==='boss'?'#542b2b':'#1b2934')};
 const body=new THREE.Group();root.add(body);
 const torso=mesh(geo.sphere,M.coat,body,V(0,.86,0),V(.42,kind==='hero'?.68:.52,.31));
 mesh(geo.sphere,M.cloak,body,V(0,.84,-.23),V(.49,kind==='hero'?.63:.55,.13));
 mesh(geo.sphere,M.accent,body,V(0,.92,.292),V(.18,.22,.035));
 mesh(geo.box,M.boots,body,V(0,.55,.30),V(.68,.105,.07));mesh(geo.box,M.metal,body,V(0,.56,.35),V(.13,.12,.035));
 mesh(geo.sphere,M.accent,body,V(-.39,1.08,0),V(.22,.19,.23));mesh(geo.sphere,M.accent,body,V(.39,1.08,0),V(.22,.19,.23));
 mesh(geo.box,M.boots,body,V(-.37,.66,.04),V(.22,.29,.27));mesh(geo.box,M.metal,body,V(-.37,.67,.19),V(.1,.12,.035));
 const headPivot=new THREE.Group();headPivot.position.set(0,kind==='hero'?1.68:1.53,0);if(kind==='hero')headPivot.scale.set(.62,.68,.64);body.add(headPivot);
 mesh(geo.head,M.skin,headPivot,V(),V(1,1,1));
 mesh(geo.sphere,M.hair,headPivot,V(0,.49,-.02),V(.79,.31,.69));
 mesh(geo.sphere,M.hair,headPivot,V(-.49,.30,.25),V(.26,.32,.34));
 mesh(geo.sphere,M.hair,headPivot,V(.48,.28,.28),V(.27,.31,.33));
 mesh(geo.sphere,M.dark,headPivot,V(-.285,.02,.585),V(.13,.17,.075));
 mesh(geo.sphere,M.dark,headPivot,V(.285,.02,.585),V(.13,.17,.075));
 mesh(geo.sphere,M.shine,headPivot,V(-.31,.075,.65),V(.028,.035,.018));
 mesh(geo.sphere,M.shine,headPivot,V(.26,.075,.65),V(.028,.035,.018));
 if(kind==='hero'){
  const emberMark=new THREE.MeshStandardMaterial({color:'#ffbd73',emissive:'#9d3d19',emissiveIntensity:1.15,roughness:.32,metalness:.12});
  mesh(geo.cone,M.accent,headPivot,V(0,.31,.61),V(.075,.14,.055),[0,0,Math.PI]);
  mesh(geo.small,emberMark,headPivot,V(0,.29,.665),V(.055,.075,.025));
  mesh(geo.torus,M.metal,headPivot,V(0,.31,.61),V(.12,.12,.025),[0,0,0]);
  mesh(geo.small,emberMark,body,V(0,1.03,.38),V(.09,.12,.045));
  mesh(geo.box,M.accent,body,V(-.08,.82,.34),V(.11,.42,.04),[0,0,-.28]);
 }
 
 const legL=new THREE.Group(),legR=new THREE.Group();legL.position.set(-.19,.43,0);legR.position.set(.19,.43,0);body.add(legL,legR);
 for(const leg of [legL,legR]){mesh(geo.cylinder,M.coat,leg,V(0,-.17,0),V(.13,kind==='hero'?.5:.38,.13));mesh(geo.sphere,M.boots,leg,V(0,kind==='hero'?-.4:-.31,.09),V(.17,.12,.25));}
 const armL=new THREE.Group(),armR=new THREE.Group();armL.position.set(-.43,1.02,0);armR.position.set(.43,1.02,0);body.add(armL,armR);
 for(const arm of [armL,armR]){mesh(geo.sphere,M.coat,arm,V(0,-.2,0),V(.17,kind==='hero'?.38:.34,.17));mesh(geo.sphere,M.skin,arm,V(0,-.41,.025),V(.14,.14,.14));}
 const weapon=new THREE.Group();weapon.position.set(.54,.64,.08);weapon.rotation.z=-.45;body.add(weapon);
 mesh(geo.cylinder,M.boots,weapon,V(0,-.05,0),V(.07,.22,.07));mesh(geo.box,M.metal,weapon,V(0,.13,0),V(.28,.055,.09));mesh(geo.cone,M.metal,weapon,V(0,.48,0),V(.12,.42,.075));mesh(geo.sphere,M.accent,weapon,V(0,-.17,0),V(.09,.09,.09));
 mesh(geo.torus,M.accent,body,V(0,1.16,0),V(.43,.43,.18),[Math.PI/2,0,0]);
 // Layered costume work: readable silhouette accents, stitched panels and practical gear.
 const leather=mat('#382a25',.88), trim=mat('#d7b77e',.42,.18), cloth=mat(kind==='boss'?'#652e2b':'#344a50',.9);
 mesh(geo.box,leather,body,V(0,.65,.318),V(.72,.13,.055));
 mesh(geo.box,trim,body,V(0,.65,.354),V(.13,.15,.035));
 mesh(geo.box,leather,body,V(-.25,.67,.34),V(.13,.2,.075),[0,0,-.12]);
 mesh(geo.box,leather,body,V(.25,.67,.34),V(.13,.2,.075),[0,0,.12]);
 mesh(geo.box,trim,body,V(-.29,.83,.31),V(.045,.27,.035),[0,0,-.24]);
 mesh(geo.box,trim,body,V(.29,.83,.31),V(.045,.27,.035),[0,0,.24]);
 mesh(geo.box,cloth,body,V(0,.98,.326),V(.16,.31,.045),[0,0,-.2]);
 mesh(geo.box,trim,body,V(0,.99,.356),V(.035,.28,.018),[0,0,-.2]);
 mesh(geo.sphere,M.accent,body,V(-.46,1.12,.02),V(.24,.14,.25));
 mesh(geo.sphere,M.metal,body,V(-.47,1.17,.18),V(.17,.075,.16));
 mesh(geo.sphere,leather,body,V(.46,1.11,.02),V(.22,.13,.23));
 mesh(geo.box,leather,body,V(.48,.49,.19),V(.2,.2,.18),[0,0,-.12]);
 mesh(geo.box,trim,body,V(.48,.49,.292),V(.1,.09,.025));
 mesh(geo.sphere,trim,headPivot,V(0,.59,.02),V(.17,.12,.18));
 mesh(geo.box,M.dark,headPivot,V(-.285,.205,.645),V(.18,.045,.035),[0,0,-.12]);
 mesh(geo.box,M.dark,headPivot,V(.285,.205,.645),V(.18,.045,.035),[0,0,.12]);
 mesh(geo.box,mat('#71453b'),headPivot,V(0,-.235,.605),V(.18,.025,.025));
 mesh(geo.shadow,new THREE.MeshBasicMaterial({color:'#08090b',transparent:true,opacity:.24,depthWrite:false}),root,V(0,.094,0),V(.58,.43,1),[-Math.PI/2,0,0]);
 if(kind!=='hero')mesh(geo.cylinder,mat('#4b3b31',.5,.2),root,V(0,.035,0),V(.42,.07,.42));
 root.userData={body,headPivot,legL,legR,armL,armR,weapon,materials:M,flashMeshes:[torso],kind};return root;
}
function createFigureObject(o){
 const styles={
  elder:{skin:'#b97e63',coat:'#6b5261',accent:'#d6b36e',hair:'#c6c0b0'},
  healer:{skin:'#e0ad88',coat:'#e2d8bd',accent:'#78a99a',hair:'#6d5144'},
  merchant:{skin:'#a96d4c',coat:'#72533c',accent:'#d49b4e',hair:'#2a2020'},
  scout:{skin:'#b77c59',coat:'#3f5961',accent:'#c07a45',hair:'#30262a'},
  husk:{skin:'#8d8b79',coat:'#5a514c',accent:'#a65a3c',hair:'#302a29'},
  wisp:{skin:'#d5a36d',coat:'#7b493e',accent:'#f3b45b',hair:'#e5bd83'},
  knight:{skin:'#9b9a92',coat:'#4c5660',accent:'#a9a9a0',hair:'#262c32'},
  boss:{skin:'#a85d42',coat:'#442b30',accent:'#ed8a43',hair:'#241d24'}
 };
 const isBoss=o.type==='boss',type=o.enemy||o.type,figure=createVinylFigure({...styles[type]||styles.scout,scale:isBoss?1.45:o.type==='enemy'?1.02:.9,kind:isBoss?'boss':'npc'});
 const head=figure.userData.headPivot,body=figure.userData.body,trim=mat('#d8b477',.4,.28),leather=mat('#3a2a24',.9),dark=mat('#242329',.42),metal=mat('#aeb8b8',.28,.72);
 // NPCs and enemies get different silhouettes and signature equipment, not just palette swaps.
 if(type==='elder'){
  mesh(geo.sphere,figure.userData.materials.skin,head,V(0,-.25,.58),V(.22,.29,.12));
  mesh(geo.cone,figure.userData.materials.skin,head,V(0,-.43,.58),V(.17,.27,.11),[Math.PI,0,0]);
  mesh(geo.sphere,figure.userData.materials.hair,head,V(0,.48,-.05),V(.82,.25,.7));
  mesh(geo.torus,trim,head,V(0,.42,0),V(.62,.62,.13),[Math.PI/2,0,0]);
  mesh(geo.cylinder,leather,body,V(-.57,.62,-.04),V(.045,.68,.045),[0,0,-.08]);
  mesh(geo.sphere,trim,body,V(-.57,1.02,-.04),V(.12,.12,.12));
 }else if(type==='healer'){
  mesh(geo.sphere,figure.userData.materials.cloak,head,V(0,.04,-.22),V(.82,.82,.55));
  mesh(geo.torus,trim,head,V(0,.02,.04),V(.68,.72,.13),[Math.PI/2,0,0]);
  mesh(geo.box,figure.userData.materials.accent,body,V(0,.72,.35),V(.22,.34,.05));
  mesh(geo.sphere,trim,body,V(0,1.18,.02),V(.13,.13,.13));
 }else if(type==='merchant'){
  mesh(geo.cylinder,leather,head,V(0,.55,0),V(.48,.075,.42));
  mesh(geo.cylinder,figure.userData.materials.accent,head,V(0,.67,0),V(.3,.2,.3));
  mesh(geo.box,leather,body,V(0,.78,.36),V(.55,.42,.07));
  mesh(geo.box,trim,body,V(0,.78,.405),V(.09,.28,.025));
  mesh(geo.box,leather,body,V(-.48,.48,.18),V(.23,.25,.22));
  mesh(geo.box,trim,body,V(-.48,.49,.30),V(.14,.12,.025));
 }else if(type==='scout'){
  mesh(geo.sphere,figure.userData.materials.cloak,head,V(0,.12,-.2),V(.83,.82,.55));
  mesh(geo.torus,figure.userData.materials.accent,head,V(0,.05,.03),V(.68,.7,.12),[Math.PI/2,0,0]);
  mesh(geo.cylinder,leather,body,V(-.49,.9,-.18),V(.12,.42,.12),[0,0,-.2]);
  mesh(geo.cone,trim,body,V(-.49,1.34,-.18),V(.13,.16,.13));
  mesh(geo.box,trim,body,V(.05,.91,.36),V(.07,.4,.035),[0,0,-.28]);
 }else if(type==='husk'){
  for(const side of [-1,1]){
   mesh(geo.cone,dark,body,V(side*.42,1.24,0),V(.16,.4,.16),[0,0,side*.6]);
   mesh(geo.cone,figure.userData.materials.accent,head,V(side*.54,.15,.12),V(.13,.28,.13),[0,0,side*.65]);
  }
  mesh(geo.sphere,figure.userData.materials.accent,body,V(0,.88,.34),V(.17,.22,.07));
 }else if(type==='wisp'){
  const glow=new THREE.MeshBasicMaterial({color:'#ffb45e',transparent:true,opacity:.7});
  for(let i=0;i<3;i++){const a=i*Math.PI*2/3;mesh(geo.sphere,glow,head,V(Math.cos(a)*.63,.12+Math.sin(a)*.18,-.02),V(.11,.18,.11));}
  const wispRing=mesh(geo.torus,glow,figure,V(0,.78,0),V(.72,.72,.12),[Math.PI/2,0,0]);wispRing.material.depthWrite=false;
 }else if(type==='knight'){
  mesh(geo.sphere,metal,head,V(0,.12,-.04),V(.79,.8,.68));
  mesh(geo.box,dark,head,V(0,-.04,.61),V(.57,.15,.08));
  mesh(geo.box,trim,head,V(0,.2,.63),V(.58,.06,.06));
  mesh(geo.cone,metal,head,V(0,.68,0),V(.16,.34,.16));
  mesh(geo.box,metal,body,V(0,1.05,.34),V(.62,.17,.08));
 }else if(type==='boss'){
  for(const side of [-1,1])mesh(geo.cone,trim,body,V(side*.52,1.18,-.02),V(.22,.48,.22),[0,0,side*.5]);
  mesh(geo.sphere,figure.userData.materials.accent,body,V(0,.9,.36),V(.22,.25,.09));
 }
 // The hero alone keeps the collectible vinyl proportions. Town NPCs use a taller,
 // more human silhouette; hostile creatures get the uncanny grey-alien facial language.
 const isNpc=['elder','healer','merchant','scout'].includes(type);
 const isAlien=['husk','wisp','knight'].includes(type);
 if(isNpc){head.scale.set(.78,.84,.8);body.scale.y=1.1;figure.userData.legL.scale.y=1.12;figure.userData.legR.scale.y=1.12;}
 if(isAlien){
  figure.userData.materials.hair.color.set('#c8ceca');
  figure.userData.materials.skin.color.set(type==='wisp'?'#aebdb8':'#aeb7b3');
  figure.userData.materials.coat.color.set(type==='wisp'?'#394b50':'#465054');
  const obsidian=mat('#10171b',.16,.18);
  mesh(geo.sphere,obsidian,head,V(-.29,.025,.645),V(.19,.205,.105));
  mesh(geo.sphere,obsidian,head,V(.29,.025,.645),V(.19,.205,.105));
  const glint=new THREE.MeshBasicMaterial({color:'#78979a'});
  mesh(geo.small,glint,head,V(-.34,.09,.735),V(.025,.035,.012));
  mesh(geo.small,glint,head,V(.24,.09,.735),V(.025,.035,.012));
 }
 figure.userData.characterType=type;
 const group=new THREE.Group();group.add(figure);group.userData={figure,kind:o.type};
 if(isBoss){
  const crown=mat('#d27a39',.3,.7),divineGold=mat('#e4bc73',.24,.82),obsidian=mat('#281d25',.34,.55);
  for(let i=-1;i<=1;i++)mesh(geo.cone,crown,figure,V(i*.32,2.48,0),V(.12,.34,.12),[0,0,i*.12]);
  // God-king silhouette: broad relic pauldrons, a layered breastplate and a floating halo.
  mesh(geo.sphere,obsidian,figure,V(-.62,1.18,0),V(.34,.22,.34));
  mesh(geo.sphere,obsidian,figure,V(.62,1.18,0),V(.34,.22,.34));
  mesh(geo.sphere,divineGold,figure,V(-.62,1.23,.18),V(.27,.12,.22));
  mesh(geo.sphere,divineGold,figure,V(.62,1.23,.18),V(.27,.12,.22));
  mesh(geo.box,divineGold,figure,V(0,1.03,.39),V(.34,.42,.09));
  const halo=mesh(geo.torus,divineGold,group,V(0,2.35,-.08),V(.92,.92,.12),[Math.PI/2,0,0]);
  halo.material.emissive=new THREE.Color('#8b4a1f');halo.material.emissiveIntensity=.42;
  const aura=mesh(geo.torus,mat('#d46a32',.45,.15),group,V(0,.12,0),V(1.2,1.2,.2),[Math.PI/2,0,0]);aura.material.transparent=true;aura.material.opacity=.45;group.userData.aura=aura;group.userData.halo=halo;
}
 return group;
}
function addTorch(parent,x,z){mesh(geo.cylinder,mat('#514036'),parent,V(x,.48,z),V(.10,.78,.10));const flame=mesh(geo.sphere,new THREE.MeshBasicMaterial({color:'#ff9a43'}),parent,V(x,.98,z),V(.13,.24,.13));const core=mesh(geo.sphere,new THREE.MeshBasicMaterial({color:'#ffe4a2'}),parent,V(x,1.02,z+.025),V(.055,.14,.055));const light=new THREE.PointLight('#ff9a4b',1.25,5,2);light.position.set(x,1.15,z);parent.add(light);return {flame,core,light,seed:x*13+z*7};}

export function createWorld3D(canvas){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.35));renderer.setSize(window.innerWidth,window.innerHeight,false);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.shadowMap.enabled=false;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#17191b');scene.fog=new THREE.FogExp2('#17191b',.026);
 const camera=new THREE.PerspectiveCamera(54,window.innerWidth/window.innerHeight,.1,180);camera.position.set(0,3.1,-6);camera.lookAt(0,1.1,0);
 scene.add(new THREE.HemisphereLight('#d9e4f0','#40352d',2));const sun=new THREE.DirectionalLight('#ffe2bd',2.2);sun.position.set(-7,13,8);scene.add(sun);const fill=new THREE.DirectionalLight('#7997ba',.7);fill.position.set(8,7,-8);scene.add(fill);
 const worldGroup=new THREE.Group(),objectGroup=new THREE.Group(),actorGroup=new THREE.Group(),fxGroup=new THREE.Group(),introGroup=new THREE.Group();scene.add(worldGroup,objectGroup,actorGroup,fxGroup,introGroup);introGroup.visible=false;
 const player=createVinylFigure({skin:'#b97850',coat:'#263e4b',accent:'#d58a45',hair:'#211d22',boots:'#30282b'});actorGroup.add(player);
 const torchLights=[],objectNodes=new Map(),particles=[],waterWaves=[];let target=V(11.5,0,12.5),walking=false,facing=0,cameraFacing=0,introActive=false,introTime=0,introCallback=null,attackClock=0,attackStyle=0,dodgeClock=0,guardClock=0,flashClock=0,combatFocus=null,shakeTime=0,shakePower=0,reducedMotion=false;
 const sharedGeometries=new Set(Object.values(geo));
 function disposeGroup(group){const materials=new Set();group.traverse(node=>{if(node.geometry&&!sharedGeometries.has(node.geometry))node.geometry.dispose();if(node.material){for(const material of Array.isArray(node.material)?node.material:[node.material])materials.add(material);}});materials.forEach(material=>material.dispose());group.clear();}
 function fit(){const w=Math.max(1,window.innerWidth),h=Math.max(1,window.innerHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));}
 window.addEventListener('resize',fit);
 function batch(geometry,material,items,scaleFn){if(!items.length)return null;const m=new THREE.InstancedMesh(geometry,material,items.length),dummy=new THREE.Object3D();m.instanceMatrix.setUsage(THREE.StaticDrawUsage);items.forEach((it,i)=>{dummy.position.set(it.x,it.y??0,it.z);dummy.scale.copy(scaleFn?scaleFn(it):V(1,1,1));dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(it.color)m.setColorAt(i,new THREE.Color(it.color));});m.instanceMatrix.needsUpdate=true;worldGroup.add(m);return m;}
 function buildMap(id,data,objects){
  disposeGroup(worldGroup);disposeGroup(objectGroup);torchLights.length=0;waterWaves.length=0;objectNodes.clear();
  const floors={grass:[],path:[],stone:[],water:[]},walls=[],trees=[],foam=[];
  for(let z=0;z<data.h;z++)for(let x=0;x<data.w;x++){
   const t=data.tiles[z]?.[x]||'#',tile={x:x+.5,z:z+.5};
   if(t==='#'){walls.push({...tile,y:.82,color:['#29292c','#323034','#28282b'][(x*7+z*3)%3]});continue;}
   if(t==='w'){floors.water.push({...tile,y:-.06,color:palette.water});foam.push(tile);continue;}
   if(t==='t'){floors.grass.push({...tile,color:palette.grass[(x+z)%3]});trees.push(tile);continue;}
   const arr=id==='dungeon'?floors.stone:t==='.'?floors.path:floors.grass;
   arr.push({...tile,color:(id==='dungeon'?palette.stone:t==='.'?palette.path:palette.grass)[(x*3+z*5)%3]});
  }
  const floorGeo=new THREE.BoxGeometry(1,.18,1);
  for(const [type,items] of Object.entries(floors)){if(!items.length)continue;const material=type==='water'?mat('#315f70',.3,.1):new THREE.MeshStandardMaterial({color:'#fff',roughness:type==='path'?.95:.9});batch(floorGeo,material,items,()=>V(1,1,1));}
  batch(new THREE.BoxGeometry(1,1.65,1),new THREE.MeshStandardMaterial({color:'#fff'}),walls,()=>V(1,1,1));
  if(trees.length){batch(new THREE.CylinderGeometry(.12,.18,.9,7),new THREE.MeshStandardMaterial({color:'#fff'}),trees.map(p=>({...p,y:.42,color:'#574033'})),()=>V(1,1,1));batch(new THREE.IcosahedronGeometry(.72,1),new THREE.MeshStandardMaterial({color:'#fff',roughness:1}),trees.map((p,i)=>({...p,y:1.28,color:['#263d2e','#304a34','#3a5237'][i%3]})),()=>V(1,1.08,1));}
  const ground=mesh(new THREE.PlaneGeometry(data.w+12,data.h+12),mat(id==='dungeon'?'#222126':'#27352b',1),worldGroup,V(data.w/2,-.22,data.h/2),V(1,1,1),[-Math.PI/2,0,0]);
  foam.forEach((p)=>{const m=mesh(geo.box,new THREE.MeshBasicMaterial({color:'#9dc6c8',transparent:true,opacity:.32}),worldGroup,V(p.x,.06,p.z),V(.25,.018,.035));waterWaves.push({mesh:m,seed:p.x*8+p.z*3});});
  const deco=id==='town'?[[9,5],[14,5],[3,9],[20,10]]:id==='dungeon'?[[5,4],[12,3],[20,11],[5,12]]:[[5,3],[16,10],[7,13]];
  deco.forEach(([x,z])=>torchLights.push(addTorch(worldGroup,x-.5,z-.5)));
  for(const o of objects||[]){
   const node=new THREE.Group();node.position.set(o.x+.5,0,o.y+.5);node.userData={data:o,key:o.type+':'+o.x+':'+o.y};
   if(['elder','healer','merchant','scout','enemy','boss'].includes(o.type))node.add(createFigureObject(o));
   else if(o.type==='chest'){const wood=mat('#986039'),gold=mat('#d3a14f',.35,.45);mesh(geo.box,wood,node,V(0,.32,0),V(.66,.48,.5));mesh(geo.box,gold,node,V(0,.56,.02),V(.68,.1,.52));mesh(geo.box,gold,node,V(0,.32,.27),V(.11,.2,.035));}
   else if(o.type==='memory'){const stone=mat('#55535a',.82,.18),rune=mat('#d4a66d',.35,.45);mesh(geo.box,stone,node,V(0,.52,0),V(.58,1.02,.34));mesh(geo.box,rune,node,V(0,.57,.19),V(.07,.64,.035));node.userData.ring=mesh(geo.torus,rune,node,V(0,.72,.22),V(.22,.22,.04));mesh(geo.box,mat('#39363b'),node,V(0,.08,0),V(.82,.16,.52));node.userData.glow=new THREE.PointLight('#d9a66c',.7,3.2,2);node.userData.glow.position.set(0,.82,.45);node.add(node.userData.glow);}
   else if(['gate','door'].includes(o.type)){mesh(geo.box,mat('#514943'),node,V(0,1,0),V(.9,2,.32));mesh(geo.box,mat('#b18a52',.45,.5),node,V(0,1,.19),V(.68,1.72,.08));mesh(geo.box,mat('#2a2422'),node,V(0,1,.245),V(.49,1.48,.035));}
   else if(o.type==='exit'){const ring=mesh(geo.torus,mat('#d09a55',.35,.45),node,V(0,.65,0),V(.62,.62,.15),[Math.PI/2,0,0]);const core=mesh(geo.sphere,new THREE.MeshBasicMaterial({color:'#e6a75e',transparent:true,opacity:.25}),node,V(0,.68,0),V(.34,.48,.08));node.userData.ring=ring;node.userData.core=core;}
   objectGroup.add(node);objectNodes.set(node.userData.key,node);
  }
 }
 function setObjectActive(o,active){const node=objectNodes.get(o.type+':'+o.x+':'+o.y);if(node)node.visible=active;}
 function setPlayer(x,y,walk=false,dir=0){target.set(x,0,y);walking=walk;facing=dir;player.rotation.y=facing;}
 function setEquipment(weaponId,armorId){const m=player.userData.materials;const iron=weaponId==='ironblade',star=weaponId==='starforged',ward=armorId==='ward',plate=armorId==='wardenplate';m.metal.color.set(star?'#f3dfab':iron?'#d9e6ee':plate?'#c78b76':ward?'#9bb9bf':'#b8a17c');m.metal.metalness=star?.9:iron?.82:plate?.72:ward?.68:.65;m.metal.roughness=star?.2:iron?.25:plate?.3:ward?.48:.3;m.cloak.color.set(plate?'#6f3e49':ward?'#496e78':'#1b2934');m.cloak.roughness=plate?.4:ward?.48:.8;}
 function setCombatTarget(x,y){combatFocus=x===null?null:V(x,0,y);}
 function setBossEnraged(active){objectNodes.forEach(n=>{const figure=n.children[0]?.userData?.figure;if(figure?.userData?.kind==='boss'){const m=figure.userData.materials;m.coat.color.set(active?'#742b2c':'#442b30');m.accent.color.set(active?'#ffb04a':'#ed8a43');const aura=n.children[0]?.userData?.aura;if(aura?.material){aura.material.color.set(active?'#ff4b24':'#d46a32');aura.material.opacity=active?.82:.45;}}});}
 function attack(style=0){attackClock=.46;attackStyle=style|0;dodgeClock=0;}function dodge(){dodgeClock=.3;attackClock=0;guardClock=0;}function guard(){guardClock=.9;dodgeClock=0;}function animateObject(o){const n=objectNodes.get(o.type+':'+o.x+':'+o.y);const fig=n?.children[0]?.userData?.figure;if(fig){fig.userData.attackTimer=.72;fig.userData.attackPose=true;}}function shake(power=0.22){if(reducedMotion)return;shakePower=power;shakeTime=.18;}
 function setReducedMotion(value){reducedMotion=!!value;if(reducedMotion){shakeTime=0;shakePower=0;flashClock=0;player.userData.flashMeshes.forEach(m=>m.material.emissive.set('#000000'));}}
 function hitAt(x,y,color='#ffbd72'){const group=new THREE.Group(),material=new THREE.MeshBasicMaterial({color});group.position.set(x,.75,y);fxGroup.add(group);for(let i=0;i<9;i++){const m=mesh(geo.small,material,group,V(),V(.055,.055,.055));const a=i/9*Math.PI*2;m.userData.vel=V(Math.cos(a)*(.8+Math.random()),.5+Math.random()*1.2,Math.sin(a)*(.8+Math.random()));}particles.push({group,life:.55,kind:'burst',material});}
 function damageText(x,y,text,color='#fff0bf'){const c=document.createElement('canvas');c.width=160;c.height=72;const g=c.getContext('2d');g.font='bold 42px system-ui';g.textAlign='center';g.strokeStyle='#231c1a';g.lineWidth=8;g.strokeText(text,80,50);g.fillStyle=color;g.fillText(text,80,50);const texture=new THREE.CanvasTexture(c),sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));sprite.position.set(x,2.2,y);sprite.scale.set(1.35,.6,1);fxGroup.add(sprite);particles.push({group:sprite,life:.9,kind:'text',texture,material:sprite.material});}
 function setFlash(){if(reducedMotion)return;flashClock=.18;player.userData.flashMeshes.forEach(m=>m.material.emissive.set('#7c281b'));}
 function update(dt,time){
  if(introActive){introTime+=dt;const t=Math.min(1,introTime/7.2),ease=t*t*(3-2*t);camera.position.set(0,6.8-2.5*ease,-22+15.5*ease);camera.lookAt(0,3.8+Math.sin(ease*Math.PI)*.42,0);if(introTime>=7.2){introActive=false;introGroup.visible=false;clearIntroGroup();worldGroup.visible=true;objectGroup.visible=true;actorGroup.visible=true;fxGroup.visible=true;const done=introCallback;introCallback=null;if(done)done();}return;}
  const p=player.userData;player.position.x+=(target.x-player.position.x)*Math.min(1,dt*16);player.position.z+=(target.z-player.position.z)*Math.min(1,dt*16);
  p.body.position.y=walking?Math.abs(Math.sin(time*12))*.07:Math.sin(time*2.1)*.025;p.headPivot.rotation.z=walking?Math.sin(time*12)*.025:Math.sin(time*1.4)*.018;
  p.legL.rotation.x=walking?Math.sin(time*12)*.42:0;p.legR.rotation.x=walking?-Math.sin(time*12)*.42:0;p.armL.rotation.x=walking?-Math.sin(time*12)*.18:0;
  if(guardClock>0){guardClock=Math.max(0,guardClock-dt);p.armL.rotation.x=-.9;p.armR.rotation.x=-.55;p.weapon.rotation.z=-1.15;p.body.rotation.y=0;}else if(dodgeClock>0){dodgeClock=Math.max(0,dodgeClock-dt);const lean=dodgeClock/.3;p.body.rotation.z=Math.sin((1-lean)*Math.PI)*-.28;p.armL.rotation.x=.55;p.armR.rotation.x=-.65;p.weapon.rotation.z=-.1;}else if(attackClock>0){attackClock=Math.max(0,attackClock-dt);const progress=1-attackClock/.46,swing=Math.sin(progress*Math.PI),style=attackStyle%5;p.armR.rotation.x=-swing*(1.35+style*.08);p.weapon.rotation.z=-.45-swing*(.82+style*.13);p.body.rotation.y=Math.sin(progress*Math.PI)*(style===4?.32:.12);p.body.rotation.z=0;}else{p.armL.rotation.x=walking?-Math.sin(time*12)*.18:0;p.armR.rotation.x=walking?Math.sin(time*12)*.18:Math.sin(time*1.3)*.04;p.weapon.rotation.z=-.45;p.body.rotation.y=0;p.body.rotation.z=0;}
  if(flashClock>0){flashClock-=dt;if(flashClock<=0)p.flashMeshes.forEach(m=>m.material.emissive.set('#000000'));}
  objectNodes.forEach(n=>{if(n.userData.data?.type==='memory'&&n.userData.glow){const pulse=1+Math.sin(time*2.1+n.position.x)*.09;n.userData.glow.intensity=.55+pulse*.25;if(n.userData.ring)n.userData.ring.scale.set(.22*pulse,.22*pulse,.04);}const fig=n.children[0]?.userData?.figure;if(fig){const u=fig.userData;fig.position.y=Math.sin(time*2.2+n.position.x*1.7)*.025;if(u.kind==='boss')fig.rotation.y=Math.sin(time*.7)*.06;if(u.characterType==='wisp')fig.position.y=.16+Math.sin(time*3.4+n.position.x)*.09;if(u.characterType==='elder')u.headPivot.rotation.x=Math.sin(time*.8)*.025;if(u.characterType==='scout')u.armL.rotation.x=Math.sin(time*1.1)*.035;if(u.characterType==='merchant')u.armR.rotation.x=Math.sin(time*1.7)*.055;if(u.characterType==='knight')fig.rotation.z=Math.sin(time*1.4+n.position.z)*.018;if(u.attackTimer>0){u.attackTimer=Math.max(0,u.attackTimer-dt);const progress=1-u.attackTimer/.72;if(progress<.68){const wind=progress/.68;u.armR.rotation.x=-wind*.82;u.weapon.rotation.z=-.45-wind*.38;}else{const strike=(progress-.68)/.32;u.armR.rotation.x=-.82-strike*.5;u.weapon.rotation.z=-.83-strike*.82;}}else if(u.attackPose){u.attackPose=false;u.armR.rotation.x=0;u.weapon.rotation.z=-.45;}}});
  torchLights.forEach(t=>{const f=1+Math.sin(time*9+t.seed)*.15;t.flame.scale.y=.24*f;t.core.scale.y=.14*f;t.light.intensity=1.15*f;});
  waterWaves.forEach(w=>{w.mesh.position.y=.055+Math.sin(time*2.4+w.seed)*.018;});
  for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;if(p.kind==='burst')p.group.children.forEach(m=>{m.position.addScaledVector(m.userData.vel,dt);m.scale.multiplyScalar(.94);});else{p.group.position.y+=dt*1.15;p.group.material.opacity=Math.max(0,p.life);p.group.scale.multiplyScalar(1+dt*.2);}if(p.life<=0){fxGroup.remove(p.group);if(p.material)p.material.dispose();if(p.texture)p.texture.dispose();particles.splice(i,1);}}
  const yawDelta=Math.atan2(Math.sin(facing-cameraFacing),Math.cos(facing-cameraFacing));cameraFacing+=yawDelta*Math.min(1,dt*3.8);const forward=V(Math.sin(cameraFacing),0,Math.cos(cameraFacing));const desired=V(player.position.x-forward.x*5.7,2.85,player.position.z-forward.z*5.7);camera.position.lerp(desired,Math.min(1,dt*4.2));const look=V(player.position.x+forward.x*1.65,1.35,player.position.z+forward.z*1.65);if(combatFocus)look.lerp(V(combatFocus.x,.95,combatFocus.z),.22);if(shakeTime>0){shakeTime-=dt;const envelope=Math.max(0,shakeTime/.18);camera.position.x+=Math.sin(time*43)*shakePower*envelope*.32;camera.position.y+=Math.sin(time*31)*shakePower*envelope*.14;}camera.lookAt(look);
 }

 function clearIntroGroup(){introGroup.traverse(node=>{if(node.geometry&&!sharedGeometries.has(node.geometry))node.geometry.dispose();if(node.material){for(const m of Array.isArray(node.material)?node.material:[node.material])m.dispose();}});introGroup.clear();}
 function playIntro(onComplete){
  clearIntroGroup();introActive=true;introTime=0;introCallback=onComplete||null;
  worldGroup.visible=false;objectGroup.visible=false;actorGroup.visible=false;fxGroup.visible=false;introGroup.visible=true;
  const stone=new THREE.MeshStandardMaterial({color:'#27272d',roughness:.82,metalness:.18});
  const dark=new THREE.MeshStandardMaterial({color:'#10151b',roughness:.42,metalness:.35});
  const gold=new THREE.MeshStandardMaterial({color:'#b98a4d',roughness:.3,metalness:.78,emissive:'#5b2d12',emissiveIntensity:.7});
  const ember=new THREE.MeshBasicMaterial({color:'#ff9a4b'});
  const glow=new THREE.MeshBasicMaterial({color:'#f2a65a',transparent:true,opacity:.32,side:THREE.DoubleSide,depthWrite:false});
  const floor=mesh(new THREE.PlaneGeometry(46,62),stone,introGroup,V(0,-.18,7),V(1,1,1),[-Math.PI/2,0,0]);
  for(let i=0;i<13;i++){const step=mesh(geo.box,dark,introGroup,V(0,-.05+i*.055,12-i*1.35),V(10-i*.42,.18,1.42));}
  for(const side of [-1,1]){
   mesh(geo.box,stone,introGroup,V(side*4.8,4.2,0),V(1.15,8.4,1.35));
   mesh(geo.cylinder,dark,introGroup,V(side*4.8,4.25,-.78),V(.22,3.25,.22));
   for(let y=1.1;y<7.7;y+=1.55)mesh(geo.torus,gold,introGroup,V(side*4.8,y,-.79),V(.48,.48,.08),[Math.PI/2,0,0]);
   mesh(geo.cone,stone,introGroup,V(side*4.8,8.8,0),V(1.05,1.4,1.05));
   mesh(geo.box,gold,introGroup,V(side*4.8,7.95,.04),V(1.35,.18,1.55));
  }
  mesh(geo.torus,gold,introGroup,V(0,7.1,.05),V(4.95,5.15,.3));
  mesh(geo.torus,stone,introGroup,V(0,7.1,.12),V(4.35,4.55,.26));
  mesh(geo.box,dark,introGroup,V(0,3.1,.28),V(7.5,6.1,.38));
  mesh(geo.box,glow,introGroup,V(0,3.1,.06),V(6.5,5.45,.04));
  for(let i=0;i<9;i++){
   const x=(i-4)*.74;
   mesh(geo.cylinder,gold,introGroup,V(x,.28,-1.8-Math.abs(i-4)*.2),V(.035,.5,.035));
   mesh(geo.sphere,ember,introGroup,V(x,.62,-1.8-Math.abs(i-4)*.2),V(.075,.12,.075));
  }
  const light=new THREE.PointLight('#e88b49',5,30,1.5);light.position.set(0,4.5,-1.2);introGroup.add(light);
  const rim=new THREE.DirectionalLight('#9eb5d0',2.2);rim.position.set(-7,10,-8);introGroup.add(rim);
  const warm=new THREE.DirectionalLight('#e7a15f',2.8);warm.position.set(5,8,5);introGroup.add(warm);
  camera.position.set(0,6.8,-22);camera.lookAt(0,4,0);cameraFacing=0;
 }
 function render(){renderer.render(scene,camera);}function start(loop){renderer.setAnimationLoop(loop);}function stop(){renderer.setAnimationLoop(null);}
 buildMap('town',{w:1,h:1,tiles:['#']},[]);setPlayer(11.5,12.5);
 return {renderer,player,buildMap,setPlayer,setEquipment,setObjectActive,attack,dodge,guard,animateObject,shake,hitAt,damageText,setFlash,setCombatTarget,setBossEnraged,setReducedMotion,playIntro,update,render,start,stop};
}
