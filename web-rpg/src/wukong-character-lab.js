import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const canvas = document.querySelector('#view');
const status = document.querySelector('#status');
const mobile = /Android|iPhone/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101820');
scene.fog = new THREE.Fog('#101820', 10, 28);
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.05, 100);
camera.position.set(3.2, 2.35, 6.7);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.enableDamping = true;
controls.minDistance = 2.4;
controls.maxDistance = 10;
controls.maxPolarAngle = Math.PI * 0.86;
scene.add(new THREE.HemisphereLight(0xc8dcf1, 0x342016, 2.15));
const key = new THREE.DirectionalLight(0xffd9a6, 3.6);
key.position.set(-3, 6, 5);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 0.1;
key.shadow.camera.far = 18;
scene.add(key);
const rim = new THREE.DirectionalLight(0x63c9dc, 3.2);
rim.position.set(4, 3, -5);
scene.add(rim);
const fill = new THREE.DirectionalLight(0xffbd70, 1.1);
fill.position.set(0, 2, 4);
scene.add(fill);
const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 64), new THREE.MeshStandardMaterial({ color: 0x182126, roughness: 0.86, metalness: 0.12 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.025;
floor.receiveShadow = true;
scene.add(floor);
const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: 0xb98b4b }));
ring.rotation.x = Math.PI / 2;
ring.position.y = 0.01;
scene.add(ring);

