import './style.css';
import {MAPS,OBJECTS} from './data/world.js';
import {ITEMS,SKILLS,DIALOGUE} from './data/content.js';
import {sfx,tone} from './core/audio.js';
import {save,load,clear} from './core/save.js';
import {makeEnemy,playerAttack,enemyAttack} from './systems/combat.js';
import {createWorld3D} from './three/scene.js';

const canvas=document.querySelector('#game'),hud=document.querySelector('#hud'),overlay=document.querySelector('#overlay'),interaction=document.querySelector('#interaction');
const world=createWorld3D(canvas);
const STATES={TITLE:'TITLE',EXPLORE:'EXPLORE',DIALOGUE:'DIALOGUE',COMBAT:'COMBAT',MENU:'MENU',VICTORY:'VICTORY'};
let state=STATES.TITLE,map='town',player={x:11.5,y:12.5,hp:100,maxHp:100,mp:28,maxMp:28,atk:12,def:4,spd:3.2,xp:0,level:1,gold:35,weapon:null,armor:null,items:{potion:3,ether:1}},quest='none',hasKey=false,wardenDead=false,near=null,dialog=null,dialogId=null,dialogIndex=0,dialogTyped=0,dialogChoice=false,combat=null,menuTab='items',message='',messageTime=0,last=0,saveClock=0,move={x:0,y:0},keys={},facing=0,lastHud=0;
const saved=load();
if(saved){Object.assign(player,saved.player||{});map=saved.map||'town';quest=saved.quest||'none';hasKey=!!saved.hasKey;wardenDead=!!saved.wardenDead;const dead=new Set(saved.deadObjects||[]);for(const [zone,list] of Object.entries(OBJECTS))for(const o of list){const legacy=o.type+':'+o.x+':'+o.y;if(dead.has(mapKey(zone,o))||(!saved.version&&dead.has(legacy))){if(o.type==='chest')o.opened=true;else o.dead=true;}}}
function mapKey(zone,o){return zone+':'+o.type+':'+o.x+':'+o.y;}
function persist(){save({version:2,player,map,quest,hasKey,wardenDead,deadObjects:Object.entries(OBJECTS).flatMap(([zone,list])=>list.filter(o=>o.dead||o.opened).map(o=>mapKey(zone,o)))});}
function say(t){message=t;messageTime=2.8;if(state===STATES.EXPLORE)overlay.innerHTML='<div class="toast">'+t+'</div>';}
function tileAt(x,y){const m=MAPS[map],ix=Math.floor(x),iy=Math.floor(y);if(ix<0||iy<0||ix>=m.w||iy>=m.h)return '#';return m.tiles[iy][ix];}
function solid(x,y){const t=tileAt(x,y);return t==='#'||t==='w'||t==='t';}
function canMove(nx,ny){const r=.22;if(solid(nx-r,ny-r)||solid(nx+r,ny-r)||solid(nx-r,ny+r)||solid(nx+r,ny+r))return false;return !(OBJECTS[map]||[]).some(o=>o.solid&&!o.dead&&Math.hypot(o.x+.5-nx,o.y+.5-ny)<.62);}
function refreshMap(){world.buildMap(map,MAPS[map],OBJECTS[map]);for(const o of OBJECTS[map])if(o.dead||o.opened)world.setObjectActive(o,false);world.setPlayer(player.x,player.y,false,facing);}
function changeMap(next,x,y){map=next;player.x=x;player.y=y;near=null;showInteraction();refreshMap();persist();say(MAPS[next].name);}
let promptText='';
function showInteraction(){let label='';if(state===STATES.EXPLORE&&near){const names={elder:'ELDER MAELIN',healer:'SISTER VALE',merchant:'TOVIN’S FORGE',scout:'ROOK',chest:near.opened?'EMPTY CHEST':'ASHEN CHEST',door:'SEALED DOOR',gate:'FORGE GATE',exit:near.label||'TRAVEL',enemy:ENEMY_LABELS[near.enemy]||'ENEMY',boss:'THE CINDER WARDEN'};label='INTERACT  ·  '+(names[near.type]||'');}if(label!==promptText){promptText=label;interaction.textContent=label;interaction.classList.toggle('visible',!!label);}}
const ENEMY_LABELS={husk:'ASHEN HUSK',wisp:'CINDER WISP',knight:'HOLLOW KNIGHT',boss:'THE CINDER WARDEN'};
function nearby(){near=(OBJECTS[map]||[]).find(o=>!o.dead&&Math.hypot(o.x+.5-player.x,o.y+.5-player.y)<1.55)||null;showInteraction();}
function startDialog(id){dialogId=id;dialog=DIALOGUE[id]||[];dialogIndex=0;dialogTyped=0;dialogChoice=false;state=STATES.DIALOGUE;renderOverlay();}
function advanceDialog(){if(!dialog||dialogChoice)return;const d=dialog[dialogIndex];if(dialogTyped<d.text.length){dialogTyped=d.text.length;renderOverlay();return;}if(dialogId==='elder'&&quest==='none'&&dialogIndex===dialog.length-1){dialogChoice=true;renderOverlay();return;}dialogIndex++;if(dialogIndex>=dialog.length){dialog=null;dialogId=null;state=STATES.EXPLORE;renderOverlay();}else{dialogTyped=0;renderOverlay();}}
function interact(){
 if(state===STATES.DIALOGUE){advanceDialog();return;}
 if(state!==STATES.EXPLORE)return;
 if(!near){say('Move closer to someone or something to interact.');return;}
 const o=near;
 if(o.type==='elder')startDialog('elder');
 else if(o.type==='healer'){if(player.hp===player.maxHp&&player.mp===player.maxMp)startDialog('healer');else if(player.gold>=8){player.gold-=8;player.hp=player.maxHp;player.mp=player.maxMp;sfx.heal();say('Full restoration · 8 gold');persist();}else say('You need 8 gold for a full rest.');}
 else if(o.type==='merchant'){state=STATES.MENU;menuTab='shop';renderOverlay();}
 else if(o.type==='scout')startDialog('scout');
 else if(o.type==='chest'){if(o.opened)say('The chest is empty.');else{o.opened=true;hasKey=true;player.items.potion=(player.items.potion||0)+1;player.gold+=15;sfx.coin();world.setObjectActive(o,false);say('ASHEN KEY FOUND · +1 TONIC · +15 GOLD');persist();}}
 else if(o.type==='door'||o.type==='gate'){if(hasKey)changeMap('dungeon',2.5,14);else say('The Forge-marked gate needs the Ashen Key.');}
 else if(o.type==='exit'){if(map==='town')changeMap('wilds',2.5,14);else if(map==='wilds')changeMap('town',11.5,14);else changeMap('wilds',20.5,14);}
 else if(o.type==='enemy'||o.type==='boss'){if(o.dead){say('Only ash remains.');return;}beginCombat(o);}
}

