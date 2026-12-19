import * as THREE from 'three';
import {DEITY_REGISTRY,createDeityMoodController} from './deity-registry.js';
import {CHARACTER_MODEL_MANIFEST} from './model-manifest.js';
export function createMythicFlightArena({scene,camera,hero,watcher,watcherLight}={}){
 if(!scene||!camera||!hero)throw new TypeError('Mythic flight requires scene, camera and hero rig');
 const root=new THREE.Group(),entries=[],owned=[];let heroVisual=null;const registeredModels=new Map();
 const addMesh=(geometry,material,parent=root)=>{const mesh=new THREE.Mesh(geometry,material);parent.add(mesh);owned.push({geometry,material});return mesh;};
 DEITY_REGISTRY.forEach((deity,index)=>{const peak=new THREE.Group();peak.position.set((index-1.5)*18,12+(deity.peak.y-56)*.1,-68-index*3);peak.scale.setScalar(deity.peak.scale*.55);root.add(peak);const stone=new THREE.MeshStandardMaterial({color:0x191b22,roughness:.9,metalness:.15});const crownMat=new THREE.MeshStandardMaterial({color:0x282a32,emissive:deity.palette.primary,emissiveIntensity:.25,roughness:.65});const eyes=new THREE.MeshStandardMaterial({color:deity.palette.primary,emissive:deity.palette.primary,emissiveIntensity:.25,roughness:.3});const coneMat=new THREE.MeshBasicMaterial({color:deity.palette.rim,transparent:true,opacity:.06,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending});const pillar=addMesh(new THREE.CylinderGeometry(3.5,6,18,8),stone,peak);pillar.position.y=8;const crown=addMesh(new THREE.OctahedronGeometry(4,1),crownMat,peak);crown.position.y=20;for(const side of [-1,1]){const eye=addMesh(new THREE.SphereGeometry(.55,8,8),eyes,peak);eye.position.set(side*1.2,20,3.2);}const cone=addMesh(new THREE.ConeGeometry(8,36,12,1,true),coneMat,peak);cone.position.set(0,4,17);cone.rotation.x=Math.PI*.44;entries.push({cone,coneMat,eyeMat:eyes,light:null,baseLight:1,phase:index});});
 const treeMat=new THREE.MeshStandardMaterial({color:0x151d19,roughness:1}),trunkMat=new THREE.MeshStandardMaterial({color:0x211b18,roughness:1});const trees=new THREE.Group();root.add(trees);for(let i=0;i<32;i++){const side=i%2?-1:1,z=-12-i*2.4,x=side*(8+(i%3)*2.1);const trunk=addMesh(new THREE.CylinderGeometry(.28,.55,8,6),trunkMat,trees);trunk.position.set(x,4,z);const crown=addMesh(new THREE.ConeGeometry(3.4,8,7),treeMat,trees);crown.position.set(x,10,z);}
 const watcherEyes=watcher?watcher.children.filter(o=>o.isMesh&&o.geometry?.type==='SphereGeometry'&&Math.abs(o.position.y-1)<.01):[];
 const watcherCones=watcher?.children.find(o=>o.isGroup&&o.children.length===2)?.children||[];
 const watcherEntries=watcherEyes.map((eye,i)=>({eyeMat:eye.material,cone:watcherCones[i],coneMat:watcherCones[i]?.material}));
 if(watcherLight)watcherEntries.push({light:watcherLight,baseLight:75});
 scene.add(root);let mood=createDeityMoodController([...entries,...watcherEntries]);
 const disposeVisual=(object)=>{if(!object)return;object.traverse?.(node=>{if(node.isMesh){node.geometry?.dispose?.();const materials=Array.isArray(node.material)?node.material:[node.material];materials.filter(Boolean).forEach(material=>material.dispose?.());}});};
 const setCharacterModel=(slotKey,model)=>{
  if(!CHARACTER_MODEL_MANIFEST[slotKey]||!model?.isObject3D)return false;
  registeredModels.set(slotKey,model);
  if(slotKey==='wukong'){
   if(heroVisual&&heroVisual!==model){hero.remove(heroVisual);disposeVisual(heroVisual);}
   if(model.parent!==hero)hero.add(model);
   heroVisual=model;
  }
  return true;
 };const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,13,24),new THREE.Vector3(-5,17,7),new THREE.Vector3(5,12,-12),new THREE.Vector3(-3,7,-13),new THREE.Vector3(0,0,0)]);const point=new THREE.Vector3(),tangent=new THREE.Vector3(),lookTarget=new THREE.Vector3(),cameraOffset=new THREE.Vector3(0,3,0);let started=false,disposed=false;
 return {
  mood,
  setCharacterModel,
  getCharacterModel(slotKey){return registeredModels.get(slotKey)||null;},
  start(){started=true;root.visible=true;},
  update(progress,elapsed=0){if(!started||disposed)return;const p=THREE.MathUtils.clamp(progress,0,1);curve.getPointAt(p,point);curve.getTangentAt(p,tangent).normalize();hero.position.copy(point);lookTarget.copy(point).add(tangent);hero.lookAt(lookTarget);camera.position.copy(point).addScaledVector(tangent,-9).add(cameraOffset);lookTarget.copy(point).addScaledVector(tangent,12);camera.lookAt(lookTarget);camera.fov=THREE.MathUtils.lerp(58,68,Math.min(1,p*1.6));camera.updateProjectionMatrix();mood.update(elapsed);if(watcher)watcher.rotation.y=Math.sin(elapsed*.3)*.1;if(watcherLight)watcherLight.intensity=70+Math.sin(elapsed*2)*18;},
  setMood(name,intensity){mood.setMood(name,intensity);},
  updateMood(elapsed=0){mood.update(elapsed);},
  dispose(){if(disposed)return;disposed=true;const moodState=mood.getState();scene.remove(root);for(const item of owned){item.geometry.dispose();if(Array.isArray(item.material))item.material.forEach(m=>m.dispose());else item.material.dispose();}trees.clear();root.clear();mood=createDeityMoodController(watcherEntries);mood.setMood(moodState.mood,moodState.intensity);}
 };
}
