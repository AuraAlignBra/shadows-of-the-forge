import './style.css';
import {MAPS,OBJECTS} from './data/world.js';
import {ITEMS,SKILLS,DIALOGUE,LORE,TUTORIAL_STEPS} from './data/content.js';
import {sfx,tone,setMuted} from './core/audio.js';
import {save,load,clear} from './core/save.js';
import {makeEnemy,bossPhase,playerAttack,playerHeavyAttack,playerForgeAscension,playerMend,enemyAttack,resolveParry} from './systems/combat.js';
import {createWorld3D} from './three/scene.js';
import {createInteractionSystem} from './systems/interaction.js';
import {createDialogueController} from './systems/dialogue.js';
import {createInventoryController} from './systems/inventory.js';

const canvas=document.querySelector('#game'),hud=document.querySelector('#hud'),overlay=document.querySelector('#overlay'),interaction=document.querySelector('#interaction'),minimap=document.querySelector('#minimap'),interactButton=document.querySelector('[data-act="interact"]');
const world=createWorld3D(canvas);
const STATES={TITLE:'TITLE',EXPLORE:'EXPLORE',DIALOGUE:'DIALOGUE',COMBAT:'COMBAT',MENU:'MENU',VICTORY:'VICTORY'};
let state=STATES.TITLE,map='town',player={x:11.5,y:12.5,hp:100,maxHp:100,mp:28,maxMp:28,atk:12,def:4,spd:3.2,xp:0,level:1,gold:356,weapon:null,armor:null,items:{potion:3,ether:1}},quest='none',sideQuest='none',hasKey=false,wardenDead=false,near=null,dialog=null,dialogId=null,dialogIndex=0,dialogTyped=0,dialogChoice=false,combat=null,menuTab='items',message='',messageTime=0,last=0,saveClock=0,move={x:0,y:0},keys={},facing=0,lastHud=0;
let victoryReward='',soundMuted=false,reducedMotion=false,tutorialActive=false,tutorialDone=false,tutorialStep=0,tutorialReady=false,tutorialOrigin={x:11.5,y:12.5},loreFound=[];
const saved=load();
if(saved){Object.assign(player,saved.player||{});map=saved.map||'town';quest=saved.quest||'none';sideQuest=saved.sideQuest||'none';hasKey=!!saved.hasKey;wardenDead=!!saved.wardenDead;soundMuted=!!saved.soundMuted;reducedMotion=!!saved.reducedMotion;tutorialDone=!!saved.tutorialDone;tutorialStep=Math.max(0,Math.min(TUTORIAL_STEPS.length-1,saved.tutorialStep||0));tutorialReady=!!saved.tutorialReady;tutorialOrigin={x:player.x,y:player.y};loreFound=Array.isArray(saved.loreFound)?saved.loreFound.filter(id=>LORE[id]):[];const dead=new Set(saved.deadObjects||[]);for(const [zone,list] of Object.entries(OBJECTS))for(const o of list){const legacy=o.type+':'+o.x+':'+o.y;if(dead.has(mapKey(zone,o))||(!saved.version&&dead.has(legacy))){if(o.type==='chest')o.opened=true;else o.dead=true;}}}
setMuted(soundMuted);world.setReducedMotion(reducedMotion);
function mapKey(zone,o){return zone+':'+o.type+':'+o.x+':'+o.y;}
function persist(){save({version:2,player,map,quest,sideQuest,hasKey,wardenDead,soundMuted,reducedMotion,tutorialDone,tutorialStep,tutorialReady,loreFound,deadObjects:Object.entries(OBJECTS).flatMap(([zone,list])=>list.filter(o=>o.dead||o.opened).map(o=>mapKey(zone,o)))});}
function resetJourney(){
 clear();
 inventorySystem.close();dialogueSystem.close();interactionSystem.clear();
 Object.assign(player,{x:11.5,y:12.5,hp:100,maxHp:100,mp:28,maxMp:28,atk:12,def:4,spd:3.2,xp:0,level:1,gold:356,weapon:null,armor:null,items:{potion:3,ether:1}});
 map='town';quest='none';sideQuest='none';hasKey=false;wardenDead=false;
 for(const list of Object.values(OBJECTS))for(const o of list){delete o.dead;delete o.opened;}
 near=null;dialog=null;dialogId=null;dialogIndex=0;dialogTyped=0;dialogChoice=false;combat=null;
 message='';messageTime=0;victoryReward='';menuTab='items';saveClock=0;facing=0;move={x:0,y:0};keys={};promptText='';
 soundMuted=false;reducedMotion=false;setMuted(false);world.setReducedMotion(false);world.setCombatTarget(null);world.setBossEnraged(false);
 tutorialDone=false;tutorialStep=0;tutorialActive=true;tutorialReady=false;tutorialOrigin={x:player.x,y:player.y};loreFound=[];state=STATES.EXPLORE;
 refreshMap();renderHud();persist();tone(440,.18);renderOverlay();
}
function completeSideQuest(){if(sideQuest!=='accepted')return false;const threats=OBJECTS.wilds.filter(o=>o.type==='enemy'&&(o.enemy==='husk'||o.enemy==='wisp'));if(!threats.length||!threats.every(o=>o.dead))return false;sideQuest='done';player.gold+=35;player.items.potion=(player.items.potion||0)+1;sfx.coin();message='ROOK’S BOUNTY · +35 GOLD · +1 EMBER TONIC';messageTime=3.6;persist();return true;}
function say(t){message=t;messageTime=2.8;if(state===STATES.EXPLORE&&!tutorialActive)overlay.innerHTML='<div class="toast">'+t+'</div>';}
function tileAt(x,y){const m=MAPS[map],ix=Math.floor(x),iy=Math.floor(y);if(ix<0||iy<0||ix>=m.w||iy>=m.h)return '#';return m.tiles[iy][ix];}
function solid(x,y){const t=tileAt(x,y);return t==='#'||t==='w'||t==='t';}
function canMove(nx,ny){const r=.22;if(solid(nx-r,ny-r)||solid(nx+r,ny-r)||solid(nx-r,ny+r)||solid(nx+r,ny+r))return false;return !(OBJECTS[map]||[]).some(o=>o.solid&&!o.dead&&Math.hypot(o.x+.5-nx,o.y+.5-ny)<.62);}
function refreshMap(){world.buildMap(map,MAPS[map],OBJECTS[map]);for(const o of OBJECTS[map])if(o.dead||o.opened)world.setObjectActive(o,false);world.setPlayer(player.x,player.y,false,facing);world.setEquipment(player.weapon,player.armor);}
function changeMap(next,x,y){map=next;player.x=x;player.y=y;near=null;showInteraction();refreshMap();persist();say(MAPS[next].name);}
let promptText='';
const dialogueSystem=createDialogueController();
const inventorySystem=createInventoryController({initial:{items:{...(player.items||{})},equipment:{weapon:player.weapon??null,armor:player.armor??null},gold:Number.isFinite(player.gold)?player.gold:0}});
const interactionSystem=createInteractionSystem({
 getPlayer:()=>player,getMap:()=>map,getObjects:()=>Array.isArray(OBJECTS[map])?OBJECTS[map]:[],
 onChange:({target,prompt,action})=>{
  if(state!==STATES.EXPLORE)return;
  near=target;
  if(interaction){interaction.textContent=prompt;interaction.classList.toggle('visible',Boolean(prompt));}
  if(interactButton)interactButton.textContent=action;
  promptText=prompt;
 }
});
function syncInventoryModel(){inventorySystem.sync({items:{...(player.items||{})},equipment:{weapon:player.weapon??null,armor:player.armor??null},gold:Number.isFinite(player.gold)?player.gold:0});}
function showInteraction(){if(state!==STATES.EXPLORE)return;let label='',action='ACT';if(state===STATES.EXPLORE&&near){const names={elder:'ELDER WREXLIN',healer:'SISTER VALE',merchant:'TOVIN’S FORGE',scout:'ROOK',chest:near.opened?'EMPTY CACHE':near.reward?'WATCHKEEPER CACHE':'ASHEN CHEST',door:'SEALED DOOR',gate:'FORGE GATE',exit:near.label||'TRAVEL',memory:'MEMORY SHRINE',enemy:ENEMY_LABELS[near.enemy]||'ENEMY',boss:'THE CINDER WARDEN'};const actions={elder:'TALK',healer:'TALK',merchant:'TRADE',scout:'TALK',chest:near.opened?'CHECK':'OPEN',door:'OPEN',gate:'OPEN',exit:'TRAVEL',memory:'READ',enemy:'FIGHT',boss:'FIGHT'};label='INTERACT  ·  '+(names[near.type]||'');action=actions[near.type]||'ACT';}if(interactButton&&interactButton.textContent!==action)interactButton.textContent=action;if(label!==promptText){promptText=label;interaction.textContent=label;interaction.classList.toggle('visible',!!label);}}
const ENEMY_LABELS={husk:'ASHEN HUSK',wisp:'CINDER WISP',knight:'HOLLOW KNIGHT',boss:'THE CINDER WARDEN'};
function nearby(){near=interactionSystem.update().target||null;showInteraction();if(tutorialActive&&tutorialStep===1&&near?.type==='elder'&&!tutorialReady){tutorialReady=true;persist();renderTutorial();}}
function startDialog(id){dialogId=id;dialog=DIALOGUE[id]||LORE[id]||[];dialogueSystem.openLines(id,dialog.map(line=>({speaker:line.name,text:line.text})));if(LORE[id]&&!loreFound.includes(id)){loreFound.push(id);player.xp+=10;levelCheck();message='MEMORY RECORDED · +10 XP';messageTime=3;persist();}dialogIndex=0;dialogTyped=0;dialogChoice=false;state=STATES.DIALOGUE;renderOverlay();}
function advanceDialog(){if(!dialog||dialogChoice)return;const d=dialog[dialogIndex];if(dialogTyped<d.text.length){dialogTyped=d.text.length;renderOverlay();return;}dialogueSystem.advance();if(dialogId==='elder'&&quest==='none'&&dialogIndex===dialog.length-1){dialogChoice=true;renderOverlay();return;}if(dialogId==='elder'&&tutorialActive&&tutorialStep===2&&quest!=='none'&&dialogIndex===dialog.length-1){tutorialStep=3;tutorialReady=false;dialog=null;dialogId=null;dialogueSystem.close();state=STATES.EXPLORE;persist();renderOverlay();return;}if(dialogId==='scout'&&sideQuest==='none'&&dialogIndex===dialog.length-1){sideQuest='accepted';dialog=null;dialogId=null;dialogueSystem.close();state=STATES.EXPLORE;persist();const done=completeSideQuest();renderOverlay();if(!done)say('ROOK’S TASK ACCEPTED · Clear the Ashen Husk and Cinder Wisp.');return;}dialogIndex++;if(dialogIndex>=dialog.length){const nextState=dialogId==='merchant'?STATES.MENU:STATES.EXPLORE;dialog=null;dialogId=null;dialogueSystem.close();state=nextState;if(nextState===STATES.MENU)menuTab='shop';renderOverlay();}else{dialogTyped=0;renderOverlay();}}
function interact(){
 if(state===STATES.DIALOGUE){advanceDialog();return;}
 if(state!==STATES.EXPLORE)return;
 if(!near){say('Move closer to someone or something to interact.');return;}
 const o=near;
 if(o.type==='elder')startDialog('elder');
 else if(o.type==='healer'){if(player.hp===player.maxHp&&player.mp===player.maxMp)startDialog('healer');else if(player.gold>=8){player.gold-=8;player.hp=player.maxHp;player.mp=player.maxMp;sfx.heal();say('Full restoration · 8 gold');persist();}else say('You need 8 gold for a full rest.');}
 else if(o.type==='merchant')startDialog('merchant');
 else if(o.type==='scout')startDialog(sideQuest==='none'?'scout':sideQuest==='accepted'?'scoutProgress':'scoutDone');
 else if(o.type==='memory')startDialog(o.id);
 else if(o.type==='chest'){if(o.opened)say('The cache is empty.');else{o.opened=true;if(o.reward){const equipped=player.weapon===o.reward||player.armor===o.reward;if(!equipped)equip(o.reward);else player.gold+=30;player.items.potion=(player.items.potion||0)+1;player.gold+=20;sfx.coin();say((equipped?'RELIC CACHE RECLAIMED':'RELIC EQUIPPED')+' · '+ITEMS[o.reward].name+' · +1 TONIC · +20 GOLD');}else{hasKey=true;player.items.potion=(player.items.potion||0)+1;player.gold+=15;sfx.coin();say('ASHEN KEY FOUND · +1 TONIC · +15 GOLD');}world.setObjectActive(o,false);persist();}}
 else if(o.type==='door'||o.type==='gate'){if(hasKey)changeMap('dungeon',2.5,14);else say('The Forge-marked gate needs the Ashen Key.');}
 else if(o.type==='exit'){if(map==='town')changeMap('wilds',2.5,14);else if(map==='wilds')changeMap('town',11.5,14);else changeMap('wilds',20.5,14);}
 else if(o.type==='enemy'||o.type==='boss'){if(o.dead){say('Only ash remains.');return;}beginCombat(o);}
}

