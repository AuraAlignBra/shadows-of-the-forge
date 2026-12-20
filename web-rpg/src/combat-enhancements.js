import * as THREE from 'three';

export function createCombatEnhancements({scene,camera,hero,game,onDamage,storageKey='shadows-save-v1'}={}) {
  const rings=[],particles=[]; let audio=null,unlocked=false,phase=1,shockwave=0,zoneClock=0,shakePulse=0;
  const save={essence:0,stickTier:1,bestTimeMs:0,checkpoint:'flight'};
  try{Object.assign(save,JSON.parse(localStorage.getItem(storageKey)||'{}'));}catch{}
  function persist(){try{localStorage.setItem(storageKey,JSON.stringify(save));}catch{}}
  function unlock(){if(unlocked)return;try{audio=new (window.AudioContext||window.webkitAudioContext)();audio.resume?.();unlocked=true;}catch{}}
  function tone(freq,duration=.12,type='sine',gain=.035){if(!audio)return;try{const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);g.gain.setValueAtTime(gain,audio.currentTime);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration);}catch{}}
  function audioFX(kind){unlock();if(kind==='whoosh')tone(150,.16,'sawtooth',.025);else if(kind==='hit'){tone(95,.13,'triangle',.055);tone(430,.08,'sine',.018);}else tone(760,.24,'sine',.025);}
  function ringAt(pos,color=0x8ed9e7,life=.8,radius=1.2){const mesh=new THREE.Mesh(new THREE.TorusGeometry(radius,.055,8,36),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false}));mesh.rotation.x=-Math.PI/2;mesh.position.copy(pos);mesh.position.y=.08;scene.add(mesh);rings.push({mesh,life,max:life,radius});}
  function burst(pos,color=0xffc17c,count=12){for(let i=0;i<count&&particles.length<170;i++){const mesh=new THREE.Mesh(new THREE.SphereGeometry(.045,6,5),new THREE.MeshBasicMaterial({color,transparent:true}));mesh.position.copy(pos);scene.add(mesh);const v=new THREE.Vector3((Math.random()-.5)*3,Math.random()*2.4+.3,(Math.random()-.5)*3);particles.push({mesh,v,life:.35+Math.random()*.4});}}
  function telegraph(pos,boss=false){ringAt(pos,boss?0x70d9e8:0xff8c53,boss?1.15:.8,boss?2.2:1.25);}
  function impact(pos,heavy=false){audioFX('hit');burst(pos,heavy?0x9cecff:0xffb36a,heavy?22:12);}
  function damageFlash(){if(!game)return;game.classList.remove('damage-flash');void game.offsetWidth;game.classList.add('damage-flash');setTimeout(()=>game.classList.remove('damage-flash'),180);}
  function setCheckpoint(name){save.checkpoint=name;persist();}
  function recordEssence(n=1){save.essence=Math.max(0,save.essence+n);persist();}
  function upgradeStick(){save.stickTier=Math.min(5,save.stickTier+1);persist();return save.stickTier;}
  function recordTime(ms){if(!save.bestTimeMs||ms<save.bestTimeMs){save.bestTimeMs=ms;persist();}}
  function bossPhase(next){if(next<=phase)return;phase=next;shockwave=next>=2?1.8:0;zoneClock=0;shakePulse=.4;audioFX('chime');}
  function update(dt){for(let i=rings.length-1;i>=0;i--){const r=rings[i];r.life-=dt;const p=1-r.life/r.max;r.mesh.scale.setScalar(1+p*2.7);r.mesh.material.opacity=Math.max(0,r.life/r.max)*.8;if(r.life<=0){scene.remove(r.mesh);r.mesh.geometry.dispose();r.mesh.material.dispose();rings.splice(i,1);}}
    for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;p.v.y-=5*dt;p.mesh.position.addScaledVector(p.v,dt);p.mesh.material.opacity=Math.max(0,p.life);if(p.life<=0){scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();particles.splice(i,1);}}
    if(shockwave>0){shockwave=Math.max(0,shockwave-dt);zoneClock+=dt;if(zoneClock>.72){zoneClock=0;if(hero){const d=Math.hypot(hero.position.x,hero.position.z);if(d<4.5)ringAt(hero.position,0x75d9ec,.6,1.8);}}}
    if(shakePulse>0){shakePulse=Math.max(0,shakePulse-dt);}
  }
  game?.addEventListener('pointerdown',unlock,{once:true});
  return {audioFX,telegraph,impact,damageFlash,bossPhase,update,setCheckpoint,recordEssence,upgradeStick,recordTime,getSave:()=>({...save}),dispose(){for(const x of rings){scene.remove(x.mesh);x.mesh.geometry.dispose();x.mesh.material.dispose();}for(const x of particles){scene.remove(x.mesh);x.mesh.geometry.dispose();x.mesh.material.dispose();}rings.length=0;particles.length=0;try{audio?.close();}catch{}}};
}


