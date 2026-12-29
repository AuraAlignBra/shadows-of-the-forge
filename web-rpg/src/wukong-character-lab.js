import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const canvas=document.querySelector('#view');
const status=document.querySelector('#status');
const renderer=new THREE.WebGLRenderer({canvas,antialias:!(/Android|iPhone/i.test(navigator.userAgent)),alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
renderer.setSize(innerWidth,innerHeight,false);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.15;
const scene=new THREE.Scene();
scene.background=new THREE.Color('#101820');
scene.fog=new THREE.Fog('#101820',9,24);
const camera=new THREE.PerspectiveCamera(34,innerWidth/innerHeight,.1,100);
camera.position.set(3.3,2.45,6.8);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,1,0);controls.enableDamping=true;controls.minDistance=3;controls.maxDistance=11;controls.maxPolarAngle=Math.PI*.84;
scene.add(new THREE.HemisphereLight(0xbdd5ef,0x392419,2.1));
const key=new THREE.DirectionalLight(0xffd7a1,3.4);key.position.set(-3,6,5);scene.add(key);
const rim=new THREE.DirectionalLight(0x65c9dc,3);rim.position.set(4,3,-5);scene.add(rim);
const floor=new THREE.Mesh(new THREE.CircleGeometry(4,64),new THREE.MeshStandardMaterial({color:0x182126,roughness:.85,metalness:.15}));floor.rotation.x=-Math.PI/2;floor.position.y=-.025;scene.add(floor);
const ring=new THREE.Mesh(new THREE.TorusGeometry(1.35,.012,8,96),new THREE.MeshBasicMaterial({color:0xb98b4b}));ring.rotation.x=Math.PI/2;ring.position.y=.01;scene.add(ring);

function makeMaterialMaps(kind){
 const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');
 const palettes={
  fur:['#543522','#241810'],bronze:['#76502b','#211b16'],gold:['#e1b45e','#69411e'],
  sash:['#761e27','#250b12'],ivory:['#e4d2a8','#6e5c40'],obsidian:['#252a31','#080b10'],jade:['#24756a','#092d2b'],eyes:['#ffbd42','#7c260c']
 };
 const p=palettes[kind]||palettes.bronze;ctx.fillStyle=p[0];ctx.fillRect(0,0,512,512);
 const grad=ctx.createLinearGradient(0,0,512,512);grad.addColorStop(0,p[0]);grad.addColorStop(1,p[1]);ctx.fillStyle=grad;ctx.fillRect(0,0,512,512);
 let seed=kind.split('').reduce((a,ch)=>a+ch.charCodeAt(0),0);
 const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<(kind==='fur'?1800:1200);i++){const x=rand()*512,y=rand()*512;ctx.globalAlpha=.08+rand()*.18;ctx.strokeStyle=rand()>.5?'#fff1c5':'#090909';ctx.lineWidth=kind==='fur'?1.4:2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(rand()-.5)*8,y+(rand()-.5)*18);ctx.stroke();}
 if(kind==='bronze'||kind==='gold'){ctx.globalAlpha=.28;ctx.strokeStyle='#f4cf86';ctx.lineWidth=2;for(let y=12;y<512;y+=22){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(512,y);ctx.stroke();}for(let x=12;x<512;x+=22){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,512);ctx.stroke();}}
 ctx.globalAlpha=1;const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const r=document.createElement('canvas');r.width=r.height=256;const rc=r.getContext('2d');rc.fillStyle=kind==='gold'?'#777':'#b9b9b9';rc.fillRect(0,0,256,256);for(let i=0;i<1800;i++){rc.fillStyle=rand()>.5?'#eee':'#555';rc.globalAlpha=.15;rc.fillRect(rand()*256,rand()*256,2,2);}rc.globalAlpha=1;const rough=new THREE.CanvasTexture(r);
 return {map,rough};
}
function materialKind(name){const n=name.toLowerCase();if(n.includes('fur'))return'fur';if(n.includes('bronze'))return'bronze';if(n.includes('gold'))return'gold';if(n.includes('crimson'))return'sash';if(n.includes('ivory'))return'ivory';if(n.includes('obsidian'))return'obsidian';if(n.includes('jade'))return'jade';if(n.includes('amber'))return'eyes';return'bronze';}
function upgradeMaterials(root){
 const cache=new Map();
 root.traverse(o=>{if(!o.isMesh)return;const list=Array.isArray(o.material)?o.material:[o.material];const upgraded=list.map(old=>{const kind=materialKind(old.name||'');if(!cache.has(kind)){const maps=makeMaterialMaps(kind);const m=old.clone();m.map=maps.map;m.roughnessMap=maps.rough;m.roughness=kind==='gold'?.28:kind==='bronze'?.42:.78;m.metalness=kind==='gold'?.82:kind==='bronze'?.68:.12;m.needsUpdate=true;cache.set(kind,m);}return cache.get(kind);});o.material=Array.isArray(o.material)?upgraded:upgraded[0];o.castShadow=true;o.receiveShadow=true;});
}
function addArmature(root){
 root.updateMatrixWorld(true);
 const bones={};
 const make=(name,parent,pos)=>{const b=new THREE.Bone();b.name=name;b.position.set(...pos);(parent||root).add(b);bones[name]=b;return b;};
 const hips=make('Hips',null,[0,.82,0]);
 const spine=make('Spine',hips,[0,.22,0]);
 const chest=make('Chest',spine,[0,.28,0]);
 const neck=make('Neck',chest,[0,.28,0]);
 make('Head',neck,[0,.16,0]);
 for(const s of [-1,1]){const side=s<0?'L':'R';const clav=make('Clavicle_'+side,chest,[s*.16,.13,0]);const upper=make('UpperArm_'+side,clav,[s*.19,-.02,0]);const fore=make('Forearm_'+side,upper,[s*.25,-.22,0]);const hand=make('Hand_'+side,fore,[s*.16,-.2,.015]);for(let f=0;f<4;f++){const finger=make('Finger'+(f+1)+'_01_'+side,hand,[s*(f-1.5)*.035,-.015,.055]);make('Finger'+(f+1)+'_02_'+side,finger,[0,-.025,.045]);}make('Thumb_01_'+side,hand,[s*.07,-.015,.015]);make('Thumb_02_'+side,bones['Thumb_01_'+side],[s*.025,-.02,.035]);const thigh=make('Thigh_'+side,hips,[s*.14,-.12,0]);const shin=make('Shin_'+side,thigh,[0,-.34,0]);make('Foot_'+side,shin,[0,-.32,.08]);}
 const tail=make('Tail_01',hips,[0,-.02,-.12]);make('Tail_02',tail,[0,-.05,-.22]);make('Tail_03',bones.Tail_02,[0,-.03,-.22]);
 const skeleton=new THREE.Skeleton(Object.values(bones));
 // The source GLTF has no skin attributes. Generate normalized weights from vertex position
 // so the imported geometry can respond to a real Three.js bone hierarchy.
 root.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh)return;const g=o.geometry.clone();const p=g.getAttribute('position');if(!p)return;const ids=new Uint16Array(p.count*4),weights=new Float32Array(p.count*4);
 for(let i=0;i<p.count;i++){const y=p.getY(i),x=p.getX(i);let a='Spine',b='Chest',t=THREE.MathUtils.smoothstep(y,.92,1.28);if(y<.78){a=x<0?'Thigh_L':'Thigh_R';b=x<0?'Shin_L':'Shin_R';t=THREE.MathUtils.smoothstep(y,.36,.72);}else if(y>1.42){a='Neck';b='Head';t=THREE.MathUtils.smoothstep(y,1.42,1.72);}else if(Math.abs(x)>.34&&y>.78&&y<1.55){a=x<0?'UpperArm_L':'UpperArm_R';b=x<0?'Forearm_L':'Forearm_R';t=THREE.MathUtils.smoothstep(Math.abs(x),.34,.62);}else{a='Spine';b='Chest';t=THREE.MathUtils.smoothstep(y,.92,1.28);}const ia=Math.max(0,skeleton.bones.indexOf(bones[a])),ib=Math.max(0,skeleton.bones.indexOf(bones[b]));ids[i*4]=ia;ids[i*4+1]=ib;weights[i*4]=1-t;weights[i*4+1]=t;}
 g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
 const skinned=new THREE.SkinnedMesh(g,o.material);skinned.name=o.name||'WukongSkinnedMesh';skinned.position.copy(o.position);skinned.quaternion.copy(o.quaternion);skinned.scale.copy(o.scale);skinned.bind(skeleton);skinned.castShadow=true;skinned.receiveShadow=true;o.parent.add(skinned);o.visible=false;o.userData.skinnedReplacement=skinned;
 }
 return {bones,skeleton};
}
function staffSurface(base,accent,metalness,roughness){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,accent);g.addColorStop(.45,base);g.addColorStop(1,'#090b10');x.fillStyle=g;x.fillRect(0,0,512,128);for(let i=0;i<180;i++){x.globalAlpha=.12;x.fillStyle=i%2?'#fff0c2':'#050505';x.fillRect((i*73)%512,(i*37)%128,2+(i%4),128);}x.globalAlpha=1;const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=renderer.capabilities.getMaxAnisotropy();return new THREE.MeshStandardMaterial({color:0xffffff,map,metalness,roughness});}\nfunction createStaff(hand){\n const root=new THREE.Group();root.name='Ruyi_Jingu_Bang';const length=1.62;\n const shaftMat=staffSurface('#6b2024','#c35b35',.78,.26);\n const goldMat=staffSurface('#b77b32','#ffe09a',.92,.2);\n const jadeMat=staffSurface('#17665c','#62c7a1',.7,.22);
 const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.038,.038,length,24,1),shaftMat);root.add(shaft);
 for(const y of [-.72,.72]){const collar=new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,.16,24),goldMat);collar.position.y=y;root.add(collar);const cap=new THREE.Mesh(new THREE.SphereGeometry(.066,20,12),goldMat);cap.position.y=y+(y>0?.1:-.1);root.add(cap);}
 for(const y of [-.53,.53]){const band=new THREE.Mesh(new THREE.TorusGeometry(.041,.009,8,24),goldMat);band.rotation.x=Math.PI/2;band.position.y=y;root.add(band);}
 const core=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.9,12),jadeMat);root.add(core);
 const pommel=new THREE.Mesh(new THREE.SphereGeometry(.052,16,12),jadeMat);pommel.position.y=.83;root.add(pommel);
 root.position.set(.02,-.02,.02);root.rotation.z=-Math.PI/2;hand.add(root);return root;
}
let character,rig,staff,clock=new THREE.Clock(),mode='idle';
new GLTFLoader().load('./models/wukong.gltf',gltf=>{
 character=gltf.scene;character.name='Wukong_Imported_Character';scene.add(character);
 const box=new THREE.Box3().setFromObject(character),size=box.getSize(new THREE.Vector3());const scale=1.95/size.y;character.scale.setScalar(scale);character.position.y=-box.min.y*scale;character.position.x=0;character.position.z=0;
 upgradeMaterials(character);rig=addArmature(character);staff=createStaff(rig.bones.Hand_R);
 status.textContent='IMPORTED WUKONG LOADED · MATERIAL MAPS GENERATED · ARMATURE + STAFF ATTACHED';
 controls.target.set(0,1,0);
},undefined,error=>{status.textContent='MODEL LOAD FAILED: '+error.message;});
function pose(t,dt){if(!rig)return;const b=rig.bones;const wave=Math.sin(t*2.2);b.Spine.rotation.z=mode==='attack'?.16*Math.sin(t*15):.025*wave;b.Head.rotation.y=.04*Math.sin(t);b.UpperArm_R.rotation.z=mode==='attack'?-.9+Math.sin(t*14)*.55:mode==='staff'?.28:.05;b.Forearm_R.rotation.z=mode==='attack'?-.65:mode==='staff'?-.4:0;b.UpperArm_L.rotation.z=mode==='attack'?.35:0;b.Tail_01.rotation.x=.12*wave;b.Tail_02.rotation.x=.18*wave;b.Tail_03.rotation.x=.2*wave;}
document.querySelector('#idle').onclick=()=>mode='idle';document.querySelector('#staff').onclick=()=>mode='staff';document.querySelector('#attack').onclick=()=>{mode='attack';setTimeout(()=>{if(mode==='attack')mode='idle';},900);};
function frame(){requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.04),t=clock.elapsedTime;pose(t,dt);controls.update();renderer.render(scene,camera);}frame();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight,false);});