const textureCache = new Map();
function seededTexture(kind, base, shade, detail) {
  const key = kind + base + shade;
  if (textureCache.has(key)) return textureCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, base);
  grad.addColorStop(1, shade);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  let seed = kind.split('').reduce((n, ch) => n + ch.charCodeAt(0), 29);
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  if (detail === 'fur') {
    for (let i = 0; i < 3600; i++) {
      const x = rand() * 512, y = rand() * 512;
      ctx.globalAlpha = 0.08 + rand() * 0.2;
      ctx.strokeStyle = rand() > 0.5 ? '#f2d5a0' : '#100b08';
      ctx.lineWidth = 1 + rand() * 1.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 5, y + 4 + rand() * 14); ctx.stroke();
    }
  } else if (detail === 'chain') {
    ctx.fillStyle = '#9d743c';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#f0cc7c';
    ctx.lineWidth = 3;
    for (let y = 8; y < 512; y += 18) {
      for (let x = 8 + ((y / 18) % 2) * 9; x < 512; x += 18) {
        ctx.beginPath(); ctx.ellipse(x, y, 8, 5, 0.55, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = '#382311';
    ctx.lineWidth = 1.5;
    for (let y = 17; y < 512; y += 18) {
      for (let x = 17 + ((y / 18) % 2) * 9; x < 512; x += 18) {
        ctx.beginPath(); ctx.ellipse(x, y, 8, 5, -0.55, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  } else if (detail === 'tiger') {
    for (let i = 0; i < 90; i++) {
      const x = rand() * 512;
      ctx.globalAlpha = 0.52 + rand() * 0.25;
      ctx.strokeStyle = i % 2 ? '#2a160d' : '#4b2414';
      ctx.lineWidth = 5 + rand() * 13;
      ctx.beginPath();
      ctx.moveTo(x, -20);
      ctx.bezierCurveTo(x - 55, 130, x + 55, 300, x + (rand() - 0.5) * 90, 540);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#fff0c8';
    for (let i = 0; i < 300; i++) ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  } else {
    for (let i = 0; i < 1700; i++) {
      const x = rand() * 512, y = rand() * 512;
      ctx.globalAlpha = 0.05 + rand() * 0.14;
      ctx.fillStyle = rand() > 0.5 ? '#fff0c2' : '#080808';
      ctx.fillRect(x, y, 1 + rand() * 3, 1 + rand() * 3);
    }
    if (detail === 'scale' || detail === 'gold') {
      ctx.globalAlpha = 0.24;
      ctx.strokeStyle = '#f8d99a';
      ctx.lineWidth = 2;
      for (let y = 10; y < 512; y += 24) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
      }
      for (let x = 10; x < 512; x += 24) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  textureCache.set(key, map);
  return map;
}
const mats = {
  fur: new THREE.MeshStandardMaterial({ map: seededTexture('fur', '#725039', '#24160f', 'fur'), roughness: 0.92 }),
  bronze: new THREE.MeshStandardMaterial({ map: seededTexture('bronze', '#986638', '#302016', 'scale'), metalness: 0.78, roughness: 0.36 }),
  chain: new THREE.MeshStandardMaterial({ map: seededTexture('chainmail', '#c39b56', '#62421f', 'chain'), metalness: 0.84, roughness: 0.3 }),
  gold: new THREE.MeshStandardMaterial({ map: seededTexture('gold', '#f0c36c', '#70451e', 'gold'), metalness: 0.9, roughness: 0.22 }),
  red: new THREE.MeshStandardMaterial({ map: seededTexture('silk', '#9c202c', '#350b15', 'silk'), roughness: 0.68 }),
  dark: new THREE.MeshStandardMaterial({ map: seededTexture('iron', '#343a40', '#080d13', 'iron'), metalness: 0.72, roughness: 0.32 }),
  jade: new THREE.MeshStandardMaterial({ map: seededTexture('jade', '#3a9b83', '#092c2b', 'stone'), metalness: 0.48, roughness: 0.24 }),
  ivory: new THREE.MeshStandardMaterial({ map: seededTexture('ivory', '#e8d5ad', '#766344', 'stone'), roughness: 0.62 }),
  tiger: new THREE.MeshStandardMaterial({ map: seededTexture('tiger', '#d9a85f', '#704322', 'tiger'), roughness: 0.88 }),
  black: new THREE.MeshStandardMaterial({ color: 0x120e0c, roughness: 0.92 }),
  eye: new THREE.MeshStandardMaterial({ color: 0xffbd45, emissive: 0x7a2600, emissiveIntensity: 1.1, roughness: 0.2 })
};

function materialForName(name) {
  const n = (name || '').toLowerCase();
  if (n.includes('fur') || n.includes('hair')) return mats.fur;
  if (n.includes('amber') || n.includes('eye')) return mats.eye;
  if (n.includes('gold')) return mats.gold;
  if (n.includes('crimson') || n.includes('red') || n.includes('sash')) return mats.red;
  if (n.includes('jade')) return mats.jade;
  if (n.includes('ivory')) return mats.ivory;
  if (n.includes('obsidian') || n.includes('iron')) return mats.dark;
  return mats.bronze;
}
function upgradeImportedMaterials(root) {
  root.traverse(o => {
    if (!o.isMesh) return;
    const wasArray = Array.isArray(o.material);
    const old = wasArray ? o.material : [o.material];
    const upgraded = old.map(m => {
      const chosen = materialForName(m && m.name);
      const clone = chosen.clone();
      clone.name = (m && m.name ? m.name : 'Wukong') + '_PBR';
      return clone;
    });
    o.material = wasArray ? upgraded : upgraded[0];
    o.castShadow = true;
    o.receiveShadow = true;
  });
}

function buildLocalBounds(root) {
  root.updateMatrixWorld(true);
  const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const bounds = new THREE.Box3();
  root.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const transform = new THREE.Matrix4().multiplyMatrices(inverseRoot, o.matrixWorld);
    const b = g.boundingBox.clone();
    const corners = [
      new THREE.Vector3(b.min.x, b.min.y, b.min.z), new THREE.Vector3(b.min.x, b.min.y, b.max.z),
      new THREE.Vector3(b.min.x, b.max.y, b.min.z), new THREE.Vector3(b.min.x, b.max.y, b.max.z),
      new THREE.Vector3(b.max.x, b.min.y, b.min.z), new THREE.Vector3(b.max.x, b.min.y, b.max.z),
      new THREE.Vector3(b.max.x, b.max.y, b.min.z), new THREE.Vector3(b.max.x, b.max.y, b.max.z)
    ];
    for (const p of corners) bounds.expandByPoint(p.applyMatrix4(transform));
  });
  return bounds;
}
function addBone(bones, name, parent, position) {
  const b = new THREE.Bone();
  b.name = name;
  b.position.copy(position);
  (parent || bones.root).add(b);
  bones[name] = b;
  return b;
}
function makeRig(root, bounds) {
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const H = size.y;
  const W = size.x;
  const at = (x, y, z) => new THREE.Vector3(center.x + x * W, bounds.min.y + y * H, center.z + z * size.z);
  const bones = { root };
  const hips = addBone(bones, 'Hips', root, at(0, 0.49, 0));
  const spine = addBone(bones, 'Spine', hips, new THREE.Vector3(0, H * 0.10, 0));
  const chest = addBone(bones, 'Chest', spine, new THREE.Vector3(0, H * 0.13, 0));
  const neck = addBone(bones, 'Neck', chest, new THREE.Vector3(0, H * 0.15, 0));
  const head = addBone(bones, 'Head', neck, new THREE.Vector3(0, H * 0.075, 0));
  addBone(bones, 'Jaw', head, new THREE.Vector3(0, -H * 0.035, H * 0.015));
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const clav = addBone(bones, 'Clavicle_' + side, chest, new THREE.Vector3(s * W * 0.13, H * 0.055, 0));
    const upper = addBone(bones, 'UpperArm_' + side, clav, new THREE.Vector3(s * W * 0.12, -H * 0.015, 0));
    const elbow = addBone(bones, 'Forearm_' + side, upper, new THREE.Vector3(s * W * 0.16, -H * 0.12, 0));
    const hand = addBone(bones, 'Hand_' + side, elbow, new THREE.Vector3(s * W * 0.12, -H * 0.105, H * 0.012));
    for (let f = 0; f < 4; f++) {
      const spread = (f - 1.5) * W * 0.018;
      const finger = addBone(bones, 'Finger' + (f + 1) + '_01_' + side, hand, new THREE.Vector3(spread, -H * 0.008, H * 0.035));
      addBone(bones, 'Finger' + (f + 1) + '_02_' + side, finger, new THREE.Vector3(0, -H * 0.012, H * 0.03));
    }
    const thumb = addBone(bones, 'Thumb_01_' + side, hand, new THREE.Vector3(s * W * 0.035, -H * 0.01, H * 0.008));
    addBone(bones, 'Thumb_02_' + side, thumb, new THREE.Vector3(s * W * 0.02, -H * 0.01, H * 0.025));
    const thigh = addBone(bones, 'Thigh_' + side, hips, new THREE.Vector3(s * W * 0.105, -H * 0.055, 0));
    const knee = addBone(bones, 'Shin_' + side, thigh, new THREE.Vector3(0, -H * 0.18, 0));
    addBone(bones, 'Foot_' + side, knee, new THREE.Vector3(0, -H * 0.17, H * 0.035));
  }
  const tail = addBone(bones, 'Tail_01', hips, new THREE.Vector3(0, -H * 0.02, -size.z * 0.12));
  const tail2 = addBone(bones, 'Tail_02', tail, new THREE.Vector3(0, -H * 0.025, -size.z * 0.17));
  addBone(bones, 'Tail_03', tail2, new THREE.Vector3(0, -H * 0.02, -size.z * 0.17));

  const skeleton = new THREE.Skeleton(Object.values(bones).filter(b => b.isBone));
  root.updateMatrixWorld(true);
  const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const meshList = [];
  root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) meshList.push(o); });
  for (const mesh of meshList) {
    const g = mesh.geometry.clone();
    const relative = new THREE.Matrix4().multiplyMatrices(inverseRoot, mesh.matrixWorld);
    g.applyMatrix4(relative);
    const pos = g.getAttribute('position');
    const ids = new Uint16Array(pos.count * 4);
    const weights = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const yn = (y - bounds.min.y) / H;
      let pair;
      let blend;
      if (yn < 0.43 && Math.abs(x - center.x) > W * 0.11) {
        const side = x < center.x ? 'L' : 'R';
        pair = ['Thigh_' + side, 'Shin_' + side];
        blend = THREE.MathUtils.smoothstep(yn, 0.25, 0.44);
      } else if (yn < 0.43) {
        pair = ['Hips', 'Spine'];
        blend = THREE.MathUtils.smoothstep(yn, 0.3, 0.48);
      } else if (yn > 0.82) {
        pair = ['Neck', 'Head'];
        blend = THREE.MathUtils.smoothstep(yn, 0.82, 0.94);
      } else if (Math.abs(x - center.x) > W * 0.27 && yn > 0.48 && yn < 0.82) {
        const side = x < center.x ? 'L' : 'R';
        pair = ['UpperArm_' + side, 'Forearm_' + side];
        blend = THREE.MathUtils.smoothstep(Math.abs(x - center.x), W * 0.27, W * 0.43);
      } else if (yn > 0.61) {
        pair = ['Spine', 'Chest'];
        blend = THREE.MathUtils.smoothstep(yn, 0.61, 0.76);
      } else {
        pair = ['Hips', 'Spine'];
        blend = THREE.MathUtils.smoothstep(yn, 0.43, 0.59);
      }
      const a = Math.max(0, skeleton.bones.indexOf(bones[pair[0]]));
      const b = Math.max(0, skeleton.bones.indexOf(bones[pair[1]]));
      ids[i * 4] = a; ids[i * 4 + 1] = b;
      weights[i * 4] = 1 - blend; weights[i * 4 + 1] = blend;
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ids, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
    const skinned = new THREE.SkinnedMesh(g, mesh.material);
    skinned.name = (mesh.name || 'Wukong') + '_Rigged';
    skinned.castShadow = true;
    skinned.receiveShadow = true;
    root.add(skinned);
    skinned.bind(skeleton);
    mesh.visible = false;
    mesh.userData.skinnedReplacement = skinned;
  }
  root.updateMatrixWorld(true);
  return { bones, skeleton, bounds, size };
}

function mesh(parent, geometry, material, name, position, rotation, scale) {
  const o = new THREE.Mesh(geometry, material);
  o.name = name;
  if (position) o.position.copy(position);
  if (rotation) o.rotation.set(rotation.x || 0, rotation.y || 0, rotation.z || 0);
  if (scale) o.scale.copy(scale);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function addArmor(rig) {
  const b = rig.bones, H = rig.size.y, W = rig.size.x, D = rig.size.z;
  const neckCollar = mesh(b.Neck, new THREE.TorusGeometry(W * 0.15, H * 0.012, 10, 40), mats.gold, 'Gilded neck torque', new THREE.Vector3(0, -H * 0.025, 0));
  neckCollar.rotation.x = Math.PI / 2;
  mesh(b.Neck, new THREE.SphereGeometry(H * 0.025, 18, 14), mats.jade, 'Neck torque central jade', new THREE.Vector3(0, -H * 0.035, H * 0.12));

  const torso = new THREE.Group();
  torso.name = 'Wukong_Armour_Torso';
  torso.position.set(0, H * 0.10, 0);
  b.Chest.add(torso);
  mesh(torso, new THREE.SphereGeometry(0.245, 32, 24), mats.chain, 'Golden interlocking chainmail cuirass', new THREE.Vector3(0, 0, 0), null, new THREE.Vector3(W * 1.1, H * 0.115, Math.max(D * 0.75, 0.11)));
  mesh(torso, new THREE.SphereGeometry(0.19, 24, 18), mats.gold, 'Sun crest chest boss', new THREE.Vector3(0, H * 0.012, D * 0.56), null, new THREE.Vector3(W * 0.25, H * 0.09, 0.035));
  for (let row = 0; row < 4; row++) {
    const y = -H * 0.045 + row * H * 0.028;
    for (let col = -2; col <= 2; col++) {
      const plate = mesh(torso, new THREE.BoxGeometry(W * 0.105, H * 0.025, 0.035), row % 2 ? mats.gold : mats.bronze, 'Cuirass lamella ' + row + '_' + col, new THREE.Vector3(col * W * 0.105, y, D * 0.69));
      plate.rotation.z = (col * 0.025);
    }
  }
  const belt = new THREE.Group();
  belt.name = 'Gilded waist belt';
  belt.position.y = -H * 0.16;
  torso.add(belt);
  mesh(belt, new THREE.CylinderGeometry(W * 0.19, W * 0.2, H * 0.055, 32, 1, true), mats.gold, 'Waist belt');
  mesh(belt, new THREE.BoxGeometry(W * 0.15, H * 0.075, 0.055), mats.jade, 'Jade belt buckle', new THREE.Vector3(0, 0, D * 0.68));
  const tigerKilt = mesh(belt, new THREE.CylinderGeometry(W * 0.245, W * 0.29, H * 0.2, 32, 1, true), mats.tiger, 'Tiger skin warrior kilt', new THREE.Vector3(0, -H * 0.13, 0));
  tigerKilt.material.side = THREE.DoubleSide;
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const plate = mesh(belt, new THREE.BoxGeometry(W * 0.105, H * 0.16, 0.035), i % 2 ? mats.bronze : mats.gold, 'Hanging waist lamella ' + i);
    plate.position.set(Math.sin(angle) * W * 0.2, -H * 0.105, Math.cos(angle) * D * 0.58);
    plate.rotation.y = angle;
    plate.rotation.x = -0.12;
  }
  const cape = new THREE.Group();
  cape.name = 'Flowing crimson battle mantle';
  cape.position.set(0, -H * 0.035, -D * 0.56);
  b.Chest.add(cape);
  const capeGeometry = new THREE.PlaneGeometry(W * 0.92, H * 0.54, 18, 24);
  const capePositions = capeGeometry.getAttribute('position');
  for (let i = 0; i < capePositions.count; i++) {
    const x = capePositions.getX(i), y = capePositions.getY(i);
    const fall = THREE.MathUtils.smoothstep(-y, -H * 0.04, H * 0.26);
    capePositions.setZ(i, -fall * (0.045 + 0.06 * Math.sin(x * 18 / Math.max(W, 0.01)) + 0.025 * Math.cos(y * 12 / H)));
  }
  capeGeometry.computeVertexNormals();
  const capeMaterial = mats.red.clone();
  capeMaterial.side = THREE.DoubleSide;
  const capeMesh = mesh(cape, capeGeometry, capeMaterial, 'Woven crimson cape');
  const capeEdgePoints = [];
  for (let i = 0; i <= 12; i++) {
    const y = H * 0.27 - i * H * 0.045;
    capeEdgePoints.push(new THREE.Vector3(-W * 0.46, y, -0.02));
  }
  mesh(cape, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(capeEdgePoints), 32, H * 0.004, 6, false), mats.gold, 'Cape left gold piping');
  const rightEdge = capeEdgePoints.map(p => new THREE.Vector3(-p.x, p.y, p.z));
  mesh(cape, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightEdge), 32, H * 0.004, 6, false), mats.gold, 'Cape right gold piping');
  rig.cape = cape;

  const sash = new THREE.Group();
  sash.name = 'Crimson silk sash';
  sash.position.set(-W * 0.12, -H * 0.12, D * 0.3);
  torso.add(sash);
  const ribbon = mesh(sash, new THREE.BoxGeometry(W * 0.12, H * 0.48, 0.018), mats.red, 'Long red sash', new THREE.Vector3(-W * 0.05, -H * 0.2, 0));
  ribbon.rotation.z = -0.16;
  const sashTail = mesh(sash, new THREE.BoxGeometry(W * 0.1, H * 0.3, 0.02), mats.red, 'Sash split tail', new THREE.Vector3(W * 0.045, -H * 0.48, 0.005));
  sashTail.rotation.z = 0.18;

  for (const side of ['L', 'R']) {
    const sign = side === 'L' ? -1 : 1;
    const shoulder = new THREE.Group();
    shoulder.name = 'Dragon pauldron ' + side;
    shoulder.position.set(sign * W * 0.13, H * 0.015, 0);
    b['Clavicle_' + side].add(shoulder);
    mesh(shoulder, new THREE.SphereGeometry(0.14, 24, 18), mats.gold, 'Gold shoulder dome', new THREE.Vector3(sign * W * 0.06, 0, 0), null, new THREE.Vector3(W * 0.3, H * 0.07, D * 0.65));
    for (let i = 0; i < 3; i++) {
      const scale = new THREE.Vector3(W * 0.13, H * 0.018, 0.045);
      const ridge = mesh(shoulder, new THREE.BoxGeometry(1, 1, 1), mats.bronze, 'Pauldron ridge ' + i, new THREE.Vector3(sign * W * (0.035 + i * 0.045), -H * 0.035, D * (0.22 + i * 0.08)), null, scale);
      ridge.rotation.z = sign * -0.18;
    }
    const arm = b['UpperArm_' + side];
    const bracer = new THREE.Group();
    bracer.name = 'Armoured vambrace ' + side;
    bracer.position.y = -H * 0.075;
    arm.add(bracer);
    mesh(bracer, new THREE.CylinderGeometry(W * 0.075, W * 0.09, H * 0.17, 16, 1, true), mats.dark, 'Dark bracer shell');
    mesh(bracer, new THREE.CylinderGeometry(W * 0.082, W * 0.082, H * 0.035, 20), mats.gold, 'Upper bracer rim', new THREE.Vector3(0, H * 0.07, 0));
    mesh(bracer, new THREE.CylinderGeometry(W * 0.072, W * 0.072, H * 0.03, 20), mats.gold, 'Lower bracer rim', new THREE.Vector3(0, -H * 0.07, 0));
    mesh(bracer, new THREE.BoxGeometry(W * 0.07, H * 0.1, 0.025), mats.jade, 'Bracer jade inset', new THREE.Vector3(0, 0, D * 0.1));
    const glove = b['Hand_' + side];
    mesh(glove, new THREE.SphereGeometry(0.06, 16, 12), mats.dark, 'Armoured palm', new THREE.Vector3(0, -H * 0.01, H * 0.025), null, new THREE.Vector3(W * 0.09, H * 0.035, H * 0.04));
    for (let fingerIndex = 1; fingerIndex <= 4; fingerIndex++) {
      const fingerBone = b['Finger' + fingerIndex + '_01_' + side];
      mesh(fingerBone, new THREE.SphereGeometry(1, 12, 10), mats.gold, 'Finger knuckle armour ' + fingerIndex + ' ' + side, new THREE.Vector3(0, -H * 0.004, H * 0.012), null, new THREE.Vector3(W * 0.018, H * 0.009, H * 0.012));
    }
    mesh(b['Thumb_01_' + side], new THREE.SphereGeometry(1, 12, 10), mats.gold, 'Thumb knuckle armour ' + side, new THREE.Vector3(0, 0, H * 0.012), null, new THREE.Vector3(W * 0.022, H * 0.01, H * 0.012));

    const thigh = b['Thigh_' + side];
    const tasset = new THREE.Group();
    tasset.name = 'Thigh tasset ' + side;
    tasset.position.y = -H * 0.06;
    thigh.add(tasset);
    mesh(tasset, new THREE.BoxGeometry(W * 0.16, H * 0.18, D * 0.16), mats.bronze, 'Thigh scale guard');
    mesh(tasset, new THREE.BoxGeometry(W * 0.12, H * 0.025, D * 0.18), mats.gold, 'Thigh guard gold trim', new THREE.Vector3(0, H * 0.075, D * 0.01));
    const shin = b['Shin_' + side];
    const greave = new THREE.Group();
    greave.name = 'Dragon greave ' + side;
    greave.position.y = -H * 0.09;
    shin.add(greave);
    mesh(greave, new THREE.CylinderGeometry(W * 0.075, W * 0.065, H * 0.19, 18, 1, true), mats.bronze, 'Greave shell');
    mesh(greave, new THREE.BoxGeometry(W * 0.1, H * 0.13, 0.035), mats.gold, 'Greave front ridge', new THREE.Vector3(0, 0, D * 0.13));
    mesh(greave, new THREE.CylinderGeometry(W * 0.08, W * 0.08, H * 0.025, 20), mats.gold, 'Greave ankle rim', new THREE.Vector3(0, -H * 0.09, 0));
    const foot = b['Foot_' + side];
    const boot = new THREE.Group();
    boot.name = 'Armoured boot ' + side;
    foot.add(boot);
    mesh(boot, new THREE.SphereGeometry(0.09, 20, 14), mats.ivory, 'Lotus root cloud-treading boot', new THREE.Vector3(0, -H * 0.015, H * 0.045), null, new THREE.Vector3(W * 0.12, H * 0.045, H * 0.1));
    mesh(boot, new THREE.BoxGeometry(W * 0.17, H * 0.025, H * 0.13), mats.gold, 'Boot toe cap', new THREE.Vector3(0, -H * 0.025, H * 0.105));
    const cloudPoints = [
      new THREE.Vector3(-W * 0.05, H * 0.005, H * 0.09),
      new THREE.Vector3(-W * 0.1, H * 0.04, H * 0.11),
      new THREE.Vector3(-W * 0.04, H * 0.065, H * 0.12),
      new THREE.Vector3(W * 0.01, H * 0.04, H * 0.12),
      new THREE.Vector3(W * 0.07, H * 0.055, H * 0.09)
    ];
    mesh(boot, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cloudPoints), 24, H * 0.004, 6, false), mats.gold, 'Cloud scroll boot embroidery');
  }

  const tailSegments = [
    ['Tail_01', size.z * 0.17, H * 0.018],
    ['Tail_02', size.z * 0.17, H * 0.014],
    ['Tail_03', size.z * 0.15, H * 0.011]
  ];
  for (const spec of tailSegments) {
    const tailBone = b[spec[0]];
    mesh(tailBone, new THREE.CylinderGeometry(spec[2] * 0.62, spec[2], spec[1], 14, 1), mats.fur, spec[0] + ' articulated fur');
    const segment = tailBone.children[tailBone.children.length - 1];
    segment.rotation.x = -Math.PI / 2;
    segment.position.z = -spec[1] * 0.5;
  }
  const tailTip = mesh(b.Tail_03, new THREE.SphereGeometry(H * 0.025, 16, 12), mats.fur, 'Tail brush tip', new THREE.Vector3(0, 0, -size.z * 0.13), null, new THREE.Vector3(1, 0.9, 1.35));

  const crown = new THREE.Group();
  crown.name = 'Phoenix crown';
  b.Head.add(crown);
  crown.position.y = H * 0.025;
  mesh(crown, new THREE.TorusGeometry(W * 0.12, H * 0.012, 10, 32), mats.gold, 'Crown circlet', new THREE.Vector3(0, H * 0.015, 0));
  mesh(crown, new THREE.SphereGeometry(0.12, 20, 16), mats.jade, 'Crown forehead jewel', new THREE.Vector3(0, -H * 0.02, H * 0.09), null, new THREE.Vector3(W * 0.07, H * 0.035, 0.025));
  for (let i = -2; i <= 2; i++) {
    const spike = mesh(crown, new THREE.ConeGeometry(W * 0.025, H * (i === 0 ? 0.16 : 0.11), 8), mats.gold, 'Crown ray ' + i, new THREE.Vector3(i * W * 0.055, H * 0.09 - Math.abs(i) * H * 0.012, 0));
    spike.rotation.z = -i * 0.16;
  }
  const plume = mesh(crown, new THREE.ConeGeometry(W * 0.055, H * 0.24, 12), mats.red, 'Red crown plume', new THREE.Vector3(0, H * 0.18, -H * 0.015));
  plume.rotation.z = -0.16;
  for (const side of [-1, 1]) {
    const points = [new THREE.Vector3(side * W * 0.07, H * 0.11, -H * 0.02), new THREE.Vector3(side * W * 0.18, H * 0.22, -H * 0.025), new THREE.Vector3(side * W * 0.26, H * 0.30, -H * 0.03), new THREE.Vector3(side * W * 0.31, H * 0.38, -H * 0.035)];
    const curve = new THREE.CatmullRomCurve3(points);
    mesh(crown, new THREE.TubeGeometry(curve, 28, H * 0.009, 8, false), mats.red, 'Phoenix feather shaft');
    const feather = mesh(crown, new THREE.SphereGeometry(1, 16, 12), mats.red, 'Phoenix feather vane', points[3], null, new THREE.Vector3(W * 0.045, H * 0.11, H * 0.012));
    feather.rotation.z = side * -0.55;
  }
  for (const side of [-1, 1]) {
    const ear = mesh(b.Head, new THREE.SphereGeometry(1, 20, 16), mats.fur, 'Long monkey ear lobe ' + side, new THREE.Vector3(side * W * 0.16, -H * 0.045, H * 0.005), null, new THREE.Vector3(W * 0.055, H * 0.105, H * 0.026));
    ear.rotation.z = side * -0.12;
  }
  for (let i = 0; i < 2; i++) {
    const feather = mesh(crown, new THREE.ConeGeometry(W * 0.022, H * 0.19, 8), mats.gold, 'Side crown feather ' + i, new THREE.Vector3((i ? 1 : -1) * W * 0.12, H * 0.12, -H * 0.02));
    feather.rotation.z = (i ? -1 : 1) * 0.58;
  }
}

