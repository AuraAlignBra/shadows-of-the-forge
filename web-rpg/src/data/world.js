export const TILE=32;
export const MAPS={
 town:{name:'Hearthglen',w:24,h:17,spawn:{x:11,y:12},tiles:[
'########################','#ggggg###gggggggg###ggg#','#ggggg###gggggggg###ggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','#gggggggggggggggggggggg#','########################']},
 wilds:{name:'Cinderwood Wilds',w:24,h:17,spawn:{x:2,y:14},tiles:[
'########################','#....gggggggggggggggggg#','#....ggggwwwwwwwwgggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','#....gggggggggggggggggg#','########################']},
 dungeon:{name:'The Hollow Watch',w:24,h:17,spawn:{x:2,y:14},tiles:[
'########################','#......................#','#......................#','#......................#','#......................#','#......................#','#......................#','#......................#','#......................#','#......................#','#......................#','#......................#','#......................#','#......................#','#......................#','#......................#','########################']}
};
export const OBJECTS={
 town:[{x:11,y:5,type:'elder',solid:true},{x:5,y:7,type:'healer',solid:true},{x:18,y:7,type:'merchant',solid:true},{x:14,y:11,type:'scout',solid:true},{x:11,y:15,type:'exit',label:'To Cinderwood'}],
 wilds:[{x:8,y:5,type:'chest',solid:true},{x:13,y:9,type:'enemy',enemy:'husk',solid:false},{x:18,y:5,type:'enemy',enemy:'wisp',solid:false},{x:21,y:13,type:'door',solid:true},{x:2,y:15,type:'exit',label:'To Hearthglen'},{x:21,y:14,type:'gate',label:'The Hollow Watch'}],
 dungeon:[{x:8,y:6,type:'enemy',enemy:'knight',solid:false},{x:15,y:9,type:'enemy',enemy:'knight',solid:false},{x:19,y:4,type:'boss',enemy:'boss',solid:false},{x:2,y:15,type:'exit',label:'Back to Wilds'}]
};