export class WhiteCladBoss {
  constructor(rig){
    this.rig=rig;this.state='IDLE';this.timer=0;this.phase=1;
    const gold=new THREE.MeshStandardMaterial({color:0xd8b66f,metalness:.72,roughness:.28});
    this.halo=new THREE.Mesh(new THREE.TorusGeometry(1.05,.075,10,48),gold);this.halo.position.set(0,3.55,-.3);this.halo.rotation.x=.18;rig.add(this.halo);
    this.polearm=new THREE.Group();const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.055,.085,4.1,10),gold);this.polearm.add(shaft);const blade=new THREE.Mesh(new THREE.ConeGeometry(.3,.9,8),gold);blade.position.y=2.35;this.polearm.add(blade);this.polearm.position.set(1.15,1.8,.1);this.polearm.rotation.z=-.24;rig.add(this.polearm);
    const geo=new THREE.BufferGeometry(),positions=new Float32Array(90*3);this.velocities=[];
    for(let i=0;i<90;i++){positions[i*3]=(Math.random()-.5)*2.2;positions[i*3+1]=Math.random()*3.5;positions[i*3+2]=(Math.random()-.5)*1.6;this.velocities.push(new THREE.Vector3((Math.random()-.5)*.18,.2+Math.random()*.45,(Math.random()-.5)*.18));}
    geo.setAttribute('position',new THREE.BufferAttribute(positions,3));this.mist=new THREE.Points(geo,new THREE.PointsMaterial({color:0x9bd9e4,size:.12,transparent:true,opacity:.55,depthWrite:false}));this.mist.position.y=.35;rig.add(this.mist);
  }
  update(dt,player){
    if(!this.rig?.parent)return;this.timer-=dt;this.halo.rotation.z+=dt*.35;this.polearm.rotation.z=-.24+Math.sin(performance.now()*.0012)*.055;
    const p=this.mist.geometry.attributes.position;for(let i=0;i<p.count;i++){let y=p.getY(i)+this.velocities[i].y*dt;if(y>3.8)y=0;p.setY(i,y);}p.needsUpdate=true;
    const dist=player?this.rig.position.distanceTo(player.position):99;
    if(this.state==='IDLE'&&dist<8)this.state='ADVANCE';
    else if(this.state==='ADVANCE'&&dist<3.4){this.state='TELEGRAPH';this.timer=1.05;}
    else if(this.state==='TELEGRAPH'&&this.timer<=0){this.state='STRIKE';this.timer=.28;}
    else if(this.state==='STRIKE'&&this.timer<=0){this.state='IDLE';this.timer=.7;}
  }
  dispose(){this.rig?.remove(this.halo,this.polearm,this.mist);this.mist.geometry.dispose();this.mist.material.dispose();}
}

export class ElderJinchiBoss {
  constructor(rig){this.rig=rig;this.weaponMode='POLEARM';this.comboHits=0;this.comboCharge=0;this.elapsed=0;this.wand=new THREE.Group();const gold=new THREE.MeshStandardMaterial({color:0xe2bd76,metalness:.78,roughness:.22});const rod=new THREE.Mesh(new THREE.CylinderGeometry(.055,.07,2.8,10),gold);this.wand.add(rod);const orb=new THREE.Mesh(new THREE.SphereGeometry(.23,14,12),new THREE.MeshStandardMaterial({color:0x83e4f1,emissive:0x247f9c,emissiveIntensity:1.5}));orb.position.y=1.5;this.wand.add(orb);this.wand.position.set(-1.2,2.2,.2);this.wand.visible=false;rig.add(this.wand);}
  recordPlayerComboHit(playerPos,heavy=false){this.comboHits++;this.comboCharge=Math.min(100,this.comboCharge+(heavy?24:12));this.lastPlayerPos=playerPos?.clone?.()||null;}
  setWeaponMode(mode){this.weaponMode=mode==='WAND'?'WAND':'POLEARM';this.wand.visible=this.weaponMode==='WAND';}
  update(dt,player){this.elapsed+=dt;if(this.weaponMode==='WAND'){this.wand.rotation.y=Math.sin(this.elapsed*2.1)*.35;this.wand.position.y=2.2+Math.sin(this.elapsed*2.8)*.12;}if(this.lastPlayerPos&&player?.position){const d=this.lastPlayerPos.distanceTo(player.position);if(d>8)this.comboCharge=Math.max(0,this.comboCharge-dt*8);}}
  dispose(){this.rig?.remove(this.wand);}
}
