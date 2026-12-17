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
  elder:[{name:'Elder Maelin',text:'The First Flame has gone quiet. Beneath the old watch-fort, something is feeding on its heart.'},{name:'Elder Maelin',text:'Bring me the Warden’s seal. The road west is buried, but the old key still sleeps in the wilds.'}],
  healer:[{name:'Sister Vale',text:'Rest is not weakness, Forge-bearer. I can mend your wounds for 8 gold.'}],
  merchant:[{name:'Tovin the Smith',text:'Steel remembers every hand that shapes it. Take a look at my wares.'}],
  scout:[{name:'Rook',text:'The stream path is crawling with ash-things. An Ashen Husk blocks the old crossing, and a Cinder Wisp keeps draining the life from anyone who gets close.'},{name:'Rook',text:'Clear both creatures from Cinderwood and I will pay you from the scout reserve. The path should belong to the living, not the flame-starved.'}],
  scoutProgress:[{name:'Rook',text:'The Ashen Husk and Cinder Wisp still haunt the stream path. Put both down, and I will make the reward worth your trouble.'}],
  scoutDone:[{name:'Rook',text:'The stream is quiet again. Hearthglen owes you more than coin, but take this tonic and gold for the road.'}]
};