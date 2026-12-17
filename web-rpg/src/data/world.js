export const TILE=1;
function makeGrid(kind){
 const w=24,h=17,g=Array.from({length:h},()=>Array(w).fill(kind==='dungeon'?'.':'g'));
 for(let x=0;x<w;x++){g[0][x]='#';g[h-1][x]='#';}
 for(let y=0;y<h;y++){g[y][0]='#';g[y][w-1]='#';}
 const rect=(x1,y1,x2,y2,t)=>{for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++)g[y][x]=t;};
 if(kind==='town'){
  rect(2,2,7,4,'#');rect(16,2,21,4,'#');
  rect(1,6,22,6,'.');rect(11,6,11,15,'.');rect(1,14,22,14,'.');
  rect(2,9,4,11,'w');rect(3,8,3,8,'w');rect(5,10,6,10,'t');
  rect(8,8,8,9,'t');rect(19,9,20,10,'t');
  rect(9,2,9,3,'t');rect(14,2,14,3,'t');
 }else if(kind==='wilds'){
  rect(1,14,22,14,'.');rect(2,9,21,9,'.');
  rect(10,2,10,8,'w');rect(10,10,10,13,'w');
  rect(3,3,5,5,'t');rect(3,6,4,7,'t');rect(5,12,7,13,'t');
  rect(16,10,18,12,'t');rect(19,3,20,4,'t');rect(6,3,6,4,'t');
  rect(8,11,8,12,'t');rect(14,5,14,6,'t');
 }else{
  rect(1,14,22,14,'.');
  rect(5,4,5,6,'#');rect(6,4,6,4,'#');
  rect(11,7,11,9,'#');rect(12,7,12,7,'#');
  rect(17,11,18,11,'#');rect(17,12,17,12,'#');
  rect(3,2,4,2,'#');rect(20,8,20,9,'#');
 }
 return {w,h,tiles:g.map(row=>row.join(''))};
}
export const MAPS={
 town:{name:'Hearthglen',...makeGrid('town'),spawn:{x:11.5,y:12.5}},
 wilds:{name:'Cinderwood Wilds',...makeGrid('wilds'),spawn:{x:2.5,y:14}},
 dungeon:{name:'The Hollow Watch',...makeGrid('dungeon'),spawn:{x:2.5,y:14}}
};
export const OBJECTS={
 town:[
  {x:11,y:5,type:'elder',solid:true},{x:5,y:7,type:'healer',solid:true},
  {x:18,y:7,type:'merchant',solid:true},{x:14,y:11,type:'scout',solid:true},{x:8,y:13,type:'memory',id:'hearthstone',solid:true},
  {x:11,y:15,type:'exit',label:'To Cinderwood'}
 ],
 wilds:[
  {x:8,y:5,type:'chest',solid:true},{x:5,y:10,type:'memory',id:'streamstone',solid:true},{x:13,y:9,type:'enemy',enemy:'husk',solid:false},
  {x:18,y:5,type:'enemy',enemy:'wisp',solid:false},{x:21,y:13,type:'door',solid:true},
  {x:2,y:15,type:'exit',label:'To Hearthglen'},{x:21,y:14,type:'gate',label:'The Hollow Watch'}
 ],
 dungeon:[
  {x:8,y:6,type:'enemy',enemy:'knight',solid:false},{x:15,y:9,type:'enemy',enemy:'knight',solid:false},
  {x:19,y:4,type:'boss',enemy:'boss',solid:false},{x:5,y:11,type:'chest',reward:'starforged',solid:true},{x:13,y:3,type:'chest',reward:'wardenplate',solid:true},{x:2,y:15,type:'exit',label:'Back to Wilds'}
 ]
};
