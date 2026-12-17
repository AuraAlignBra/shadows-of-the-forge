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
    {name:'Elder Maelin',text:'Listen to Hearthglen. The forge-hammers have stopped, the wells taste of ash, and the First Flame no longer answers the bell.'},
    {name:'Elder Maelin',text:'Long before our grandparents were born, the Forge-bearers bound the Hollow beneath the western watch. The Cinder Warden was sworn to guard that prison.'},
    {name:'Elder Maelin',text:'Now the Warden has turned. It is drawing the First Flame into the dark below its fortress. If the heart goes cold, the Hollow will spill into every home.'},
    {name:'Elder Maelin',text:'You carry the last ember-mark. I cannot tell you why it chose you, only that the Ashen Key was hidden in Cinderwood for the day it did. Find it, open the watch-gate, and bring back the Warden’s seal.'}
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