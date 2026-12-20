import * as THREE from 'three';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const MOUNTAIN_ENCOUNTERS=Object.freeze([{id:'pine_ambush',title:'ACT II · PINE AMBUSH',objective:'Break the Pine Ambush',x:0,z:-25,radius:12,count:3},{id:'spirit_ravine',title:'ACT III · SPIRIT RAVINE',objective:'Silence the Ravine Spirits',x:0,z:-61,radius:12,count:3},{id:'skyward_gate',title:'ACT IV · SKYWARD GATE',objective:'Defeat the Gate Wardens',x:0,z:-94,radius:13,count:4}]);
export function findMountainEncounter(position,index=0){const e=MOUNTAIN_ENCOUNTERS[index];if(!e||!position||position.z>e.z+e.radius)return null;return e;}
function seeded(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}

function canvasMap(kind,base,seed=1,size=256){
  const rand=seeded(seed),canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{alpha:false}),image=ctx.createImageData(size,size);
  const palette={
    limestone:[111,112,105],bark:[87,58,39],pine:[40,77,58],jade:[56,91,79],bronze:[150,104,53]
  }[kind]||[100,100,100];
  const baseRgb=palette;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4,n=(rand()-.5)*34;
    const grain=kind==='bark'?Math.sin(x*.19+Math.sin(y*.035)*4)*18:kind==='pine'?Math.sin((x+y)*.09)*9:Math.sin(x*.06)*5+Math.cos(y*.08)*5;
    const fleck=rand()>.985?35:0;
    image.data[i]=clamp(baseRgb[0]+n+grain+fleck,0,255);
    image.data[i+1]=clamp(baseRgb[1]+n+grain+fleck,0,255);
    image.data[i+2]=clamp(baseRgb[2]+n+grain+fleck,0,255);
    image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);
  if(kind==='limestone'){
    for(let i=0;i<95;i++){ctx.strokeStyle='rgba(35,39,40,'+(rand()*.22)+')';ctx.lineWidth=1+rand()*3;const x=rand()*size,y=rand()*size;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(rand()-.5)*40,y+8+rand()*34);ctx.stroke();}
  }else if(kind==='bark'){
    for(let i=0;i<70;i++){const x=rand()*size;ctx.strokeStyle='rgba(24,15,10,'+(0.12+rand()*.2)+')';ctx.lineWidth=1+rand()*4;ctx.beginPath();ctx.moveTo(x,0);ctx.bezierCurveTo(x-8,80,x+9,170,x+(rand()-.5)*14,size);ctx.stroke();}
  }else if(kind==='pine'){
    for(let i=0;i<180;i++){const x=rand()*size,y=rand()*size;ctx.strokeStyle='rgba(11,35,26,'+(rand()*.3)+')';ctx.lineWidth=1+rand()*2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+5+rand()*12,y-2-rand()*8);ctx.stroke();}
  }else if(kind==='jade'||kind==='bronze'){
    for(let i=0;i<85;i++){ctx.strokeStyle=kind==='jade'?'rgba(210,220,184,.13)':'rgba(255,218,145,.16)';ctx.lineWidth=1+rand()*2;ctx.beginPath();ctx.arc(rand()*size,rand()*size,2+rand()*18,0,Math.PI*2);ctx.stroke();}
  }
  const bump=document.createElement('canvas');bump.width=bump.height=size;const bx=bump.getContext('2d');bx.drawImage(canvas,0,0);const bi=bx.getImageData(0,0,size,size);for(let i=0;i<bi.data.length;i+=4){const l=(bi.data[i]*.3+bi.data[i+1]*.59+bi.data[i+2]*.11);bi.data[i]=bi.data[i+1]=bi.data[i+2]=l;bi.data[i+3]=255;}bx.putImageData(bi,0,0);
  const rough=document.createElement('canvas');rough.width=rough.height=size;const rx=rough.getContext('2d');rx.fillStyle=kind==='bronze'?'#777':'#d0d0d0';rx.fillRect(0,0,size,size);for(let i=0;i<140;i++){rx.fillStyle='rgba(0,0,0,'+(rand()*.24)+')';rx.fillRect(rand()*size,rand()*size,2+rand()*12,2+rand()*12);}
  const colorTex=new THREE.CanvasTexture(canvas),bumpTex=new THREE.CanvasTexture(bump),roughTex=new THREE.CanvasTexture(rough);
  colorTex.colorSpace=THREE.SRGBColorSpace;
  for(const tex of [colorTex,bumpTex,roughTex]){tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(3,3);tex.anisotropy=4;}
  const material=new THREE.MeshStandardMaterial({map:colorTex,bumpMap:bumpTex,bumpScale:kind==='limestone'?.16:kind==='bark'?.12:.075,roughnessMap:roughTex,roughness:kind==='bronze'?.38:.9,metalness:kind==='bronze'?.78:kind==='jade'?.16:.02});
  return {material,textures:[colorTex,bumpTex,roughTex]};
}

