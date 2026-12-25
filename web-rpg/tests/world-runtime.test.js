import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldRuntime } from '../src/systems/world-runtime.js';

function fakeThree() {
  class Vector3 {
    constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
    set(x,y,z){this.x=x;this.y=y;this.z=z;return this;}
  }
  class Group {
    constructor(){this.children=[];this.position=new Vector3();this.scale={set(x,y,z){this.x=x;this.y=y;this.z=z;},setScalar(value){this.x=this.y=this.z=value;}};this.userData={};this.rotation={y:0};this.name='';}
    add(...items){this.children.push(...items);items.forEach(x=>x.parent=this);}
    remove(...items){this.children=this.children.filter(x=>!items.includes(x));items.forEach(x=>{if(x.parent===this)x.parent=null;});}
    traverse(fn){fn(this);for(const child of this.children)child.traverse?child.traverse(fn):fn(child);}
  }
  class Geometry {constructor(){this.attributes={};}setAttribute(k,v){this.attributes[k]=v;}setIndex(v){this.index=v;}computeVertexNormals(){}dispose(){}}
  class Material {constructor(props){Object.assign(this,props);}dispose(){}}
  class Mesh extends Group {constructor(geometry,material){super();this.geometry=geometry;this.material=material;}}
  class InstancedMesh extends Mesh {constructor(g,m,count){super(g,m);this.count=count;this.matrices=[];}setMatrixAt(i,m){this.matrices[i]=m;}}
  class Object3D {constructor(){this.position=new Vector3();this.scale={set(x,y,z){this.x=x;this.y=y;this.z=z;},setScalar(value){this.x=this.y=this.z=value;}};this.rotation={y:0};this.matrix={};}updateMatrix(){}}
  class Float32BufferAttribute {constructor(array,itemSize){this.array=array;this.itemSize=itemSize;}}
  class ColorMaterial extends Material {}
  return {
    Group,Mesh,InstancedMesh,Object3D,BufferGeometry:Geometry,
    Float32BufferAttribute,MeshStandardMaterial:Material,MeshBasicMaterial:Material,
    CylinderGeometry:Geometry,ConeGeometry:Geometry,SphereGeometry:Geometry,
    TorusGeometry:Geometry,OctahedronGeometry:Geometry,
    Color:ColorMaterial
  };
}

test('world runtime creates distinct landmarks and deterministic biome regions', () => {
  const scene = new (fakeThree().Group)();
  const world = createWorldRuntime(fakeThree(), scene, { mobile: true });
  assert.equal(world.points.length, 8);
  assert.equal(world.biomeAt(0), 'ASHEN MOUNTAIN PASS');
  assert.equal(world.biomeAt(-20), 'CLOUDPINE FOREST');
  assert.equal(world.biomeAt(-45), 'JADE TEMPLE APPROACH');
  assert.equal(world.biomeAt(-70), 'THE WATCHING PEAKS');
  assert.equal(scene.children.length, 1);
  world.dispose();
  assert.equal(scene.children.length, 0);
});

test('nearest landmark is reachable and one-time interaction is enforced', () => {
  const THREE = fakeThree(), scene = new THREE.Group();
  const world = createWorldRuntime(THREE, scene, { mobile: true });
  const position = { x: -7.5, z: 3.5 };
  assert.equal(world.nearest(position).name, 'Ashen Waystone');
  assert.equal(world.interact(position).kind, 'shrine');
  assert.equal(world.nearest(position), null);
  assert.equal(world.interact(position), null);
  world.dispose();
});


test('five collectible essence shards are placed across the mountain route and can be claimed once', () => {
  const THREE = fakeThree(), scene = new THREE.Group();
  const world = createWorldRuntime(THREE, scene, { mobile: true });
  const shards = world.points.filter(point => point.kind === 'essence');
  assert.equal(shards.length, 5);
  assert.deepEqual(shards.map(point => point.name), ['Amber Essence', 'Jade Essence', 'Cloud Pearl', 'Mountain Heart', 'Peak Ember']);
  const shard = shards[0];
  const before = shard.crystal.rotation.y;
  world.update(0.5);
  assert.notEqual(shard.crystal.rotation.y, before, 'essence crystal should visibly rotate');
  assert.equal(world.interact({ x: shard.position.x, z: shard.position.z }).kind, 'essence');
  assert.equal(shard.group.visible, false, 'collected shard should disappear from the world');
  assert.equal(world.interact({ x: shard.position.x, z: shard.position.z }), null, 'collected essence cannot be claimed twice');
  world.dispose();
});


test('saved landmark state can be restored before the player revisits a collected shard', () => {
  const THREE = fakeThree(), scene = new THREE.Group();
  const world = createWorldRuntime(THREE, scene, { mobile: true });
  assert.equal(world.markUsed('Cloud Pearl'), true);
  assert.equal(world.points.find(point => point.name === 'Cloud Pearl').group.visible, false);
  assert.equal(world.nearest({ x: 5, z: -32 }), null);
  assert.equal(world.markUsed('not-a-landmark'), false);
  world.dispose();
});
