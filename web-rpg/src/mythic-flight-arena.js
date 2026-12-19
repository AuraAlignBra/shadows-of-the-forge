import * as THREE from 'three';
import {DEITY_REGISTRY,createDeityMoodController} from './deity-registry.js';
export function createMythicFlightArena({scene,camera,hero,watcher,watcherLight}={}){
 if(!scene||!camera||!hero)throw new TypeError('Mythic flight requires scene, camera and hero rig');
 const root=new THREE.Group(),entries=[],owned=[];
 const addMesh=(geometry,material,parent=root)=>{const mesh=new THREE.Mesh(geometry,material);parent.add(mesh);owned.push({geometry,material});return mesh;};
 DEITY_REGISTRY.slice(0,3).forEach((deity,index)=>{const peak=new THREE.Group();peak.position.set((index-1)*24,14,-66-index*3);peak.scale.setScalar(index===0?1.05:.8);root.add(peak);const stone=new THREE.MeshStandardMaterial({color:0x191b22,roughness:.9,metalness:.15});const crownMat=new THREE.MeshStandardMaterial({color:0x282a32,emissive:deity.palette.primary,emissiveIntensity:.25,roughness:.65});const eyes=new THREE.MeshBasicMaterial({color:deity.palette.primary});const coneMat=new THREE.MeshBasicMaterial({color:deity.palette.rim,transparent:true,opacity:.06,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending});const pillar=addMesh(new THREE.CylinderGeometry(3.5,6,18,8),stone,peak);pillar.position.y=8;const crown=addMesh(new THREE.OctahedronGeometry(4,1),crownMat,peak);crown.position.y=20;for(const side of [-1,1]){const eye=addMesh(new THREE.SphereGeometry(.55,8,8),eyes,peak);eye.position.set(side*1.2,20,3.2);}const cone=addMesh(new THREE.ConeGeometry(8,36,12,1,true),coneMat,peak);cone.position.set(0,4,17);cone.rotation.x=Math.PI*.44;entries.push({cone,coneMat,eyeMat:{emissiveIntensity:.25},light:null,baseLight:1,phase:index});});
 const treeMat=new THREE.MeshStandardMaterial({color:0x151d19,roughness:1}),trunkMat=new THREE.MeshStandardMaterial({color:0x211b18,roughness:1});const trees=new THREE.Group();root.add(trees);for(let i=0;i<32;i++){const side=i%2?-1:1,z=-12-i*2.4,x=side*(8+(i%3)*2.1);const trunk=addMesh(new THREE.CylinderGeometry(.28,.55,8,6),trunkMat,trees);trunk.position.set(x,4,z);const crown=addMesh(new THREE.ConeGeometry(3.4,8,7),treeMat,trees);crown.position.set(x,10,z);}
 scene.add(root);const mood=createDeityMoodController(entries);const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,13,24),new THREE.Vector3(-5,17,7),new THREE.Vector3(5,12,-12),new THREE.Vector3(-3,7,-30),new THREE.Vector3(0,2,-42)]);let started=false,disposed=false;
 return {
  mood,
  start(){started=true;root.visible=true;},
  update(progress,elapsed=0){if(!started||disposed)return;const p=THREE.MathUtils.clamp(progress,0,1),point=curve.getPointAt(p),tangent=curve.getTangentAt(p).normalize();hero.position.copy(point);hero.lookAt(point.clone().add(tangent));camera.position.copy(point).addScaledVector(tangent,-9).add(new THREE.Vector3(0,3,0));camera.lookAt(point.clone().addScaledVector(tangent,12));camera.fov=THREE.MathUtils.lerp(58,68,Math.min(1,p*1.6));camera.updateProjectionMatrix();mood.update(elapsed);if(watcher)watcher.rotation.y=Math.sin(elapsed*.3)*.1;if(watcherLight)watcherLight.intensity=70+Math.sin(elapsed*2)*18;},
  setMood(name,intensity){mood.setMood(name,intensity);},
  dispose(){if(disposed)return;disposed=true;scene.remove(root);for(const item of owned){item.geometry.dispose();if(Array.isArray(item.material))item.material.forEach(m=>m.dispose());else item.material.dispose();}trees.clear();root.clear();}
 };
}