export function createMountainJourney({scene}={}){
  if(!scene)throw new TypeError('Mountain journey requires a Three.js scene');
  const root=new THREE.Group();root.name='mountain-journey-world';scene.add(root);
  const ownedGeometry=[],ownedMaterial=[],ownedTextures=[];
  const add=(geometry,material,parent=root)=>{const m=new THREE.Mesh(geometry,material);m.castShadow=true;m.receiveShadow=true;parent.add(m);ownedGeometry.push(geometry);if(!ownedMaterial.includes(material))ownedMaterial.push(material);return m;};
  const mats={};
  for(const [kind,seed] of [['limestone',13],['bark',29],['pine',47],['jade',61],['bronze',83]]){const p=canvasMap(kind,'',seed);mats[kind]=p.material;ownedTextures.push(...p.textures);ownedMaterial.push(p.material);}
  const terrainMat=mats.limestone.clone();terrainMat.color.set('#53635d');terrainMat.bumpScale=.12;ownedMaterial.push(terrainMat);
  const terrainGeo=new THREE.BufferGeometry(),positions=[],uv=[],indices=[];const nx=84,nz=132,width=154,depth=226;
  for(let iz=0;iz<=nz;iz++)for(let ix=0;ix<=nx;ix++){
    const x=(ix/nx-.5)*width,z=34-iz/nz*depth;
    const edge=Math.pow(Math.abs(x)/(width*.5),2.2),ridge=Math.sin(z*.075+x*.035)*.55+Math.cos(z*.12-x*.08)*.24;
    const y=-.12+ridge*.32+edge*1.15+Math.sin(x*.23+z*.19)*.07;
    positions.push(x,y,z);uv.push(ix/nx*8,iz/nz*12);
    if(ix<nx&&iz<nz){const a=iz*(nx+1)+ix,b=a+1,c=a+nx+1,d=c+1;indices.push(a,b,c,b,d,c);}
  }
  terrainGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));terrainGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));terrainGeo.setIndex(indices);terrainGeo.computeVertexNormals();const terrainMesh=add(terrainGeo,terrainMat);terrainMesh.name='procedural-karst-valley-floor';terrainMesh.castShadow=false;
  const mountainGroup=new THREE.Group();mountainGroup.name='karst-limestone-spires';root.add(mountainGroup);
  const rand=seeded(20261220);
  for(let i=0;i<38;i++){
    const side=i%2?1:-1,z=18-rand()*205,x=side*(29+rand()*38),height=18+rand()*40,radius=5+rand()*10;
    const geo=new THREE.ConeGeometry(radius,height,12,9);const a=geo.attributes.position;
    for(let j=0;j<a.count;j++){const vx=a.getX(j),vy=a.getY(j),vz=a.getZ(j),t=clamp(1-Math.abs(vy)/(height*.52),0,1),fold=Math.sin(vx*.42+i)*Math.cos(vz*.35+i*.7)*radius*.11*t;a.setXYZ(j,vx+fold,vy+Math.sin((vx+vz)*.5+i)*.18*t,vz-fold*.6);}
    geo.computeVertexNormals();const peak=add(geo,i%4===0?mats.jade:mats.limestone,mountainGroup);peak.position.set(x,height*.45-1,z);peak.rotation.y=rand()*Math.PI*2;peak.rotation.z=(rand()-.5)*.12;
    if(i%3===0){const ledge=add(new THREE.BoxGeometry(radius*1.3,1.1,radius*.7),mats.limestone,mountainGroup);ledge.position.set(x-side*radius*.25,height*.18-1,z+radius*.35);ledge.rotation.y=peak.rotation.y;}
  }
  const forest=new THREE.Group();forest.name='tiered-cloud-pine-forest';root.add(forest);
  const trunkGeo=new THREE.CylinderGeometry(.18,.36,5.6,7),canopyGeo=new THREE.ConeGeometry(2.15,2.5,9,2);
  for(const geo of [trunkGeo,canopyGeo])ownedGeometry.push(geo);
  const trunks=new THREE.InstancedMesh(trunkGeo,mats.bark,112),canopyA=new THREE.InstancedMesh(canopyGeo,mats.pine,336),canopyB=new THREE.InstancedMesh(canopyGeo,mats.pine,336);
  const dummy=new THREE.Object3D();let ti=0,ci=0;
  for(let i=0;i<112;i++){
    const side=i%2?1:-1,z=24-rand()*194,x=side*(12+rand()*17),h=4.8+rand()*4.4,lean=(rand()-.5)*1.1;
    dummy.position.set(x+lean*.35,h*.5,z);dummy.scale.set(1,h/5.6,1);dummy.rotation.set(0,rand()*Math.PI*2,lean*.08);dummy.updateMatrix();trunks.setMatrixAt(ti++,dummy.matrix);
    for(let tier=0;tier<3;tier++){dummy.position.set(x+lean*(.3+tier*.2),h*(.62+tier*.13),z);dummy.scale.set(1.1-tier*.15,.82,1.05-tier*.14);dummy.rotation.set(0,rand()*6.28,lean*.04);dummy.updateMatrix();canopyA.setMatrixAt(ci,dummy.matrix);dummy.position.y-=.38;dummy.scale.multiplyScalar(.78);dummy.updateMatrix();canopyB.setMatrixAt(ci,dummy.matrix);ci++;}
  }
  trunks.instanceMatrix.needsUpdate=true;canopyA.instanceMatrix.needsUpdate=true;canopyB.instanceMatrix.needsUpdate=true;trunks.castShadow=true;trunks.receiveShadow=true;canopyA.castShadow=false;canopyA.receiveShadow=false;canopyB.castShadow=false;canopyB.receiveShadow=false;forest.add(trunks,canopyA,canopyB);
  const trail=new THREE.CatmullRomCurve3([new THREE.Vector3(0,-.15,9),new THREE.Vector3(-3,-.1,-18),new THREE.Vector3(4,-.1,-42),new THREE.Vector3(-2,-.1,-68),new THREE.Vector3(3,-.1,-92),new THREE.Vector3(0,-.1,-119)]);
  const path=add(new THREE.TubeGeometry(trail,160,.16,7,false),new THREE.MeshBasicMaterial({color:'#c69b61',transparent:true,opacity:.42}),root);path.name='ancient-mountain-way';path.castShadow=false;path.receiveShadow=false;
  const pathStoneGeo=new THREE.BoxGeometry(1.35,.18,1.7),pathStones=new THREE.InstancedMesh(pathStoneGeo,mats.jade,190);ownedGeometry.push(pathStoneGeo);let si=0;
  for(let i=0;i<190;i++){const p=trail.getPoint(i/189);dummy.position.set(p.x+(rand()-.5)*1.8,-.08,p.z);dummy.scale.set(.7+rand()*.9,.6,.7+rand()*.8);dummy.rotation.set(0,(rand()-.5)*.28,0);dummy.updateMatrix();pathStones.setMatrixAt(si++,dummy.matrix);}
  pathStones.instanceMatrix.needsUpdate=true;pathStones.receiveShadow=true;pathStones.castShadow=false;root.add(pathStones);
  const clouds=new THREE.Group();clouds.name='billowing-valley-clouds';root.add(clouds);
  const cloudGeo=new THREE.SphereGeometry(1,14,10);ownedGeometry.push(cloudGeo);
  const cloudMat=new THREE.MeshStandardMaterial({color:'#dce8e9',roughness:1,transparent:true,opacity:.66,depthWrite:false});ownedMaterial.push(cloudMat);
  cloudMat.onBeforeCompile=shader=>{shader.uniforms.uCloudTime={value:0};cloudMat.userData.shader=shader;shader.vertexShader='uniform float uCloudTime;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed += normal * (sin(position.x*2.4+uCloudTime*1.2)+cos(position.y*3.1-uCloudTime))*.035;');};
  const cloudInst=new THREE.InstancedMesh(cloudGeo,cloudMat,74);
  for(let i=0;i<74;i++){dummy.position.set((rand()-.5)*112,7+rand()*13,-rand()*190+12);dummy.scale.set(2.5+rand()*5,.8+rand()*1.8,2.3+rand()*4);dummy.rotation.set(0,rand()*6.28,0);dummy.updateMatrix();cloudInst.setMatrixAt(i,dummy.matrix);}
  cloudInst.instanceMatrix.needsUpdate=true;cloudInst.castShadow=false;clouds.add(cloudInst);
  const mistMat=new THREE.MeshBasicMaterial({color:'#b5cbd0',transparent:true,opacity:.105,depthWrite:false,side:THREE.DoubleSide});ownedMaterial.push(mistMat);
  const mists=[];for(let i=0;i<13;i++){const m=add(new THREE.PlaneGeometry(62,9+(i%3)*3),mistMat,root);m.position.set((i%2?1:-1)*(13+(i%4)*3),2+(i%5)*1.4,12-i*14);m.rotation.y=(i%2?.18:-.18);m.rotation.x=-.04;m.castShadow=false;m.receiveShadow=false;mists.push(m);}
  const summit=new THREE.Group();summit.name='mountain-cloud-arena';summit.position.set(0,-.35,-122);root.add(summit);
  const disc=add(new THREE.CylinderGeometry(17,13,3.8,48,3),mats.limestone,summit);disc.position.y=-1.9;
  const top=add(new THREE.CylinderGeometry(16.5,16.5,.42,64),mats.jade,summit);top.position.y=.15;
  const ring=add(new THREE.TorusGeometry(15.8,.18,12,96),mats.bronze,summit);ring.rotation.x=Math.PI/2;ring.position.y=.4;
  for(let i=0;i<12;i++){const a=i*Math.PI/6,pillar=add(new THREE.CylinderGeometry(.3,.46,4.8,9),mats.jade,summit);pillar.position.set(Math.cos(a)*13,2.5,Math.sin(a)*13);const cap=add(new THREE.BoxGeometry(1.1,.24,1.1),mats.bronze,summit);cap.position.set(pillar.position.x,5,pillar.position.z);}
  const shrine=add(new THREE.CylinderGeometry(2.8,3.3,.7,20),mats.bronze,summit);shrine.position.set(0,.65,-3);
  const orbGroup=new THREE.Group();orbGroup.name='essenceOrbs';scene.add(orbGroup);
  const orbGeo=new THREE.IcosahedronGeometry(.42,2),orbMat=new THREE.MeshStandardMaterial({color:'#e6bd72',emissive:'#c86c27',emissiveIntensity:2.4,metalness:.25,roughness:.22});ownedGeometry.push(orbGeo);ownedMaterial.push(orbMat);
  const orbRingGeo=new THREE.TorusGeometry(.62,.035,8,24);ownedGeometry.push(orbRingGeo);
  const orbRingMat=new THREE.MeshBasicMaterial({color:'#f4d79a',transparent:true,opacity:.8});ownedMaterial.push(orbRingMat);
  const orbs=[];const encounters=MOUNTAIN_ENCOUNTERS;let nextEncounter=0,disposed=false;
  function dropEssence(position,value=1){for(let i=0;i<value;i++){const group=new THREE.Group();group.name='essence-pickup';const orb=new THREE.Mesh(orbGeo,orbMat);group.add(orb);const halo=new THREE.Mesh(orbRingGeo,orbRingMat);halo.rotation.x=Math.PI/2;group.add(halo);group.position.copy(position);group.position.x+=(i-(value-1)/2)*.7;group.position.y=.95;orbGroup.add(group);orbs.push({group,phase:rand()*6.28,value:1,alive:true});}}
  return{
    root,encounters,orbGroup,materials:mats,
    checkEncounter(position){if(nextEncounter>=encounters.length)return null;const e=findMountainEncounter(position,nextEncounter);return e?{...e,index:nextEncounter}:null;},
    completeEncounter(){if(nextEncounter<encounters.length)nextEncounter++;return nextEncounter>=encounters.length;},
    getEncounterIndex(){return nextEncounter;},hasMoreEncounters(){return nextEncounter<encounters.length;},
    dropEssence,
    update(dt,position,elapsed=0){const shader=cloudMat.userData.shader;if(shader)shader.uniforms.uCloudTime.value=elapsed;for(let i=0;i<mists.length;i++){mists[i].position.x+=Math.sin(elapsed*.11+i)*.0015;mists[i].material.opacity=.075+(Math.sin(elapsed*.25+i*.8)+1)*.025;}let collected=0;for(const o of orbs){if(!o.alive)continue;o.phase+=dt*2.1;o.group.rotation.y+=dt*.8;o.group.position.y=.95+Math.sin(o.phase)*.16;if(position&&o.group.position.distanceTo(position)<2.35){o.alive=false;orbGroup.remove(o.group);collected+=o.value;}}return collected;},
    isJourneyComplete(){return nextEncounter>=encounters.length;},
    dispose(){if(disposed)return;disposed=true;scene.remove(root,orbGroup);for(const g of ownedGeometry)g.dispose();for(const m of ownedMaterial)m.dispose();for(const t of ownedTextures)t.dispose();orbGroup.clear();root.clear();}
  };
}
