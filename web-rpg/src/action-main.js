import * as THREE from 'three';
import './action.css';
const canvas=document.querySelector('#world'),renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
const scene=new THREE.Scene();scene.background=new THREE.Color('#100e12');scene.fog=new THREE.FogExp2('#100e12',.023);
const camera=new THREE.PerspectiveCamera(54,innerWidth/innerHeight,.1,120);
scene.add(new THREE.HemisphereLight('#c6d7e8','#38251d',1.8));const sun=new THREE.DirectionalLight('#ffd8ad',3.1);sun.position.set(-8,14,5);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
const fill=new THREE.PointLight('#d35d32',85,28);fill.position.set(0,4,1);scene.add(fill);
const mat=(c,r=.75,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const stone=mat('#373238'),dark=mat('#17171c'),gold=mat('#bd8750',.3,.7),skin=mat('#a66d4c'),cloth=mat('#283a40'),ember=new THREE.MeshStandardMaterial({color:'#ff8a43',emissive:'#ff4c1c',emissiveIntensity:2});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(90,90),mat('#242126'));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const arena=new THREE.Group();scene.add(arena);
for(let i=0;i<16;i++){const a=i*Math.PI/8,r=15;const pillar=new THREE.Mesh(new THREE.CylinderGeometry(.48,.72,7,8),stone);pillar.position.set(Math.cos(a)*r,3.5,Math.sin(a)*r);pillar.castShadow=true;arena.add(pillar);const cap=new THREE.Mesh(new THREE.BoxGeometry(1.7,.35,1.7),gold);cap.position.set(pillar.position.x,7,pillar.position.z);arena.add(cap);}
for(let i=0;i<36;i++){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.35+Math.random()*.55,0),i%3?stone:dark);const a=Math.random()*Math.PI*2,r=7+Math.random()*12;rock.position.set(Math.cos(a)*r,.15,Math.sin(a)*r);rock.rotation.set(Math.random(),Math.random(),Math.random());rock.castShadow=true;arena.add(rock);}
const altar=new THREE.Mesh(new THREE.CylinderGeometry(2.5,3.2,.8,12),dark);altar.position.set(0,.4,-11);scene.add(altar);const ring=new THREE.Mesh(new THREE.TorusGeometry(2.2,.07,10,80),gold);ring.rotation.x=Math.PI/2;ring.position.set(0,.9,-11);scene.add(ring);
for(let i=0;i<6;i++){const flame=new THREE.Mesh(new THREE.ConeGeometry(.22,.8,8),ember);flame.position.set(Math.cos(i*Math.PI/3)*1.7,1.35,-11+Math.sin(i*Math.PI/3)*1.7);scene.add(flame);}
function warrior(isBoss=false){const root=new THREE.Group(),torso=new THREE.Mesh(new THREE.CapsuleGeometry(isBoss?.62:.38,isBoss?1.1:.65,5,10),isBoss?dark:cloth);torso.position.y=isBoss?1.65:1.15;root.add(torso);const head=new THREE.Mesh(new THREE.SphereGeometry(isBoss?.42:.27,16,12),skin);head.position.y=isBoss?2.55:2;root.add(head);const helm=new THREE.Mesh(new THREE.ConeGeometry(isBoss?.48:.31,.75,8),gold);helm.position.y=isBoss?2.95:2.25;root.add(helm);for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(isBoss?.19:.12,.7,4,8),dark);arm.position.set(side*(isBoss?.72:.48),1.6,.05);arm.rotation.z=side*.25;root.add(arm);const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.16,.72,4,8),dark);leg.position.set(side*.22,.48,0);root.add(leg);}const blade=new THREE.Mesh(new THREE.BoxGeometry(.13,isBoss?2.4:1.55,.18),gold);blade.position.set(.72,1.2,.25);blade.rotation.z=-.24;root.add(blade);const aura=new THREE.PointLight(isBoss?'#d94b27':'#d58b4e',isBoss?18:5,5);aura.position.y=1.7;root.add(aura);root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return root;}
const hero=warrior();scene.add(hero);hero.position.set(0,0,5);hero.rotation.y=Math.PI;camera.position.set(0,16,13);camera.lookAt(0,0,0);
let enemies=[],boss=null,locked=null,started=false,phase='intro',health=100,focus=0,attack=null,dodge=0,invuln=0,combo=0,comboClock=0,elapsed=0,camYaw=0,camPitch=0,shake=0;
function spawnEnemy(b=false,x=0,z=-5){const mesh=warrior(b);mesh.scale.setScalar(b?1.65:1);mesh.position.set(x,0,z);scene.add(mesh);const e={mesh,boss:b,hp:b?520:115,max:b?520:115,mode:'approach',timer:1+Math.random(),hit:false,dead:false,phase:1};enemies.push(e);if(b)boss=e;return e;}
spawnEnemy(false,-3,-5);spawnEnemy(false,3,-7);
const $=id=>document.getElementById(id);function message(t){$('message').textContent=t;}
function updateHud(){ $('health').style.width=health+'%';$('focus').style.width=focus+'%';const e=locked&&!locked.dead?locked:enemies.find(x=>!x.dead);$('enemybar').style.display=e?'block':'none';if(e){$('enemyname').textContent=e.boss?'THE CINDER WARDEN':'ASHEN SENTINEL';$('enemyhealth').style.width=(e.hp/e.max*100)+'%';}}
function acquire(){const live=enemies.filter(e=>!e.dead);if(!live.length)return null;return live.sort((a,b)=>hero.position.distanceTo(a.mesh.position)-hero.position.distanceTo(b.mesh.position))[0];}
function startAttack(heavy=false){if(!started||phase!=='combat'||attack||dodge>0)return;attack={t:0,duration:heavy?.78:.52,heavy,hit:false};combo=comboClock>0?Math.min(4,combo+1):1;comboClock=.9;message(heavy?'CHARGED CUT':'EMBER STRIKE');}
function damage(e,heavy){const reach=heavy?4.2:3.45;const d=hero.position.distanceTo(e.mesh.position);const dir=new THREE.Vector3(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));const to=e.mesh.position.clone().sub(hero.position).setY(0).normalize();if(d>reach||dir.dot(to)<-.15)return false;const dmg=(heavy?58:28)*(1+(combo-1)*.12);e.hp=Math.max(0,e.hp-dmg);e.mode='stagger';e.timer=heavy?.85:.5;e.mesh.position.add(to.multiplyScalar(heavy?.9:.42));focus=Math.min(100,focus+(heavy?19:11));shake=.13;if(e.hp<=0){e.dead=true;scene.remove(e.mesh);message(e.boss?'THE WARDEN FALLS':'SENTINEL BROKEN');}else message(heavy?'HEAVY IMPACT':'HIT CONFIRMED');return true;}
function beginBoss(){if(boss||enemies.some(e=>!e.dead))return;boss=spawnEnemy(true,0,-10);locked=boss;phase='boss';$('objective').textContent='DEFEAT THE CINDER WARDEN';$('phase').textContent='BOSS · PHASE I';message('THE WARDEN ANSWERS THE FLAME');}
function action(name){if(name==='light')startAttack(false);if(name==='heavy')startAttack(true);if(name==='dodge'&&started&&dodge<=0){dodge=.42;invuln=.34;const forward=new THREE.Vector3(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));hero.position.addScaledVector(forward,2.25);message('ASH STEP');}if(name==='lock'){locked=locked?null:acquire();message(locked?'TARGET LOCKED':'TARGET RELEASED');}}
document.querySelectorAll('[data-action]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();action(b.dataset.action);});});
let introStart=0;let stick={x:0,y:0};const pad=$('stick'),knob=pad.firstElementChild;function stickMove(e){const r=pad.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),m=Math.min(1,len/43);stick.x=len?dx/len*m:0;stick.y=len?dy/len*m:0;knob.style.transform='translate('+stick.x*38+'px,'+stick.y*38+'px)';}pad.addEventListener('pointerdown',e=>{pad.setPointerCapture(e.pointerId);stickMove(e);});pad.addEventListener('pointermove',e=>{if(e.buttons)stickMove(e);});function release(){stick={x:0,y:0};knob.style.transform=''}pad.addEventListener('pointerup',release);pad.addEventListener('pointercancel',release);
$('begin').addEventListener('click',()=>{started=true;phase='cinematic';introStart=elapsed;$('intro').style.opacity='0';setTimeout(()=>$('intro').remove(),1250);message('THE ASHEN SENTINELS GUARD THE GATE');});
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}addEventListener('resize',resize);
const clock=new THREE.Clock();function loop(){requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.04);elapsed+=dt;const t=elapsed;
if(started){if(phase==='cinematic'){const p=Math.min(1,(t-introStart)/3.8);if(p>.8){phase='combat';$('phase').textContent='PROLOGUE · 01';} }
if(phase==='combat'||phase==='boss'){
const forward=new THREE.Vector3(Math.sin(hero.rotation.y),0,Math.cos(hero.rotation.y));const right=new THREE.Vector3(forward.z,0,-forward.x);const input=right.clone().multiplyScalar(stick.x).add(forward.clone().multiplyScalar(-stick.y));if(input.lengthSq()>.01){input.normalize();hero.rotation.y=Math.atan2(input.x,input.z);hero.position.addScaledVector(input,dt*4.6);}
if(locked&&!locked.dead){const dx=locked.mesh.position.x-hero.position.x,dz=locked.mesh.position.z-hero.position.z;const wanted=Math.atan2(dx,dz);hero.rotation.y+=Math.atan2(Math.sin(wanted-hero.rotation.y),Math.cos(wanted-hero.rotation.y))*Math.min(1,dt*2.8);}
if(attack){attack.t+=dt;if(attack.t>.18&&attack.t<attack.duration*.72&&!attack.hit){attack.hit=true;const target=locked&&!locked.dead?locked:acquire();if(target)damage(target,attack.heavy);}if(attack.t>=attack.duration)attack=null;}
if(dodge>0)dodge=Math.max(0,dodge-dt);if(invuln>0)invuln-=dt;if(comboClock>0)comboClock-=dt;else combo=0;
for(const e of enemies){if(e.dead)continue;const v=hero.position.clone().sub(e.mesh.position);v.y=0;const dist=v.length();e.mesh.rotation.y=Math.atan2(v.x,v.z);e.timer-=dt;
if(e.mode==='stagger'){if(e.timer<=0)e.mode='approach';}
else if(e.mode==='approach'){if(dist>2.5)e.mesh.position.addScaledVector(v.normalize(),dt*(e.boss?1.35:1.65));else{e.mode='windup';e.timer=e.boss?1.15:.82;message(e.boss?'WARDEN · CRUSHING TELL':'SENTINEL · ATTACK TELL');}}
else if(e.mode==='windup'&&e.timer<=0){e.mode='strike';e.timer=.24;}
else if(e.mode==='strike'){if(e.timer<=0){if(dist<3.15&&invuln<=0){health=Math.max(0,health-(e.boss?23:12));message('YOU ARE STRUCK');}else if(dist<3.15&&invuln>0){focus=Math.min(100,focus+16);message('PERFECT ASH STEP · FOCUS +');}e.mode='recover';e.timer=e.boss?.95:.7;}}
else if(e.mode==='recover'&&e.timer<=0)e.mode='approach';
if(e.boss&&e.hp<e.max*.66&&e.phase===1){e.phase=2;$('phase').textContent='BOSS · PHASE II';message('THE WARDEN IGNITES');e.mesh.scale.setScalar(1.8);}
if(e.boss&&e.hp<e.max*.33&&e.phase===2){e.phase=3;$('phase').textContent='BOSS · PHASE III';message('THE LAST EMBER AWAKENS');}
}
if(health<=0){phase='down';message('FALLEN · TAP ENTER THE FORGE TO RETURN');}
if(enemies.filter(e=>!e.boss).every(e=>e.dead)&&!boss)beginBoss();
if(boss?.dead){phase='victory';$('objective').textContent='THE FIRST EMBER IS YOURS';message('VICTORY · THE FORGE REMEMBERS');}
updateHud();
}
}
const focusTarget=locked&&!locked.dead?locked.mesh.position:hero.position;const desired=new THREE.Vector3(hero.position.x+Math.sin(hero.rotation.y)*-7,4.1,hero.position.z+Math.cos(hero.rotation.y)*-7);camera.position.lerp(desired,1-Math.exp(-dt*3.6));camera.lookAt(hero.position.x,1.35,hero.position.z+1.5);if(shake>0){camera.position.x+=(Math.random()-.5)*shake;camera.position.y+=(Math.random()-.5)*shake;shake=Math.max(0,shake-dt);}
for(let i=0;i<12;i++){const x=(i*13.7+t*.12)%32-16;const y=1.2+Math.sin(t+i)*.65;const z=-((i*7.1)%22);/* embers are represented by arena glow and light, kept lightweight on mobile */void x;void y;void z;}
renderer.render(scene,camera);}
loop();updateHud();