function makeStaff(hand, rig) {
  const H = rig.size.y, W = rig.size.x;
  const staff = new THREE.Group();
  staff.name = 'Ruyi_Jingu_Bang';
  const inscription = document.createElement('canvas');
  inscription.width = 512; inscription.height = 256;
  const ink = inscription.getContext('2d');
  const metalGradient = ink.createLinearGradient(0, 0, 512, 0);
  metalGradient.addColorStop(0, '#080a0e'); metalGradient.addColorStop(0.5, '#45484b'); metalGradient.addColorStop(1, '#090b10');
  ink.fillStyle = metalGradient; ink.fillRect(0, 0, 512, 256);
  ink.fillStyle = '#e5bd68'; ink.font = 'bold 46px serif'; ink.textAlign = 'center';
  ink.fillText('如意金箍棒', 256, 132);
  ink.globalAlpha = 0.3; ink.strokeStyle = '#f4d48e'; ink.lineWidth = 2;
  for (let y = 12; y < 256; y += 28) { ink.beginPath(); ink.moveTo(0, y); ink.lineTo(512, y); ink.stroke(); }
  const staffMap = new THREE.CanvasTexture(inscription); staffMap.colorSpace = THREE.SRGBColorSpace;
  const shaftMat = new THREE.MeshStandardMaterial({ map: staffMap, metalness: 0.88, roughness: 0.22 });
  const shaft = mesh(staff, new THREE.CylinderGeometry(H * 0.015, H * 0.015, H * 1.08, 32, 1), shaftMat, 'Black iron Ruyi Jingu Bang shaft');
  shaft.rotation.z = Math.PI / 2;
  const goldMat = mats.gold, jadeMat = mats.jade;
  const gripWrap = mesh(staff, new THREE.CylinderGeometry(H * 0.018, H * 0.018, H * 0.12, 24), mats.red, 'Crimson wrapped hand grip');
  gripWrap.rotation.z = Math.PI / 2;
  for (const x of [-H * 0.065, H * 0.065]) {
    const wrapRim = mesh(staff, new THREE.TorusGeometry(H * 0.019, H * 0.0035, 8, 24), goldMat, 'Grip gold wrap ferrule', new THREE.Vector3(x, 0, 0));
    wrapRim.rotation.y = Math.PI / 2;
  }
  for (const side of [-1, 1]) {
    const x = side * H * 0.51;
    const collar = mesh(staff, new THREE.CylinderGeometry(H * 0.022, H * 0.022, H * 0.09, 24), goldMat, 'Gold end collar', new THREE.Vector3(x, 0, 0));
    collar.rotation.z = Math.PI / 2;
    const cap = mesh(staff, new THREE.SphereGeometry(H * 0.027, 20, 14), goldMat, 'Gold end cap', new THREE.Vector3(side * H * 0.56, 0, 0));
    const jewel = mesh(staff, new THREE.SphereGeometry(H * 0.016, 16, 12), jadeMat, 'Jade end jewel', new THREE.Vector3(side * H * 0.575, 0, 0));
    const endHoop = mesh(staff, new THREE.TorusGeometry(H * 0.021, H * 0.005, 10, 28), goldMat, 'Golden hoop at staff end', new THREE.Vector3(side * H * 0.49, 0, 0));
    endHoop.rotation.y = Math.PI / 2;
  }
  for (const x of [-H * 0.31, H * 0.31]) {
    const ring = mesh(staff, new THREE.TorusGeometry(H * 0.015, H * 0.004, 8, 24), goldMat, 'Staff engraved ring', new THREE.Vector3(x, 0, 0));
    ring.rotation.y = Math.PI / 2;
  }
  const grip = new THREE.Group();
  grip.name = 'Right hand grip position';
  grip.position.set(0, -H * 0.018, H * 0.025);
  hand.add(grip);
  staff.scale.setScalar(1);
  grip.add(staff);
  return { root: staff, grip };
}