function beginCombat(o){
 const enemy=makeEnemy(o.enemy);
 combat={object:o,enemy,log:enemy.name+' approaches.',attackCooldown:0,heavyCooldown:0,enemyCooldown:1.15,telegraph:0,guardTimer:0,parryTimer:0,staggerTimer:0,dodgeTimer:0,combo:0,comboTimer:0,focus:0,counterWindow:0,bossPhase:1};
 state=STATES.COMBAT;world.setCombatTarget(o.x+.5,o.y+.5);renderOverlay();
}
function endCombat(victory){
 const o=combat.object;
 if(victory){if(tutorialActive&&tutorialStep===4){tutorialReady=true;persist();}o.dead=true;player.xp+=combat.enemy.xp;player.gold+=combat.enemy.gold;const drop=combat.enemy.drop;let loot='';if(drop&&Math.random()<drop.chance){player.items[drop.item]=(player.items[drop.item]||0)+drop.count;loot=' · +'+drop.count+' '+ITEMS[drop.item].name;}message='VICTORY · +'+combat.enemy.xp+' XP · +'+combat.enemy.gold+' GOLD'+loot;messageTime=3;world.setObjectActive(o,false);world.hitAt(o.x+.5,o.y+.5,'#ffb35d');world.damageText(o.x+.5,o.y+.5,'✦','#ffd58b');if(o.type==='boss'){wardenDead=true;quest='done';state=STATES.VICTORY;victoryReward=message;sfx.win();}else state=STATES.EXPLORE;levelCheck();completeSideQuest();persist();}
 else{player.hp=1;changeMap('town',11.5,12.5);message='Sister Vale brought you back to Hearthglen.';messageTime=3;state=STATES.EXPLORE;}
 combat=null;world.setCombatTarget(null);renderOverlay();
}
function levelCheck(){let gained=0;while(player.xp>=player.level*45){player.xp-=player.level*45;player.level++;player.maxHp+=14;player.maxMp+=5;player.atk+=3;player.def+=1;player.hp=player.maxHp;player.mp=player.maxMp;gained++;}if(gained){sfx.win();message='LEVEL UP · LEVEL '+player.level+(gained>1?' · '+gained+' LEVELS':'');messageTime=3;}}
function combatAction(action,id){
 if(!combat||state!==STATES.COMBAT)return;
 const e=combat.enemy,o=combat.object,dist=Math.hypot(o.x+.5-player.x,o.y+.5-player.y);
 if(action==='attack'){
  if(combat.attackCooldown>0)return;
  if(dist>3.25){combat.log='Target out of reach — close the gap.';updateCombatText();return;}
  facing=Math.atan2(o.x+.5-player.x,o.y+.5-player.y);
  const lunge=Math.min(.78,Math.max(0,dist-1.35)),lx=(o.x+.5-player.x)/(dist||1),ly=(o.y+.5-player.y)/(dist||1);
  const lungeX=player.x+lx*lunge,lungeY=player.y+ly*lunge;
  if(canMove(lungeX,player.y))player.x=lungeX;if(canMove(player.x,lungeY))player.y=lungeY;
  world.setPlayer(player.x,player.y,false,facing);
  const nextCombo=(combat.combo%4)+1,counter= combat.counterWindow>0;const r=playerAttack(player,e,null,nextCombo,counter?1.55:1);combat.combo=nextCombo;combat.comboTimer=2.1;combat.attackCooldown=.43;combat.focus=Math.min(100,combat.focus+(counter?16:9));combat.counterWindow=0;
  combat.log=(counter?'EVASION COUNTER · ':r.crit?'CRITICAL! ':'')+'Combo '+combat.combo+' · '+r.dmg+' damage';if(r.staggered){combat.staggerTimer=combat.enemy.id==='boss'?.75:1.35;combat.telegraph=0;combat.enemyCooldown=.8;combat.log='POSTURE BREAK · '+combat.enemy.name+' staggered!';}
  world.setPlayer(player.x,player.y,false,facing);world.attack(combat.combo-1);world.shake(r.crit?.38:.13);
  world.hitAt(o.x+.5,o.y+.5,r.crit?'#ffe18b':'#ff9a58');world.damageText(o.x+.5,o.y+.5,String(r.dmg),r.crit?'#ffe18b':'#fff0bf');
 }else if(action==='heavy'){
  if(combat.heavyCooldown>0)return;
  if(dist>2.25){combat.log='Move into heavy-attack range.';updateCombatText();return;}
  const r=playerHeavyAttack(player,e);combat.heavyCooldown=1.25;combat.combo=0;combat.focus=Math.min(100,combat.focus+17);combat.log='HEAVY FINISHER · '+r.dmg+' damage · +17 FOCUS';
  world.setPlayer(player.x,player.y,false,facing);world.attack(4);world.shake(.42);world.hitAt(o.x+.5,o.y+.5,'#ffd27d');world.damageText(o.x+.5,o.y+.5,String(r.dmg),'#ffd27d');
  if(r.staggered){combat.staggerTimer=combat.enemy.id==='boss'?.75:1.35;combat.telegraph=0;combat.enemyCooldown=.8;combat.log='POSTURE BREAK · '+combat.enemy.name+' staggered!';}
 }else if(action==='ultimate'){
  if(combat.attackCooldown>0){combat.log='Recover before unleashing Forge Ascension.';updateCombatText();return;}
  if(combat.focus<100){combat.log='Forge Ascension needs 100 Focus. Keep the pressure on.';updateCombatText();return;}
  if(dist>3.1){combat.log='Close the distance before Forge Ascension.';updateCombatText();return;}
  combat.focus=0;combat.combo=0;const r=playerForgeAscension(player,e);combat.attackCooldown=1.15;
  combat.log='FORGE ASCENSION · '+r.dmg+' DAMAGE · THE FLAME ANSWERS';
  if(r.staggered){combat.staggerTimer=combat.enemy.id==='boss'?.95:1.6;combat.telegraph=0;combat.enemyCooldown=.9;combat.log='FORGE ASCENSION · POSTURE SHATTERED!';}
  world.setPlayer(player.x,player.y,false,facing);world.attack(4);world.shake(.58);world.hitAt(o.x+.5,o.y+.5,'#ffe09a');world.damageText(o.x+.5,o.y+.5,'ASCEND','#ffe09a');
 }else if(action==='special'){
  if(combat.attackCooldown>0){combat.log='Recover before using Emberbrand again.';updateCombatText();return;}
  const sk=SKILLS.ember;
  if(player.mp<sk.cost){combat.log='Not enough MP for Emberbrand.';updateCombatText();return;}
  if(dist>2.8){combat.log='Get closer before unleashing Emberbrand.';updateCombatText();return;}
  player.mp-=sk.cost;const r=playerAttack(player,e,sk);combat.attackCooldown=.85;combat.combo=0;
  combat.log='EMBERBRAND · '+r.dmg+' damage';if(r.staggered){combat.staggerTimer=combat.enemy.id==='boss'?.75:1.35;combat.telegraph=0;combat.enemyCooldown=.8;combat.log='POSTURE BREAK · '+combat.enemy.name+' staggered!';}world.attack(4);world.shake(.32);world.hitAt(o.x+.5,o.y+.5,'#ff713e');world.damageText(o.x+.5,o.y+.5,String(r.dmg),'#ffbd72');
 }else if(action==='mend'){
  const result=playerMend(player);
  if(result.reason==='mp'){combat.log='Not enough MP for Kindle.';updateCombatText();return;}
  if(result.reason==='full'){combat.log='Health is already full.';updateCombatText();return;}
  const healed=result.healed;combat.log='KINDLE · RESTORED '+healed+' HP · '+SKILLS.mend.cost+' MP';sfx.heal();world.hitAt(player.x,player.y,'#9fe8b2');world.damageText(player.x,player.y,'+'+healed,'#baf5c7');
 }else if(action==='dodge'){
  if(combat.dodgeTimer>0)return;
  let dx=move.x,dy=move.y;
  if(!dx&&!dy){dx=player.x-(o.x+.5);dy=player.y-(o.y+.5);const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;}
  const nx=player.x+dx*.95,ny=player.y+dy*.95;
  if(canMove(nx,player.y))player.x=nx;if(canMove(player.x,ny))player.y=ny;
  combat.dodgeTimer=1.05;combat.invulnerable=.88;if(combat.telegraph>0)combat.focus=Math.min(100,combat.focus+22);combat.log='Perfect evade window — counterattack now!';
  world.setPlayer(player.x,player.y,true,Math.atan2(dx,dy));world.dodge();world.shake(.08);
 }else if(action==='guard'){
  combat.guardTimer=.9;combat.parryTimer=0;combat.log='Guard raised. Incoming damage reduced.';world.guard();
 }else if(action==='parry'){
  combat.guardTimer=.55;combat.parryTimer=.48;combat.log='PARRY READY — release it just before impact.';world.guard();
 }else if(action==='potion'){
  if(!player.items.potion){combat.log='No Ember Tonics remaining.';updateCombatText();return;}
  if(player.hp===player.maxHp){combat.log='Health is already full.';updateCombatText();return;}
  player.items.potion--;const healed=Math.min(ITEMS.potion.effect,player.maxHp-player.hp);player.hp+=healed;combat.log='Ember Tonic restores '+healed+' HP.';sfx.heal();
 }else if(action==='retreat'){
  if(e.id==='boss'){combat.log='The Warden seals the arena. There is no escape.';updateCombatText();return;}
  combat=null;state=STATES.EXPLORE;world.setCombatTarget(null);say('You broke away from the encounter.');renderOverlay();return;
 }
 if(e.id==='boss')world.setBossEnraged(e.hp<=e.maxHp*.5);
 if(e.hp<=0){endCombat(true);return;}
 updateCombatText();renderHud();
}
function updateCombatText(){
 if(!combat)return;
 const panel=document.querySelector('.combat-hud');if(panel)panel.classList.toggle('telegraph',combat.telegraph>0);const log=document.querySelector('#combat-log');if(log)log.textContent=combat.log;
 const fill=document.querySelector('#combat-enemy-fill');if(fill)fill.style.width=(combat.enemy.hp/combat.enemy.maxHp*100)+'%';
 const hp=document.querySelector('#combat-enemy-hp');if(hp)hp.textContent=combat.enemy.hp+' / '+combat.enemy.maxHp+' HP';const posture=document.querySelector('#combat-posture-fill');if(posture)posture.style.width=((combat.enemy.posture||0)/(combat.enemy.maxPosture||100)*100)+'%';const focus=document.querySelector('#combat-focus-fill');if(focus)focus.style.width=combat.focus+'%';const asc=document.querySelector('[data-action="ultimate"]');if(asc)asc.disabled=combat.focus<100;
}
function enemyTurn(){
 if(!combat)return;
 if(combat.parryTimer>0){combat.parryTimer=0;combat.guardTimer=0;combat.staggerTimer=resolveParry(combat.enemy);combat.focus=Math.min(100,combat.focus+28);combat.enemyCooldown=.7;combat.log=combat.enemy.id==='boss'?'PERFECT PARRY · The Warden reels. Punish the opening!':'PERFECT PARRY · Enemy staggered. Strike now!';world.shake(.28);world.hitAt(combat.object.x+.5,combat.object.y+.5,'#9fe8ff');world.damageText(combat.object.x+.5,combat.object.y+.5,'PARRY','#a8edff');updateCombatText();return;}
 const guarded=combat.guardTimer>0;
 const dmg=enemyAttack(player,combat.enemy,guarded);combat.guardTimer=0;
 combat.log=guarded?'Guard breaks the impact — '+dmg+' damage taken.':combat.enemy.lastHeavy?'Crushing strike · '+dmg+' damage!':combat.enemy.lastDrain?'The Wisp siphons '+combat.enemy.lastDrainAmount+' MP · '+dmg+' damage.':combat.enemy.name+' hits for '+dmg+'.';
 world.setFlash();world.hitAt(player.x,player.y,'#f26b57');world.damageText(player.x,player.y,String(dmg),'#ff8273');world.shake(guarded?.1:.22);
 if(player.hp<=0){endCombat(false);return;}
 combat.enemyCooldown=combat.enemy.id==='boss'?(bossPhase(combat.enemy)===3?.68:bossPhase(combat.enemy)===2?.82:.95):1.25;updateCombatText();renderHud();
}
function equip(id){const it=ITEMS[id];if(it.type==='weapon'){if(player.weapon===id){player.atk-=it.atk;player.weapon=null;}else{if(player.weapon)player.atk-=ITEMS[player.weapon].atk;player.weapon=id;player.atk+=it.atk;}}else if(it.type==='armor'){if(player.armor===id){player.def-=it.def;player.armor=null;}else{if(player.armor)player.def-=ITEMS[player.armor].def;player.armor=id;player.def+=it.def;}}world.setEquipment(player.weapon,player.armor);}
function useItem(id,shop){
 const it=ITEMS[id];if(!it)return;
 if(shop){if(player.weapon===id||player.armor===id)equip(id);else{if(player.gold<it.price){say('Not enough gold.');return;}player.gold-=it.price;if(it.type==='consumable')player.items[id]=(player.items[id]||0)+1;else equip(id);sfx.coin();}persist();syncInventoryModel();renderOverlay();return;}
 if(it.type==='weapon'||it.type==='armor'){equip(id);persist();syncInventoryModel();renderOverlay();return;}
 if(it.type==='consumable'&&player.items[id]){player.items[id]--;if(id==='potion')player.hp=Math.min(player.maxHp,player.hp+it.effect);if(id==='ether')player.mp=Math.min(player.maxMp,player.mp+it.effect);sfx.heal();persist();syncInventoryModel();renderOverlay();}
}
function mainObjective(){
 if(quest==='done')return 'STORY COMPLETE · The First Flame is restored.';
 if(quest==='none')return 'MAIN QUEST · Speak to Elder Wrexlin in Hearthglen.';
 if(map==='town'&&!hasKey)return 'MAIN QUEST · Travel to Cinderwood and find the Ashen Key chest.';
 if(map==='wilds'&&!hasKey)return 'MAIN QUEST · Open the Ashen Chest in the northern clearing. Fighting wilds is optional.';
 if(hasKey&&map==='town')return 'MAIN QUEST · Return to Cinderwood and reach the Forge Gate in the east.';
 if(hasKey&&map==='wilds')return 'MAIN QUEST · Reach the eastern Forge Gate and enter the Hollow Watch.';
 if(map==='dungeon'){const n=OBJECTS.dungeon.filter(o=>o.type==='enemy'&&o.enemy==='knight'&&!o.dead).length;return n?'BOSS ROUTE · Defeat '+n+' Hollow Knight'+(n===1?'':'s')+' guarding the far chamber.':'BOSS UNLOCKED · Find the Cinder Warden in the far chamber.';}
 return 'MAIN QUEST · Follow the marked route.';
}
function renderMinimap(){
 if(!minimap)return;minimap.style.display=state===STATES.TITLE?'none':'block';if(state===STATES.TITLE)return;
 const ctx=minimap.getContext('2d'),m=MAPS[map],sx=minimap.width/m.w,sy=minimap.height/m.h;
 ctx.clearRect(0,0,minimap.width,minimap.height);
 for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){const t=m.tiles[y][x];ctx.fillStyle=t==='#'?'#343438':t==='w'?'#477e8a':t==='t'?'#2e4d37':map==='dungeon'?'#514a44':'#68724d';ctx.fillRect(x*sx,y*sy,sx+.35,sy+.35);}
 const colors={elder:'#8dc7df',healer:'#8dc7df',merchant:'#8dc7df',scout:'#8dc7df',chest:'#f0c46e',enemy:'#e16c5c',boss:'#ff563f',gate:'#c6a3df',door:'#c6a3df',exit:'#e2d5bd',memory:'#b99be8'};
 for(const o of OBJECTS[map]){if(o.dead||o.opened)continue;ctx.fillStyle=colors[o.type]||'#e2d5bd';ctx.fillRect((o.x+.2)*sx,(o.y+.2)*sy,sx*.6,sy*.6);const guards=OBJECTS.dungeon.filter(v=>v.type==='enemy'&&v.enemy==='knight'&&!v.dead).length;const mainTarget=quest==='none'?map==='town'&&o.type==='elder':quest==='accepted'&&!hasKey?map==='wilds'&&o.type==='chest'&&!o.reward:quest==='accepted'&&hasKey?(map==='wilds'&&o.type==='gate'||map==='dungeon'&&((guards>0&&o.type==='enemy'&&o.enemy==='knight')||(guards===0&&o.type==='boss'))):false;const sideTarget=sideQuest==='accepted'&&map==='wilds'&&o.type==='enemy';if(mainTarget||sideTarget){ctx.beginPath();ctx.arc((o.x+.5)*sx,(o.y+.5)*sy,Math.max(3,sx*.7),0,Math.PI*2);ctx.strokeStyle=mainTarget?'#fff0a4':'#b8e39b';ctx.lineWidth=1.5;ctx.stroke();}}
 ctx.beginPath();ctx.arc(player.x*sx,player.y*sy,Math.max(2.1,sx*.42),0,Math.PI*2);ctx.fillStyle='#ffe7a8';ctx.fill();ctx.strokeStyle='#33251d';ctx.lineWidth=1;ctx.stroke();
 ctx.strokeStyle='rgba(239,207,158,.55)';ctx.lineWidth=1;ctx.strokeRect(.5,.5,minimap.width-1,minimap.height-1);
}
function renderHud(){
 hud.innerHTML='<div class="hud-top"><div class="brand"><b>SHADOWS</b><i> OF THE FORGE</i></div><div class="zone">'+(map==='town'?'HEARTHGLEN':MAPS[map].name.toUpperCase())+'</div><div class="wallet">LV '+player.level+' <span>•</span> '+(Number.isFinite(player.gold)?player.gold:0)+'</div></div><div class="vitals"><div class="meter hp"><label>HP</label><div><i style="width:'+(player.hp/player.maxHp*100)+'%"></i></div><b>'+player.hp+'/'+player.maxHp+'</b></div><div class="meter mp"><label>MP</label><div><i style="width:'+(player.mp/player.maxMp*100)+'%"></i></div><b>'+player.mp+'/'+player.maxMp+'</b></div><div class="meter xp"><label>XP</label><div><i style="width:'+(player.xp/(player.level*45)*100)+'%"></i></div><b>'+player.xp+'/'+(player.level*45)+'</b></div></div><div class="quest">'+mainObjective()+(sideQuest==='accepted'?' · SIDE TASK: Clear the Musk & Wisp':sideQuest==='done'?' · SIDE TASK COMPLETE':'')+'</div>';renderMinimap();
}
function renderOverlay(){
 document.body.classList.toggle('in-combat',state===STATES.COMBAT);
 if(state===STATES.TITLE){overlay.innerHTML='<section class="panel title"><div class="sigil">✦</div><p class="eyebrow">A THIRD-PERSON DARK-FANTASY ACTION RPG</p><h1>SHADOWS<br><em>OF THE FORGE</em></h1><p class="tagline">A fallen order. A dying flame. A world worth saving.</p><div class="title-actions"><button id="start" class="primary">BEGIN YOUR JOURNEY</button><button id="continue" class="secondary">CONTINUE JOURNEY</button><button id="guide" class="secondary">HOW TO PLAY</button></div><div class="micro">MOVE · LEFT PAD / WASD &nbsp; INTERACT · TALK / SPACE &nbsp; BAG · MENU</div></section>';document.querySelector('#start').onclick=()=>{overlay.innerHTML='<section class="intro-caption"><div class="eyebrow">THE FORGE REMEMBERS</div><h2>WHEN THE ASHES AWAKEN</h2><p>Beyond the gate, your reckoning begins.</p><div class="intro-progress">ENTERING THE FORGE</div></section>';world.playIntro(()=>{overlay.innerHTML='';resetJourney();});};document.querySelector('#continue').onclick=()=>{state=STATES.EXPLORE;tutorialActive=!tutorialDone;if(tutorialActive&&tutorialStep===0){tutorialOrigin={x:player.x,y:player.y};tutorialReady=false;}refreshMap();renderOverlay();};document.querySelector('#guide').onclick=()=>{state=STATES.EXPLORE;tutorialDone=false;tutorialActive=true;tutorialStep=0;tutorialReady=false;tutorialOrigin={x:player.x,y:player.y};refreshMap();renderOverlay();};return;}
 if(state===STATES.DIALOGUE){const d=dialog[dialogIndex];overlay.innerHTML='<section class="dialog-card"><div class="portrait-ring"><div class="portrait">'+d.name[0]+'</div></div><div class="dialog-copy"><div class="speaker">'+d.name+'</div><p id="dialog-text"></p>'+(dialogChoice?'<div class="dialog-choices"><button id="accept-quest" class="primary">I’LL FIND THE KEY</button><button id="later-quest" class="secondary">NOT YET</button></div>':'<button id="next" class="primary">'+(dialogTyped<d.text.length?'SKIP TEXT':'CONTINUE')+' <span>↗</span></button>')+'</div></section>';document.querySelector('#dialog-text').textContent=d.text.slice(0,Math.floor(dialogTyped));if(dialogChoice){document.querySelector('#accept-quest').onclick=()=>{quest='accepted';dialog=null;dialogId=null;dialogueSystem.close();dialogChoice=false;state=STATES.EXPLORE;if(tutorialActive&&tutorialStep===2){tutorialStep=3;tutorialReady=false;}persist();renderOverlay();say('QUEST ACCEPTED · Find the Ashen Key.');};document.querySelector('#later-quest').onclick=()=>{dialog=null;dialogId=null;dialogueSystem.close();dialogChoice=false;state=STATES.EXPLORE;renderOverlay();say('Elder Wrexlin will be here when you are ready.');};}else document.querySelector('#next').onclick=advanceDialog;return;}
 if(state===STATES.COMBAT){const e=combat.enemy;overlay.innerHTML='<section class="combat-hud"><div class="combat-heading"><span>LOCKED TARGET</span><b>'+e.name+'</b><div class="combat-enemy-hp"><i id="combat-enemy-fill" style="width:'+(e.hp/e.maxHp*100)+'%"></i></div><small>POSTURE</small><div class="combat-posture"><i id="combat-posture-fill" style="width:'+((e.posture||0)/(e.maxPosture||100)*100)+'%"></i></div><small id="combat-enemy-hp">'+e.hp+' / '+e.maxHp+' HP</small><small>FORGE FOCUS</small><div class="combat-focus"><i id="combat-focus-fill" style="width:'+combat.focus+'%"></i></div></div><p id="combat-log">'+combat.log+'</p><div class="combat-actions"><button data-action="attack" class="combat-primary">⚔ LIGHT ATTACK <small>J / TAP</small></button><button data-action="heavy">✦ HEAVY <small>R · FINISHER</small></button><button data-action="special">✧ EMBERBRAND <small>6 MP</small></button><button data-action="ultimate" '+(combat.focus<100?'disabled':'')+'>✦ FORGE ASCENSION <small>100 FOCUS</small></button><button data-action="dodge">↗ DODGE <small>K</small></button><button data-action="guard">▣ GUARD <small>L</small></button><button data-action="parry">✦ PARRY <small>P · TIMED</small></button><button data-action="mend">✧ KINDLE <small>5 MP · +32 HP</small></button><button data-action="potion">✚ TONIC <small>'+(player.items.potion||0)+' LEFT</small></button><button data-action="retreat">RETREAT</button></div></section>';overlay.querySelectorAll('[data-action]').forEach(b=>{const act=()=>combatAction(b.dataset.action);b.addEventListener('pointerdown',e=>{e.preventDefault();act();},{passive:false});b.addEventListener('click',e=>{if(e.detail===0)act();});});return;}
 if(state===STATES.MENU){
 if(menuTab==='settings'){overlay.innerHTML='<section class="menu-card settings-card"><button class="close" id="close">×</button><div class="eyebrow">PLAYER PREFERENCES</div><h2>Game Settings</h2><div class="settings-row"><div><b>Sound effects</b><small>Mute or restore the synthesized game audio.</small></div><button id="toggle-sound" class="setting-toggle" aria-pressed="'+(!soundMuted)+'">'+(soundMuted?'MUTED':'ON')+'</button></div><div class="settings-row"><div><b>Reduced motion</b><small>Disable camera shake and impact flashes.</small></div><button id="toggle-motion" class="setting-toggle" aria-pressed="'+reducedMotion+'">'+(reducedMotion?'ON':'OFF')+'</button></div><button class="secondary save-btn" id="replay-tutorial">REPLAY TUTORIAL</button><button class="secondary save-btn" id="back-pack">BACK TO PACK</button></section>';document.querySelector('#close').onclick=()=>{state=STATES.EXPLORE;renderOverlay();};document.querySelector('#replay-tutorial').onclick=()=>{tutorialDone=false;tutorialStep=0;tutorialActive=true;tutorialReady=false;tutorialOrigin={x:player.x,y:player.y};state=STATES.EXPLORE;persist();renderOverlay();};document.querySelector('#back-pack').onclick=()=>{menuTab='items';renderOverlay();};document.querySelector('#toggle-sound').onclick=()=>{soundMuted=!soundMuted;setMuted(soundMuted);persist();renderOverlay();};document.querySelector('#toggle-motion').onclick=()=>{reducedMotion=!reducedMotion;world.setReducedMotion(reducedMotion);persist();renderOverlay();};return;}
 if(menuTab==='journal'){const stage=quest==='done'?4:quest==='accepted'?(map==='dungeon'?3:hasKey?2:1):0,steps=['Speak with Elder Wrexlin in Hearthglen','Find the Ashen Key chest in Cinderwood','Use the Ashen Key at the eastern Forge Gate','Defeat the two Hollow Knights, then face the Cinder Warden'];const guards=OBJECTS.dungeon.filter(o=>o.type==='enemy'&&o.enemy==='knight'&&!o.dead).length;const summary=quest==='done'?'The First Flame burns again. The Warden’s seal is yours, and Hearthglen is safe.':quest==='accepted'?(map==='dungeon'?(guards?'You have entered the Hollow Watch. Two Hollow Knights guard the approach; defeat them to break the Warden’s seal.':'The guard line is broken. The Cinder Warden waits in the far northern chamber.'):(hasKey?'The Ashen Key is in your pack. Return to Cinderwood and travel to the eastern Forge Gate.':'Travel from Hearthglen to Cinderwood. The Ashen Key is inside the Ashen Chest in the northern clearing. Fighting the wild creatures is optional.')):'Speak with Elder Wrexlin in Hearthglen’s central square. He gives the main story quest.';const loreNames={hearthstone:'The Old Forge',streamstone:'A Voice in Stone'},loreStatus=Object.keys(LORE).map(id=>loreFound.includes(id)?loreNames[id]:'UNFOUND').join(' · ');const sideCount=OBJECTS.wilds.filter(o=>o.type==='enemy'&&o.dead).length,sideSummary=sideQuest==='done'?'COMPLETE · +35 GOLD · +1 EMBER TONIC':sideQuest==='accepted'?sideCount+'/2 threats cleared · Defeat the Ashen Husk and Cinder Wisp.':'OPTIONAL · Ask Rook in Hearthglen about the danger along the stream.';overlay.innerHTML='<section class="menu-card journal-card"><button class="close" id="close">×</button><div class="eyebrow">FIELD JOURNAL · HEARTHGLEN CHRONICLES</div><h2>'+(quest==='done'?'The First Flame':quest==='accepted'?'The Ashen Key':'A Quiet Flame')+'</h2><p class="journal-summary">'+summary+'</p><div class="statline">REGION '+MAPS[map].name+' · LEVEL '+player.level+' · '+player.gold+' GOLD</div><div class="journal-steps">'+steps.map((step,i)=>'<div class="journal-step '+(i<stage?'complete':i===stage?'current':'locked')+'"><span>'+(i<stage?'✓':i===stage?'◆':'○')+'</span><div><b>'+step+'</b><small>'+(i<stage?'COMPLETE':i===stage?'CURRENT OBJECTIVE':'NOT YET REVEALED')+'</small></div></div>').join('')+'</div><div class="sidequest-entry"><b>ROOK’S FIELD TASK</b><p>'+sideSummary+'</p></div><div class="lore-entry"><b>MEMORY FRAGMENTS · '+loreFound.length+'/'+Object.keys(LORE).length+'</b><p>'+loreStatus+'</p></div><div class="journal-controls"><b>WHO YOU ARE MEETING</b><p>Elder Wrexlin = main-story quest giver. Sister Vale = healer. Tovin = equipment merchant. Rook = optional side-quest scout. Ashen Husks, Cinder Wisps and Hollow Knights are hostile enemies, not villagers. Only interact with a creature when its prompt says FIGHT.</p></div><div class="journal-controls"><b>HOW TO REACH THE BOSS</b><p>Hearthglen → Cinderwood → open the Ashen Chest in the north → take the Ashen Key → use the Forge Gate at the east edge → enter the Hollow Watch → defeat both Hollow Knights → go to the far northern chamber and fight the Cinder Warden.</p></div><div class="journal-controls"><b>FIELD CONTROLS</b><p>Move: D-pad or WASD · Interact: TALK / OPEN / FIGHT · Pack: BAG or I · Combat: light attack, heavy attack, dodge, guard and parry. Rook’s side task is optional.</p></div><button class="secondary save-btn" id="back-pack">BACK TO PACK</button></section>';document.querySelector('#close').onclick=()=>{state=STATES.EXPLORE;renderOverlay();};document.querySelector('#back-pack').onclick=()=>{menuTab='items';renderOverlay();};return;}
 const isShop=menuTab==='shop',ids=isShop?['potion','ether','ironblade','ward']:Array.from(new Set([...Object.keys(player.items).filter(k=>player.items[k]>0),player.weapon,player.armor].filter(Boolean)));overlay.innerHTML='<section class="menu-card"><button class="close" id="close">×</button><button class="journal-open" id="journal">JOURNAL</button><button class="settings-open" id="settings">OPTIONS</button><div class="eyebrow">'+(isShop?'TOVIN’S FORGE GOODS':'YOUR TRAVEL PACK')+'</div><h2>'+(isShop?'Choose your upgrade':'Inventory & Equipment')+'</h2><div class="statline">ATK '+player.atk+' · DEF '+player.def+' · GOLD '+player.gold+'</div><div class="item-list">'+ids.map(id=>{const it=ITEMS[id],equipped=player.weapon===id||player.armor===id;return '<div class="item-row"><div><b>'+it.name+'</b><small>'+it.desc+(equipped?' · EQUIPPED':'')+'</small></div><button data-item="'+id+'">'+(isShop?(equipped?'REMOVE':it.price+'G'):it.type==='consumable'?'USE':equipped?'UNEQUIP':'EQUIP')+'</button></div>';}).join('')+'</div><button class="secondary save-btn" id="save">SAVE JOURNEY</button></section>';document.querySelector('#close').onclick=()=>{state=STATES.EXPLORE;renderOverlay();};document.querySelector('#journal').onclick=()=>{menuTab='journal';if(tutorialActive&&tutorialStep===3){tutorialStep=4;tutorialReady=false;persist();}renderOverlay();};document.querySelector('#settings').onclick=()=>{menuTab='settings';renderOverlay();};document.querySelector('#save').onclick=()=>{persist();say('Journey saved.');};overlay.querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>useItem(b.dataset.item,isShop));return;}
 if(state===STATES.VICTORY){overlay.innerHTML='<section class="panel victory"><div class="sigil">✦</div><div class="eyebrow">THE FIRST FLAME REMEMBERS</div><h1>THE SEAL<br><em>IS RESTORED</em></h1><p>Hearthglen’s fires burn again. You became the legend they needed.</p><p class="victory-reward">'+victoryReward+'</p><button class="primary" id="again">BEGIN A NEW LEGEND</button><button class="secondary" id="title">RETURN TO TITLE</button></section>';document.querySelector('#again').onclick=()=>{clear();location.reload();};document.querySelector('#title').onclick=()=>{state=STATES.TITLE;renderOverlay();};return;}
 if(state===STATES.EXPLORE&&tutorialActive){renderTutorial();return;}overlay.innerHTML=messageTime>0?'<div class="toast">'+message+'</div>':'';
}
function renderTutorial(){
 const step=TUTORIAL_STEPS[tutorialStep],ready=tutorialReady||(tutorialStep===4&&quest==='done')||tutorialStep===TUTORIAL_STEPS.length-1;
 const gate=tutorialStep===0?'MOVE TO CONTINUE':tutorialStep===1?'FIND ELDER WREXLIN':tutorialStep===2?'ACCEPT THE ASHEN KEY QUEST':tutorialStep===3?'OPEN THE FIELD JOURNAL':tutorialStep===4?'WIN YOUR FIRST BATTLE':'FINISH TUTORIAL';
 overlay.innerHTML='<section class="tutorial-card"><div class="eyebrow">FIELD GUIDE · LESSON '+(tutorialStep+1)+' / '+TUTORIAL_STEPS.length+'</div><h2>'+step.title+'</h2><p>'+step.body+'</p><div class="tutorial-practice">'+step.practice+'</div><div class="tutorial-actions"><button class="primary" id="tutorial-next" '+(ready?'':'disabled')+'>'+(ready?(tutorialStep===TUTORIAL_STEPS.length-1?'FINISH TUTORIAL':'NEXT LESSON'):gate)+'</button><button class="secondary" id="tutorial-skip">SKIP</button></div></section>';
 document.querySelector('#tutorial-next').onclick=()=>{if(!ready)return;if(tutorialStep>=TUTORIAL_STEPS.length-1){tutorialActive=false;tutorialDone=true;tutorialReady=false;}else{tutorialStep++;tutorialReady=false;}persist();renderOverlay();};
 document.querySelector('#tutorial-skip').onclick=()=>{tutorialActive=false;tutorialDone=true;tutorialReady=false;persist();renderOverlay();};
}
function toggleMenu(){if(state===STATES.EXPLORE){syncInventoryModel();inventorySystem.open('items');state=STATES.MENU;menuTab='items';renderOverlay();}else if(state===STATES.MENU){inventorySystem.close();state=STATES.EXPLORE;renderOverlay();showInteraction();}}
function update(dt,time){
 if(state!==STATES.MENU&&inventorySystem.getState().isOpen)inventorySystem.close();
 showInteraction();saveClock+=dt;if(saveClock>5){persist();saveClock=0;}
 if(messageTime>0){messageTime-=dt;if(messageTime<=0&&state===STATES.EXPLORE&&!tutorialActive)overlay.innerHTML='';}
 if(state===STATES.DIALOGUE&&dialog&&!dialogChoice){const d=dialog[dialogIndex];dialogTyped=Math.min(d.text.length,dialogTyped+dt*52);const textNode=document.querySelector('#dialog-text');if(textNode)textNode.textContent=d.text.slice(0,Math.floor(dialogTyped));}
 if(state===STATES.EXPLORE||state===STATES.COMBAT){
  let dx=move.x,dy=move.y;if(!dx&&!dy){dx=(keys.ArrowRight||keys.d)?1:(keys.ArrowLeft||keys.a)?-1:0;dy=(keys.ArrowDown||keys.s)?1:(keys.ArrowUp||keys.w)?-1:0;}
  if(dx||dy){const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;const nx=player.x+dx*player.spd*dt,ny=player.y+dy*player.spd*dt;if(canMove(nx,player.y))player.x=nx;if(canMove(player.x,ny))player.y=ny;facing=Math.atan2(dx,dy);if(tutorialActive&&tutorialStep===0&&!tutorialReady&&Math.hypot(player.x-tutorialOrigin.x,player.y-tutorialOrigin.y)>1){tutorialReady=true;persist();renderTutorial();}if(state===STATES.EXPLORE)nearby();}else if(state===STATES.EXPLORE)nearby();
  if(state===STATES.COMBAT&&combat){const o=combat.object;facing=Math.atan2(o.x+.5-player.x,o.y+.5-player.y);world.setCombatTarget(o.x+.5,o.y+.5);}
  world.setPlayer(player.x,player.y,!!(dx||dy),facing);
 }
 if(state===STATES.COMBAT&&combat){
  combat.attackCooldown=Math.max(0,combat.attackCooldown-dt);combat.heavyCooldown=Math.max(0,(combat.heavyCooldown||0)-dt);combat.dodgeTimer=Math.max(0,combat.dodgeTimer-dt);combat.parryTimer=Math.max(0,combat.parryTimer-dt);combat.staggerTimer=Math.max(0,combat.staggerTimer-dt);combat.invulnerable=Math.max(0,(combat.invulnerable||0)-dt);combat.guardTimer=Math.max(0,combat.guardTimer-dt);combat.comboTimer=Math.max(0,combat.comboTimer-dt);combat.counterWindow=Math.max(0,(combat.counterWindow||0)-dt);if(!combat.comboTimer)combat.combo=0;
   if(combat.enemy.id==='boss'){const phase=bossPhase(combat.enemy);if(phase>combat.bossPhase){combat.bossPhase=phase;combat.enemy.phase=phase;combat.enemyCooldown=.9;combat.log=phase===2?'THE WARDEN AWAKENS · PHASE II · CINDERFALL':'THE WARDEN UNBOUND · PHASE III · ASHEN TEMPEST';world.setBossEnraged(true);world.shake(.5);world.hitAt(combat.object.x+.5,combat.object.y+.5,'#ff8b45');world.damageText(combat.object.x+.5,combat.object.y+.5,phase===2?'PHASE II':'PHASE III','#ffbd72');updateCombatText();}}
  if(combat.telegraph>0){combat.telegraph-=dt;if(combat.telegraph<=0){if(combat.invulnerable>0){combat.log='PERFECT DODGE · COUNTER WINDOW OPEN';combat.counterWindow=1.2;combat.enemyCooldown=.75;combat.enemy.turns++;updateCombatText();}else enemyTurn();}}
  else if(combat.staggerTimer>0)combat.staggerTimer-=dt;
  else if(combat.enemyCooldown>0)combat.enemyCooldown-=dt;
  else if(Math.hypot(combat.object.x+.5-player.x,combat.object.y+.5-player.y)<2.7){combat.telegraph=.72;combat.log=combat.enemy.id==='boss'?'The godlike foe draws back for a devastating strike!':combat.enemy.name+' telegraphs an incoming attack!';world.animateObject(combat.object);updateCombatText();}
  else combat.enemyCooldown=.25;
 }
 world.update(dt,time);
}
function frame(t){const dt=Math.min((t-last)/1000,.04);last=t;update(dt,t/1000);world.render();if(t-lastHud>180){renderHud();lastHud=t;}}
window.addEventListener('keydown',e=>{keys[e.key]=true;syncKeyboardPressed();if([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();if(e.repeat)return;if(e.key===' '||e.key==='Enter'){if(state===STATES.COMBAT)combatAction('attack');else interact();}if(e.key.toLowerCase()==='i'||e.key==='Escape')toggleMenu();if(state===STATES.COMBAT){const k=e.key.toLowerCase();if(k==='j'||k==='1')combatAction('attack');if(k==='q'||k==='2')combatAction('special');if(k==='r')combatAction('heavy');if(k==='k')combatAction('dodge');if(k==='l')combatAction('guard');if(k==='p')combatAction('parry');if(k==='h')combatAction('potion');if(k==='m')combatAction('mend');}});
window.addEventListener('keyup',e=>{keys[e.key]=false;syncKeyboardPressed();});
function setDirectionPressed(dir,pressed){const button=document.querySelector('[data-dir="'+dir+'"]');if(button)button.classList.toggle('is-pressed',pressed);}
function syncKeyboardPressed(){setDirectionPressed('up',!!(keys.ArrowUp||keys.w));setDirectionPressed('down',!!(keys.ArrowDown||keys.s));setDirectionPressed('left',!!(keys.ArrowLeft||keys.a));setDirectionPressed('right',!!(keys.ArrowRight||keys.d));}
document.querySelectorAll('[data-dir]').forEach(b=>{const dir=b.dataset.dir;const stop=()=>{move={x:0,y:0};b.classList.remove('is-pressed');};b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);move={x:dir==='left'?-1:dir==='right'?1:0,y:dir==='up'?-1:dir==='down'?1:0};b.classList.add('is-pressed');});b.addEventListener('pointerup',stop);b.addEventListener('pointercancel',stop);b.addEventListener('lostpointercapture',stop);});
window.addEventListener('blur',()=>{keys={};move={x:0,y:0};document.querySelectorAll('.is-pressed').forEach(b=>b.classList.remove('is-pressed'));});
document.querySelectorAll('[data-act]').forEach(b=>{const stop=()=>b.classList.remove('is-pressed');b.addEventListener('pointerdown',e=>{e.preventDefault();b.classList.add('is-pressed');if(b.dataset.act==='interact')interact();else toggleMenu();});b.addEventListener('pointerup',stop);b.addEventListener('pointercancel',stop);b.addEventListener('lostpointercapture',stop);});
document.addEventListener('visibilitychange',()=>{if(document.hidden){world.stop();keys={};move={x:0,y:0};}else{last=performance.now();world.start(frame);}});window.addEventListener('pagehide',()=>world.stop());window.addEventListener('pageshow',()=>{last=performance.now();world.start(frame);});
refreshMap();renderHud();renderOverlay();world.start(frame);
