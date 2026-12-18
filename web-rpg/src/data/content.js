export const ITEMS = {
  potion:{name:'Ember Tonic',type:'consumable',desc:'Restore 35 HP.',price:18,effect:35},
  ether:{name:'Blueglass Draught',type:'consumable',desc:'Restore 20 MP.',price:22,effect:20},
  ironblade:{name:'Cinder-Iron Blade',type:'weapon',desc:'+4 attack.',price:55,atk:4},
  ward:{name:'Wayfarer Mantle',type:'armor',desc:'+3 defence.',price:48,def:3},
  starforged:{name:'Starforged Edge',type:'weapon',desc:'+6 attack. A relic blade from the old watch.',price:0,atk:6},
  wardenplate:{name:'Wardenplate',type:'armor',desc:'+5 defence. Forged for the Hollow Watch.',price:0,def:5},
  key:{name:'Ashen Key',type:'key',desc:'A warm key bearing the old Forge mark.',price:0}
};
export const SKILLS = {
  ember:{name:'Emberbrand',cost:6,power:1.8,desc:'A focused flame strike.'},
  mend:{name:'Kindle',cost:5,heal:32,desc:'Restore 32 HP.'}
};
export const ENEMIES = {
  husk:{name:'Ashen Husk',hp:25,atk:7,def:1,xp:16,gold:9,art:'#8b7770',drop:{item:'potion',chance:.22,count:1}},
  wisp:{name:'Cinder Wisp',hp:19,atk:9,def:0,xp:18,gold:12,art:'#e18b4b',drop:{item:'ether',chance:.28,count:1}},
  knight:{name:'Hollow Knight',hp:42,atk:11,def:4,xp:30,gold:20,art:'#65727b',drop:{item:'potion',chance:.24,count:1}},
  boss:{name:'The Cinder Warden',hp:145,atk:14,def:5,xp:140,gold:120,art:'#c65d38',drop:{item:'ether',chance:1,count:2}}
};
export const DIALOGUE = {
  elder:[
    {name:'Elder Wrexlin',text:'Listen to Hearthglen. The forge-hammers have stopped, the wells taste of ash, and the First Flame no longer answers the bell.'},
    {name:'Elder Wrexlin',text:'Long before our grandparents were born, the Forge-bearers bound the Hollow beneath the western watch. The Cinder Warden was sworn to guard that prison.'},
    {name:'Elder Wrexlin',text:'Now the Warden has turned. It is drawing the First Flame into the dark below its fortress. If the heart goes cold, the Hollow will spill into every home.'},
    {name:'Elder Wrexlin',text:'You carry the last ember-mark. I cannot tell you why it chose you, only that the Ashen Key was hidden in Cinderwood for the day it did. Find it, open the watch-gate, and bring back the Warden’s seal.'}
  ],
  healer:[
    {name:'Sister Vale',text:'I keep the old sanctuary because people need somewhere to return to. The ash takes more than flesh; it makes the living forget what they are fighting for.'},
    {name:'Sister Vale',text:'Rest is not weakness, Forge-bearer. For 8 gold, I can restore your health and focus. Come back whenever the road has taken too much.'}
  ],
  merchant:[
    {name:'Tovin the Smith',text:'My master forged the first gate-chain. He said good steel is a promise: it holds when everything else gives way.'},
    {name:'Tovin the Smith',text:'The old watch used cinder-iron and riverglass. I have a little of both. Spend carefully; the road west will test every piece of kit you carry.'}
  ],
  scout:[
    {name:'Rook',text:'I used to patrol the western stream with my sister. One night the water turned black and the Cinder Wisp came up singing in her voice.'},
    {name:'Rook',text:'An Ashen Husk blocks the crossing, and that Wisp is still out there. Clear both creatures from Cinderwood and I will pay from the scout reserve.'},
    {name:'Rook',text:'Do this for the road, if not for me. The path should belong to the living, not the flame-starved.'}
  ],
  scoutProgress:[{name:'Rook',text:'The stream still carries that awful song. The Ashen Husk and Cinder Wisp remain. Please, let the next traveller pass without hearing it.'}],
  scoutDone:[{name:'Rook',text:'The stream is quiet. I thought I would never hear it sound like water again. Take the tonic and gold. You have given this road back to us.'}]
};
export const TUTORIAL_STEPS = [
  {title:'Move through Hearthglen',body:'Your hero moves freely through the world. On a phone, hold a direction on the lower-left D-pad. On a keyboard, use WASD or the arrow keys.',practice:'TRY IT: Walk around the square. Release the control to stop.'},
  {title:'Know who is who',body:'Elder Wrexlin gives the main quest (walk up and press TALK), Sister Vale heals you, Tovin sells gear, and Rook offers an optional side quest. Red hostile creatures are enemies; the action button says FIGHT when you are close.',practice:'TRY IT: Speak to Elder Wrexlin first. You can ignore Rook and the wild creatures until you choose the optional task.'},
  {title:'Listen, then choose',body:'Tap the action button to speak. Dialogue appears a line at a time; tap CONTINUE to finish a line. Some conversations offer a choice that changes your active objective.',practice:'TRY IT: Hear Wrexlin out and accept the Ashen Key quest when you are ready.'},
  {title:'Read your field journal',body:'Open BAG to see your equipment and items. Choose JOURNAL to review the main objective, optional tasks and the next destination. OPTIONS contains sound, reduced motion and this replayable guide.',practice:'TRY IT: Open BAG, then JOURNAL. Return to the world when you are ready.'},
  {title:'Fight with intention',body:'Combat is real-time. Move to reposition, chain light strikes, use a heavy finisher, spend MP on Emberbrand, use Kindle to restore health, dodge telegraphed attacks, GUARD against pressure or time a parry. Build Focus through pressure and precision, then unleash Forge Ascension at 100 Focus.',practice:'WATCH THE ENEMY: Read the wind-up. Use EMBERBRAND when an opening appears, Kindle to recover, dodge through the strike or time a parry. Light and heavy hits build posture; posture breaks create punish windows. Build 100 Focus for Forge Ascension.'},
  {title:'Reach the Cinder Warden',body:'The main story route is clear: accept Wrexlin’s quest, travel to Cinderwood, collect the Ashen Key from the northern chest, open the eastern Forge Gate, enter the Hollow Watch, defeat both Hollow Knights and then challenge the Cinder Warden in the far northern chamber.',practice:'BOSS ROUTE: The two Hollow Knights guard the Warden. Defeat both to break the seal. Battles reward XP and gold. The minimap marks your current main objective. Rook’s Husk and Wisp task is optional.'}
];

export const LORE = {
  hearthstone:[{name:'The Old Forge',text:'The carving is older than Hearthglen. Three hands hold one flame: the keeper, the guardian and the bearer. When one hand closes into a fist, the light begins to die.'}],
  streamstone:[{name:'A Voice in Stone',text:'The river remembers every name it carried. The Cinder Wisp does not steal voices; it traps the last words people spoke before the ash took them. Rook was right to fear its song.'}]
};
