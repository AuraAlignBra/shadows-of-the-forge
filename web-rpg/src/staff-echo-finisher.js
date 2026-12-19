import * as THREE from 'three';
export function createStaffEchoFinisher(scene,hooks={}){
 const group=new THREE.Group(),arcs=[];
 for(let i=0;i<4;i++){const geometry=new THREE.TorusGeometry(2.2+i*.52,.075,5,48,Math.PI*1.35);const material=new THREE.MeshBasicMaterial({color:i%2?0xff7b29:0xffc857,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});const mesh=new THREE.Mesh(geometry,material);mesh.rotation.x=Math.PI/2;group.add(mesh);arcs.push({mesh,material,scale:1+i*.18});}
 const shockGeometry=new THREE.RingGeometry(.65,1,48),shockMaterial=new THREE.MeshBasicMaterial({color:0xffd18a,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}),shock=new THREE.Mesh(shockGeometry,shockMaterial);shock.rotation.x=-Math.PI/2;group.add(shock);group.visible=false;scene.add(group);
 let active=false,elapsed=0,impact=false,heroRef=null,bossRef=null,staffRef=null,origin=new THREE.Vector3(),bossOrigin=new THREE.Vector3(),baseY=0,baseScale=new THREE.Vector3(1,1,1),baseStaff=new THREE.Vector3(1,1,1);
 const duration=2.6;
 return {
  isActive:()=>active,
  trigger({heroRig,bossRig,staff,originPos=heroRig.position}={}){if(active||!heroRig||!bossRig)return false;heroRef=heroRig;bossRef=bossRig;staffRef=staff||null;origin.copy(originPos);bossOrigin.copy(bossRig.position);baseY=heroRig.position.y;baseScale.copy(heroRig.scale);if(staffRef)baseStaff.copy(staffRef.scale);elapsed=0;impact=false;active=true;group.visible=true;group.position.copy(bossOrigin);group.position.y=.08;hooks.onBanner?.('RUYI ECHO SLAM');return true;},
  update(dt){if(!active)return;elapsed+=Math.min(.05,Math.max(0,dt||0));const t=Math.min(1,elapsed/duration);
   if(t<.42){const p=t/.42;heroRef.position.set(origin.x,baseY+14*p,origin.z);heroRef.scale.copy(baseScale).multiplyScalar(1+p*.22);if(staffRef)staffRef.scale.copy(baseStaff).multiplyScalar(1+p*.8);arcs.forEach((a,i)=>{a.mesh.rotation.z+=dt*(4+i*1.2);a.mesh.scale.setScalar(a.scale*(1+p*1.35));a.material.opacity=.5*(1-p*.35);});}
   else if(t<.72){const p=(t-.42)/.3;const ease=p*p;heroRef.position.set(THREE.MathUtils.lerp(origin.x,bossOrigin.x,ease),THREE.MathUtils.lerp(baseY+14,baseY,ease),THREE.MathUtils.lerp(origin.z,bossOrigin.z+1.4,ease));if(staffRef)staffRef.scale.copy(baseStaff).multiplyScalar(1.8);if(p>.82&&!impact){impact=true;hooks.onImpact?.();shock.scale.setScalar(1);shockMaterial.opacity=.95;hooks.onShake?.(1.05);}}
   else {const p=(t-.72)/.28;heroRef.position.set(bossOrigin.x,baseY,bossOrigin.z+1.4);heroRef.scale.copy(baseScale).multiplyScalar(THREE.MathUtils.lerp(1.22,1,p));if(staffRef)staffRef.scale.copy(baseStaff).multiplyScalar(THREE.MathUtils.lerp(1.8,1,p));shock.scale.setScalar(1+p*25);shockMaterial.opacity=Math.max(0,1-p);arcs.forEach(a=>{a.mesh.scale.multiplyScalar(1+Math.max(0,dt)*3);a.material.opacity=Math.max(0,.5*(1-p));});}
   if(t>=1){active=false;group.visible=false;heroRef.position.y=baseY;heroRef.scale.copy(baseScale);if(staffRef)staffRef.scale.copy(baseStaff);arcs.forEach(a=>{a.material.opacity=0;a.mesh.scale.setScalar(a.scale);});shockMaterial.opacity=0;hooks.onComplete?.();}
  },
  dispose(){scene.remove(group);arcs.forEach(a=>{a.mesh.geometry.dispose();a.material.dispose();});shockGeometry.dispose();shockMaterial.dispose();}
 };
}