let character, rig, staffRig;
const clock = new THREE.Clock();
let action = 'idle';
let actionStart = 0;
let actionDuration = 1;
function setAction(next) {
  action = next;
  actionStart = clock.elapsedTime;
  actionDuration = next === 'attack' ? 0.9 : next === 'dodge' ? 0.65 : next === 'jump' ? 0.85 : 1;
}
function animateCharacter(t) {
  if (!rig) return;
  const b = rig.bones;
  const phase = t - actionStart;
  const wave = Math.sin(t * 2.15);
  b.Spine.rotation.set(0, 0, 0.018 * wave);
  b.Chest.rotation.set(0, 0, 0.012 * Math.sin(t * 1.6));
  b.Head.rotation.y = 0.045 * Math.sin(t * 0.8);
  b.Tail_01.rotation.x = 0.12 * wave;
  b.Tail_02.rotation.x = 0.18 * Math.sin(t * 2.5 - 0.4);
  b.Tail_03.rotation.x = 0.2 * Math.sin(t * 2.7 - 0.8);
  if (rig.cape) { rig.cape.rotation.y = 0.035 * Math.sin(t * 1.35); rig.cape.rotation.x = 0.018 * Math.sin(t * 1.8); }
  for (const side of ['L', 'R']) {
    b['UpperArm_' + side].rotation.set(0, 0, side === 'R' ? 0.04 : -0.04);
    b['Forearm_' + side].rotation.set(0, 0, 0);
    b['Thigh_' + side].rotation.set(0, 0, 0);
    b['Shin_' + side].rotation.set(0, 0, 0);
  }
  if (action === 'staff') {
    b.UpperArm_R.rotation.z = -0.28;
    b.Forearm_R.rotation.z = -0.48;
    b.UpperArm_L.rotation.z = 0.2;
    b.Forearm_L.rotation.z = 0.3;
  } else if (action === 'attack') {
    const p = Math.min(1, phase / actionDuration);
    const swing = Math.sin(p * Math.PI);
    b.Spine.rotation.y = -0.22 * swing;
    b.Spine.rotation.z = -0.1 * swing;
    b.UpperArm_R.rotation.z = -0.95 + swing * 0.95;
    b.Forearm_R.rotation.z = -0.9 + swing * 0.75;
    b.UpperArm_L.rotation.z = 0.38 * swing;
    b.Forearm_L.rotation.z = 0.25 * swing;
    if (p >= 1) action = 'idle';
  } else if (action === 'dodge') {
    const p = Math.min(1, phase / actionDuration);
    b.Spine.rotation.z = 0.55 * Math.sin(p * Math.PI);
    b.Spine.rotation.x = 0.25;
    b.UpperArm_R.rotation.z = -0.5;
    b.UpperArm_L.rotation.z = 0.5;
    if (p >= 1) action = 'idle';
  } else if (action === 'jump') {
    const p = Math.min(1, phase / actionDuration);
    const lift = Math.sin(p * Math.PI);
    character.position.y = rig.restY + lift * rig.size.y * 0.12;
    b.Thigh_L.rotation.z = -0.45 * lift;
    b.Thigh_R.rotation.z = -0.45 * lift;
    b.Shin_L.rotation.z = 0.55 * lift;
    b.Shin_R.rotation.z = 0.55 * lift;
    b.UpperArm_R.rotation.z = -0.55;
    b.UpperArm_L.rotation.z = 0.55;
    if (p >= 1) { action = 'idle'; character.position.y = rig.restY; }
  } else if (action === 'walk' || action === 'run') {
    const speed = action === 'run' ? 11 : 6;
    const stride = action === 'run' ? 0.72 : 0.42;
    const gait = Math.sin(t * speed);
    b.Thigh_L.rotation.z = stride * gait;
    b.Thigh_R.rotation.z = -stride * gait;
    b.Shin_L.rotation.z = Math.max(0, -gait) * stride * 0.9;
    b.Shin_R.rotation.z = Math.max(0, gait) * stride * 0.9;
    b.UpperArm_L.rotation.z = -stride * gait * 0.72;
    b.UpperArm_R.rotation.z = stride * gait * 0.72;
    b.Forearm_L.rotation.z = -0.12;
    b.Forearm_R.rotation.z = -0.12;
    b.Spine.rotation.z = 0.035 * Math.sin(t * speed * 2);
  } else if (action === 'guard') {
    b.UpperArm_R.rotation.z = -0.62;
    b.Forearm_R.rotation.z = -0.72;
    b.UpperArm_L.rotation.z = 0.62;
    b.Forearm_L.rotation.z = -0.42;
    b.Spine.rotation.z = -0.06;
  } else if (action === 'heavy') {
    const p = Math.min(1, phase / actionDuration);
    const windup = THREE.MathUtils.smoothstep(p, 0.05, 0.42);
    const strike = THREE.MathUtils.smoothstep(p, 0.42, 0.72);
    b.Spine.rotation.y = -0.45 * windup + 0.8 * strike;
    b.Spine.rotation.z = -0.22 * windup + 0.3 * strike;
    b.UpperArm_R.rotation.z = -1.15 + 1.5 * strike;
    b.Forearm_R.rotation.z = -0.95 + 0.9 * strike;
    b.UpperArm_L.rotation.z = 0.75 * strike;
    b.Forearm_L.rotation.z = 0.35 * strike;
    if (p >= 1) action = 'idle';
  }
  if (action !== 'jump') character.position.y = rig.restY;
}
function bindControls() {
  document.querySelector('#idle').onclick = () => setAction('idle');
  document.querySelector('#staff').onclick = () => setAction('staff');
  document.querySelector('#attack').onclick = () => setAction('attack');
  const controlsEl = document.querySelector('#controls');
  const dodge = document.createElement('button');
  dodge.textContent = 'DODGE';
  dodge.onclick = () => setAction('dodge');
  controlsEl.appendChild(dodge);
  const jump = document.createElement('button');
  jump.textContent = 'JUMP';
  jump.onclick = () => setAction('jump');
  controlsEl.appendChild(jump);
  for (const item of [['WALK', 'walk'], ['RUN', 'run'], ['GUARD', 'guard'], ['HEAVY', 'heavy']]) {
    const button = document.createElement('button');
    button.textContent = item[0];
    button.onclick = () => setAction(item[1]);
    controlsEl.appendChild(button);
  }
}
new GLTFLoader().load('./models/wukong.gltf', gltf => {
  character = gltf.scene;
  character.name = 'Wukong_Imported_Character';
  scene.add(character);
  character.updateMatrixWorld(true);
  const bounds = buildLocalBounds(character);
  const size = bounds.getSize(new THREE.Vector3());
  const scale = 1.95 / size.y;
  character.scale.setScalar(scale);
  character.position.y = -bounds.min.y * scale;
  character.position.x = -bounds.getCenter(new THREE.Vector3()).x * scale;
  character.position.z = -bounds.getCenter(new THREE.Vector3()).z * scale;
  character.updateMatrixWorld(true);
  upgradeImportedMaterials(character);
  const localBounds = buildLocalBounds(character);
  rig = makeRig(character, localBounds);
  rig.restY = character.position.y;
  addArmor(rig);
  staffRig = makeStaff(rig.bones.Hand_R, rig);
  status.textContent = 'WUKONG · ARMOUR / CROWN / GREAVES / GAUNTLETS / RUYI JINGU BANG';
  controls.target.set(0, 1, 0);
  bindControls();
}, undefined, error => {
  status.textContent = 'MODEL LOAD FAILED: ' + error.message;
});

function frame() {
  requestAnimationFrame(frame);
  const t = clock.getElapsedTime();
  animateCharacter(t);
  controls.update();
  renderer.render(scene, camera);
}
frame();
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
});
