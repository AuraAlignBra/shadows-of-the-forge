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