function beginCombat(o){const enemy=makeEnemy(o.enemy);combat={object:o,enemy,turn:'PLAYER_TURN',log:enemy.name+' challenges you.',anim:0,guard:false};state=STATES.COMBAT;world.setCombatTarget(o.x+.5,o.y+.5);renderOverlay();}
function endCombat(victory){
 const o=combat.object;
 if(victory){o.dead=true;player.xp+=combat.enemy.xp;player.gold+=combat.enemy.gold;message='VICTORY · +'+combat.enemy.xp+' XP · +'+combat.enemy.gold+' GOLD';messageTime=3;world.setObjectActive(o,false);world.hitAt(o.x+.5,o.y+.5,'#ffb35d');world.damageText(o.x+.5,o.y+.5,'✦','#ffd58b');if(o.type==='boss'){wardenDead=true;quest='done';state=STATES.VICTORY;sfx.win();}else state=STATES.EXPLORE;levelCheck();persist();}
 else{player.hp=1;changeMap('town',11.5,12.5);message='Sister Vale brought you back to Hearthglen.';messageTime=3;state=STATES.EXPLORE;}
 combat=null;world.setCombatTarget(null);renderOverlay();
}
function levelCheck(){let gained=0;while(player.xp>=player.level*45){player.xp-=player.level*45;player.level++;player.maxHp+=14;player.maxMp+=5;player.atk+=3;player.def+=1;player.hp=player.maxHp;player.mp=player.maxMp;gained++;}if(gained){sfx.win();message='LEVEL UP · LEVEL '+player.level+(gained>1?' · '+gained+' LEVELS':'');messageTime=3;}}
function combatAction(action,id){
 if(!combat||combat.turn!=='PLAYER_TURN')return;const e=combat.enemy,o=combat.object;
 if(action==='attack'){const r=playerAttack(player,e);combat.log=(r.crit?'CRITICAL HIT! ':'')+'You strike for '+r.dmg+'.';world.attack();world.shake(r.crit?.42:.16);world.hitAt(o.x+.5,o.y+.5,r.crit?'#ffe18b':'#ff9a58');world.damageText(o.x+.5,o.y+.5,String(r.dmg),r.crit?'#ffe18b':'#fff0bf');}
 if(action==='skill'){const sk=SKILLS[id];if(!sk){combat.log='That skill is unavailable.';renderOverlay();return;}if(sk.heal&&player.hp===player.maxHp){combat.log='Your health is already full.';renderOverlay();return;}if(player.mp<sk.cost){combat.log='Not enough MP.';renderOverlay();return;}player.mp-=sk.cost;if(sk.heal){player.hp=Math.min(player.maxHp,player.hp+sk.heal);combat.log='Kindle restores '+sk.heal+' HP.';sfx.heal();}else{const r=playerAttack(player,e,sk);combat.log='EMBERBRAND · '+r.dmg+' DAMAGE';world.attack();world.shake(.32);world.hitAt(o.x+.5,o.y+.5,'#ff713e');world.damageText(o.x+.5,o.y+.5,String(r.dmg),'#ffbd72');}}
 if(action==='item'){if(!player.items[id]){combat.log='You do not have that item.';renderOverlay();return;}if(id==='potion'&&player.hp===player.maxHp||id==='ether'&&player.mp===player.maxMp){combat.log='That resource is already full.';renderOverlay();return;}player.items[id]--;if(id==='potion'){const healed=Math.min(ITEMS.potion.effect,player.maxHp-player.hp);player.hp+=healed;sfx.heal();combat.log='Ember Tonic restores '+healed+' HP.';}else{const restored=Math.min(ITEMS.ether.effect,player.maxMp-player.mp);player.mp+=restored;sfx.heal();combat.log='Blueglass restores '+restored+' MP.';}}
 if(action==='guard'){combat.guard=true;combat.log='You brace behind your weapon. Incoming damage will be reduced.';}
 if(action==='flee'){if(e.id==='boss'){combat.log='There is no escape from the Warden.';renderOverlay();return;}if(Math.random()<.72){combat=null;state=STATES.EXPLORE;world.setCombatTarget(null);say('You escaped.');renderOverlay();return;}combat.log='Escape failed!';}
 if(e.id==='boss')world.setBossEnraged(e.hp<=e.maxHp*.5);if(e.hp<=0){endCombat(true);return;}combat.turn='TELEGRAPH';combat.anim=.72;if(e.id==='boss'){combat.log+=(combat.enemy.hp<=combat.enemy.maxHp*.5?' THE WARDEN IS ENRAGED. ':' ')+((combat.enemy.turns+1)%3===0?'CRUSHING BLOW INCOMING — GUARD!':'The Warden gathers its strength.');}else combat.log+=' '+e.name+' is preparing an attack.';renderOverlay();
}
function enemyTurn(){if(!combat)return;combat.turn='ENEMY_TURN';const guarded=combat.guard;combat.guard=false;const dmg=enemyAttack(player,combat.enemy,guarded);world.animateObject(combat.object);world.shake(guarded?.12:.24);combat.log=guarded?'You block the blow, taking '+dmg+' damage.':combat.enemy.lastHeavy?combat.enemy.name+' unleashes a crushing blow for '+dmg+' damage!':combat.enemy.name+' hits you for '+dmg+'.';world.setFlash();world.hitAt(player.x,player.y,'#f26b57');world.damageText(player.x,player.y,String(dmg),'#ff8273');if(player.hp<=0){endCombat(false);return;}combat.turn='PLAYER_TURN';renderOverlay();}
function equip(id){const it=ITEMS[id];if(it.type==='weapon'){if(player.weapon===id){player.atk-=it.atk;player.weapon=null;}else{if(player.weapon)player.atk-=ITEMS[player.weapon].atk;player.weapon=id;player.atk+=it.atk;}}else if(it.type==='armor'){if(player.armor===id){player.def-=it.def;player.armor=null;}else{if(player.armor)player.def-=ITEMS[player.armor].def;player.armor=id;player.def+=it.def;}}}
function useItem(id,shop){
 const it=ITEMS[id];if(!it)return;
 if(shop){if(player.weapon===id||player.armor===id)equip(id);else{if(player.gold<it.price){say('Not enough gold.');return;}player.gold-=it.price;if(it.type==='consumable')player.items[id]=(player.items[id]||0)+1;else equip(id);sfx.coin();}persist();renderOverlay();return;}
 if(it.type==='weapon'||it.type==='armor'){equip(id);persist();renderOverlay();return;}
 if(it.type==='consumable'&&player.items[id]){player.items[id]--;if(id==='potion')player.hp=Math.min(player.maxHp,player.hp+it.effect);if(id==='ether')player.mp=Math.min(player.maxMp,player.mp+it.effect);sfx.heal();persist();renderOverlay();}
}
function renderHud(){
 hud.innerHTML='<div class="hud-top"><div class="brand"><b>SHADOWS</b><i> OF THE FORGE</i></div><div class="zone">'+MAPS[map].name+'</div><div class="wallet">LV '+player.level+' <span>◆</span> '+player.gold+'G</div></div><div class="vitals"><div class="meter hp"><label>HP</label><div><i style="width:'+(player.hp/player.maxHp*100)+'%"></i></div><b>'+player.hp+'/'+player.maxHp+'</b></div><div class="meter mp"><label>MP</label><div><i style="width:'+(player.mp/player.maxMp*100)+'%"></i></div><b>'+player.mp+'/'+player.maxMp+'</b></div><div class="meter xp"><label>XP</label><div><i style="width:'+(player.xp/(player.level*45)*100)+'%"></i></div><b>'+player.xp+'/'+(player.level*45)+'</b></div></div><div class="quest">'+(quest==='done'?'✦ THE WARDEN’S SEAL RECLAIMED':quest==='accepted'?'QUEST · Find the Ashen Key. Defeat the Cinder Warden.':'QUEST · Speak with Elder Maelin')+'</div>';
}
function renderOverlay(){
 if(state===STATES.TITLE){overlay.innerHTML='<section class="panel title"><div class="sigil">✦</div><p class="eyebrow">A COLLECTIBLE DARK-FANTASY ADVENTURE</p><h1>SHADOWS<br><em>OF THE FORGE</em></h1><p class="tagline">A little hero. A dying flame. A world worth saving.</p><div class="title-actions"><button id="start" class="primary">BEGIN YOUR JOURNEY</button><button id="continue" class="secondary">CONTINUE JOURNEY</button></div><div class="micro">MOVE · LEFT PAD / WASD &nbsp; INTERACT · TALK / SPACE &nbsp; BAG · MENU</div></section>';document.querySelector('#start').onclick=()=>{if(!saved){player.x=11.5;player.y=12.5;map='town';quest='none';hasKey=false;wardenDead=false;}state=STATES.EXPLORE;refreshMap();tone(440,.18);renderOverlay();};document.querySelector('#continue').onclick=()=>{state=STATES.EXPLORE;refreshMap();renderOverlay();};return;}
 if(state===STATES.DIALOGUE){const d=dialog[dialogIndex];overlay.innerHTML='<section class="dialog-card"><div class="portrait-ring"><div class="portrait">'+d.name[0]+'</div></div><div class="dialog-copy"><div class="speaker">'+d.name+'</div><p id="dialog-text"></p>'+(dialogChoice?'<div class="dialog-choices"><button id="accept-quest" class="primary">I’LL FIND THE KEY</button><button id="later-quest" class="secondary">NOT YET</button></div>':'<button id="next" class="primary">'+(dialogTyped<d.text.length?'SKIP TEXT':'CONTINUE')+' <span>↗</span></button>')+'</div></section>';document.querySelector('#dialog-text').textContent=d.text.slice(0,Math.floor(dialogTyped));if(dialogChoice){document.querySelector('#accept-quest').onclick=()=>{quest='accepted';dialog=null;dialogId=null;dialogChoice=false;state=STATES.EXPLORE;persist();renderOverlay();say('QUEST ACCEPTED · Find the Ashen Key.');};document.querySelector('#later-quest').onclick=()=>{dialog=null;dialogId=null;dialogChoice=false;state=STATES.EXPLORE;renderOverlay();say('Elder Maelin will be here when you are ready.');};}else document.querySelector('#next').onclick=advanceDialog;return;}
 if(state===STATES.COMBAT){const e=combat.enemy;overlay.innerHTML='<section class="battle-card"><div class="battle-top"><span>ENCOUNTER</span><span>'+combat.turn.replaceAll('_',' ')+'</span></div><div class="enemy-portrait" style="--enemy:'+e.art+'"><div class="enemy-gem">✦</div></div><h2>'+e.name+'</h2><div class="enemy-hp"><i style="width:'+(e.hp/e.maxHp*100)+'%"></i></div><div class="enemy-values">'+e.hp+' / '+e.maxHp+' HP</div><p class="battle-log">'+combat.log+'</p><div class="battle-actions"><button data-fight="attack" class="primary">⚔ STRIKE</button><button data-fight="skill" data-id="ember">✧ EMBERBRAND <small>6 MP</small></button><button data-fight="skill" data-id="mend">✦ KINDLE <small>5 MP</small></button><button data-fight="item" data-id="potion">TONIC ×'+(player.items.potion||0)+'</button><button data-fight="item" data-id="ether">ETHER ×'+(player.items.ether||0)+'</button><button data-fight="guard">🛡 GUARD</button><button data-fight="flee">RETREAT</button></div></section>';overlay.querySelectorAll('[data-fight]').forEach(b=>b.onclick=()=>combatAction(b.dataset.fight,b.dataset.id));return;}
 if(state===STATES.MENU){const isShop=menuTab==='shop',ids=isShop?['potion','ether','ironblade','ward']:Array.from(new Set([...Object.keys(player.items).filter(k=>player.items[k]>0),player.weapon,player.armor].filter(Boolean)));overlay.innerHTML='<section class="menu-card"><button class="close" id="close">×</button><div class="eyebrow">'+(isShop?'TOVIN’S FORGE GOODS':'YOUR TRAVEL PACK')+'</div><h2>'+(isShop?'Choose your upgrade':'Inventory & Equipment')+'</h2><div class="statline">ATK '+player.atk+' · DEF '+player.def+' · GOLD '+player.gold+'</div><div class="item-list">'+ids.map(id=>{const it=ITEMS[id],equipped=player.weapon===id||player.armor===id;return '<div class="item-row"><div><b>'+it.name+'</b><small>'+it.desc+(equipped?' · EQUIPPED':'')+'</small></div><button data-item="'+id+'">'+(isShop?(equipped?'REMOVE':it.price+'G'):it.type==='consumable'?'USE':equipped?'UNEQUIP':'EQUIP')+'</button></div>';}).join('')+'</div><button class="secondary save-btn" id="save">SAVE JOURNEY</button></section>';document.querySelector('#close').onclick=()=>{state=STATES.EXPLORE;renderOverlay();};document.querySelector('#save').onclick=()=>{persist();say('Journey saved.');};overlay.querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>useItem(b.dataset.item,isShop));return;}
 if(state===STATES.VICTORY){overlay.innerHTML='<section class="panel victory"><div class="sigil">✦</div><div class="eyebrow">THE FIRST FLAME REMEMBERS</div><h1>THE SEAL<br><em>IS RESTORED</em></h1><p>Hearthglen’s fires burn again. You became the legend they needed.</p><button class="primary" id="again">BEGIN A NEW LEGEND</button><button class="secondary" id="title">RETURN TO TITLE</button></section>';document.querySelector('#again').onclick=()=>{clear();location.reload();};document.querySelector('#title').onclick=()=>{state=STATES.TITLE;renderOverlay();};return;}
 overlay.innerHTML=messageTime>0?'<div class="toast">'+message+'</div>':'';
}
function toggleMenu(){if(state===STATES.EXPLORE){state=STATES.MENU;menuTab='items';renderOverlay();}else if(state===STATES.MENU){state=STATES.EXPLORE;renderOverlay();}}
function update(dt,time){
 showInteraction();saveClock+=dt;if(saveClock>5){persist();saveClock=0;}
 if(messageTime>0){messageTime-=dt;if(messageTime<=0&&state===STATES.EXPLORE)overlay.innerHTML='';}
 if(state===STATES.DIALOGUE&&dialog&&!dialogChoice){const d=dialog[dialogIndex];dialogTyped=Math.min(d.text.length,dialogTyped+dt*52);const textNode=document.querySelector('#dialog-text');if(textNode)textNode.textContent=d.text.slice(0,Math.floor(dialogTyped));}
 if(state===STATES.EXPLORE){
  let dx=move.x,dy=move.y;if(!dx&&!dy){dx=(keys.ArrowRight||keys.d)?1:(keys.ArrowLeft||keys.a)?-1:0;dy=(keys.ArrowDown||keys.s)?1:(keys.ArrowUp||keys.w)?-1:0;}
  if(dx||dy){const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;const nx=player.x+dx*player.spd*dt,ny=player.y+dy*player.spd*dt;if(canMove(nx,player.y))player.x=nx;if(canMove(player.x,ny))player.y=ny;facing=Math.atan2(dx,dy);nearby();}else nearby();
  world.setPlayer(player.x,player.y,!!(dx||dy),facing);
 }
 if(state===STATES.COMBAT&&combat?.turn==='TELEGRAPH'){combat.anim-=dt;if(combat.anim<=0)enemyTurn();}
 world.update(dt,time);
}
function frame(t){const dt=Math.min((t-last)/1000,.04);last=t;update(dt,t/1000);world.render();if(t-lastHud>180){renderHud();lastHud=t;}}
window.addEventListener('keydown',e=>{keys[e.key]=true;if([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();if(e.repeat)return;if(e.key===' '||e.key==='Enter'){if(state!==STATES.COMBAT)interact();}if(e.key.toLowerCase()==='i'||e.key==='Escape')toggleMenu();if(state===STATES.COMBAT&&['1','2','3'].includes(e.key))combatAction(e.key==='1'?'attack':'skill',e.key==='2'?'ember':'mend');});
window.addEventListener('keyup',e=>keys[e.key]=false);
document.querySelectorAll('[data-dir]').forEach(b=>{const stop=()=>{move={x:0,y:0};};b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);move={x:b.dataset.dir==='left'?-1:b.dataset.dir==='right'?1:0,y:b.dataset.dir==='up'?-1:b.dataset.dir==='down'?1:0};});b.addEventListener('pointerup',stop);b.addEventListener('pointercancel',stop);});
document.querySelectorAll('[data-act]').forEach(b=>b.addEventListener('pointerdown',e=>{e.preventDefault();if(b.dataset.act==='interact')interact();else toggleMenu();}));
document.addEventListener('visibilitychange',()=>{if(document.hidden){world.stop();keys={};move={x:0,y:0};}else{last=performance.now();world.start(frame);}});window.addEventListener('pagehide',()=>world.stop());window.addEventListener('pageshow',()=>{last=performance.now();world.start(frame);});
refreshMap();renderHud();renderOverlay();world.start(frame);
