import * as THREE from 'three';
import { DEITY_REGISTRY, createDeityMoodController } from './deity-registry.js';
import { CHARACTER_MODEL_MANIFEST } from './model-manifest.js';

// Low-draw-call mobile version of the flight world. Repeated scenery is instanced
// so Android WebView does not spend most of its frame submitting hundreds of meshes.
export function createMobileMythicFlightArena({ scene, camera, hero, watcher, watcherLight } = {}) {
  if (!scene || !camera || !hero) throw new TypeError('Mobile mythic flight requires scene, camera and hero rig');

  const root = new THREE.Group();
  root.name = 'mobile-celestial-mountains-cloud-realm';
  scene.add(root);
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const registeredModels = new Map();
  const ownMaterial = material => (materials.add(material), material);
  const addMesh = (geometry, material, parent = root, name = '') => {
    geometries.add(geometry);
    materials.add(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  };
  const addInstances = (geometry, material, transforms, parent = root, name = '', colors = null) => {
    geometries.add(geometry);
    materials.add(material);
    const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    transforms.forEach((t, index) => {
      dummy.position.set(t.x || 0, t.y || 0, t.z || 0);
      dummy.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
      dummy.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      if (colors?.[index]) mesh.setColorAt(index, colors[index]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    parent.add(mesh);
    return mesh;
  };

  const jade = ownMaterial(new THREE.MeshStandardMaterial({ color: '#28443f', roughness: .96 }));
  const rock = ownMaterial(new THREE.MeshStandardMaterial({ color: '#48535a', roughness: .98 }));
  const snow = ownMaterial(new THREE.MeshBasicMaterial({ color: '#aebfc0' }));
  const pine = ownMaterial(new THREE.MeshStandardMaterial({ color: '#24473e', roughness: .98 }));
  const bark = ownMaterial(new THREE.MeshStandardMaterial({ color: '#59402f', roughness: 1 }));
  const gold = ownMaterial(new THREE.MeshStandardMaterial({ color: '#c59a59', roughness: .5, metalness: .38 }));
  const cloud = ownMaterial(new THREE.MeshBasicMaterial({ color: '#dce6e8', transparent: true, opacity: .42, depthWrite: false }));
  const cloudShade = ownMaterial(new THREE.MeshBasicMaterial({ color: '#aabfc5', transparent: true, opacity: .26, depthWrite: false }));
  const mist = ownMaterial(new THREE.MeshBasicMaterial({ color: '#b8cdd0', transparent: true, opacity: .075, depthWrite: false, side: THREE.DoubleSide }));
  const glow = ownMaterial(new THREE.MeshBasicMaterial({ color: '#f0d7a0', transparent: true, opacity: .35, depthWrite: false }));

  // Three instanced mountain layers keep the Chinese karst silhouette while
  // reducing dozens of individual cone meshes to a handful of draw calls.
  const peakGeo = new THREE.ConeGeometry(1, 1, 7, 1);
  const capGeo = new THREE.ConeGeometry(.38, .28, 7, 1);
  const layerMats = [
    ownMaterial(new THREE.MeshBasicMaterial({ color: '#253a43' })),
    ownMaterial(new THREE.MeshBasicMaterial({ color: '#304b4b' })),
    ownMaterial(new THREE.MeshBasicMaterial({ color: '#3c5652' }))
  ];
  for (let layer = 0; layer < 3; layer++) {
    const transforms = [];
    const caps = [];
    for (let side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const z = -24 - i * 17 - layer * 7;
        const h = (layer === 0 ? 36 : layer === 1 ? 27 : 19) + (i % 3) * 4;
        const radius = h * (layer === 0 ? .34 : .39);
        const x = side * ((layer === 0 ? 40 : layer === 1 ? 29 : 19) + (i % 3) * 2.5);
        transforms.push({ x, y: h * .39, z, ry: side * (i * .47), rz: side * .045, sx: radius, sy: h, sz: radius });
        if (i % 2 === 0) caps.push({ x: x - side * radius * .035, y: h * .76, z, ry: side * (i * .47), sx: radius * .38, sy: h * .28, sz: radius * .38 });
      }
    }
    addInstances(peakGeo, layerMats[layer], transforms, root, 'karst-ridge-layer-' + layer);
    if (caps.length) addInstances(capGeo, snow, caps, root, 'snow-lit-karst-caps-' + layer);
  }

  // Tiered pine corridor: shared trunk and canopy geometry, instanced per tree.
  const trunkGeo = new THREE.CylinderGeometry(.15, .23, 1, 5, 1);
  const canopyGeo = new THREE.ConeGeometry(1, 1, 6, 1);
  const trunks = [];
  const boughs = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = side * (11.5 + (i % 3) * 2.1);
      const z = -7 - i * 13.2;
      const h = 5.2 + (i % 4) * .85;
      const lean = side * (.12 + (i % 3) * .055);
      trunks.push({ x: x + lean, y: h / 2 - .4, z, rz: lean * .12, sx: 1, sy: h, sz: 1 });
      for (let tier = 0; tier < 3; tier++) {
        const spread = 1.8 - tier * .28;
        boughs.push({ x: x + lean * (tier + 1), y: h * (.42 + tier * .17), z, rz: side * .035, sx: spread, sy: 1.25, sz: spread * .9 });
      }
    }
  }
  addInstances(trunkGeo, bark, trunks, root, 'instanced-pine-trunks');
  addInstances(canopyGeo, pine, boughs, root, 'instanced-pine-canopies');

  // Textured stone trail across the valley floor. One mesh and one small
  // tile texture replace hundreds of individual terrain props on Android.
  const pathCanvas = document.createElement('canvas');
  pathCanvas.width = pathCanvas.height = 128;
  const pathContext = pathCanvas.getContext('2d', { alpha: false });
  pathContext.fillStyle = '#77796f';
  pathContext.fillRect(0, 0, 128, 128);
  let noiseSeed = 81273;
  for (let i = 0; i < 1500; i++) {
    noiseSeed = (noiseSeed * 1664525 + 1013904223) >>> 0;
    const x = noiseSeed % 128;
    noiseSeed = (noiseSeed * 1664525 + 1013904223) >>> 0;
    const y = noiseSeed % 128;
    const shade = 72 + (noiseSeed % 68);
    pathContext.fillStyle = 'rgba(' + shade + ',' + (shade + 2) + ',' + (shade - 5) + ',.18)';
    pathContext.fillRect(x, y, 1 + (noiseSeed % 3), 1 + ((noiseSeed >>> 4) % 2));
  }
  const pathTexture = new THREE.CanvasTexture(pathCanvas);
  pathTexture.colorSpace = THREE.SRGBColorSpace;
  pathTexture.wrapS = pathTexture.wrapT = THREE.RepeatWrapping;
  pathTexture.repeat.set(2, 12);
  textures.add(pathTexture);
  const pathMaterial = ownMaterial(new THREE.MeshStandardMaterial({ map: pathTexture, color: '#a2a18d', roughness: .98 }));
  const pathGeometry = new THREE.BufferGeometry();
  const pathPositions = [], pathUvs = [], pathIndices = [];
  const pathX = 18, pathZ = 120, pathWidth = 15, pathDepth = 140;
  for (let iz = 0; iz <= pathZ; iz++) {
    const z = 10 - (iz / pathZ) * pathDepth;
    const center = Math.sin((z + 9) * .045) * 1.8;
    for (let ix = 0; ix <= pathX; ix++) {
      const u = ix / pathX - .5;
      const x = center + u * pathWidth;
      const edge = Math.abs(u);
      const y = -.015 + Math.sin(z * .16 + x * .7) * .035 + edge * .075;
      pathPositions.push(x, y, z);
      pathUvs.push(ix / pathX * 2, iz / pathZ * 12);
      if (ix < pathX && iz < pathZ) {
        const a = iz * (pathX + 1) + ix, b = a + 1, d = a + pathX + 1, e = d + 1;
        pathIndices.push(a, b, d, b, e, d);
      }
    }
  }
  pathGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pathPositions, 3));
  pathGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(pathUvs, 2));
  pathGeometry.setIndex(pathIndices);
  pathGeometry.computeVertexNormals();
  const stoneTrail = addMesh(pathGeometry, pathMaterial, root, 'textured-mountain-trail');
  stoneTrail.frustumCulled = false;
  const pathStoneGeometry = new THREE.BoxGeometry(.8, .14, 1.2);
  const pathStoneTransforms = [];
  for (let i = 0; i < 96; i++) {
    const z = 7 - i * 1.38;
    const center = Math.sin((z + 9) * .045) * 1.8;
    const side = ((i * 17) % 11) / 10 - .5;
    pathStoneTransforms.push({ x: center + side * 7.5, y: .045, z, ry: (i % 5 - 2) * .08, sx: .72 + (i % 3) * .12, sy: 1, sz: .78 + (i % 4) * .08 });
  }
  addInstances(pathStoneGeometry, rock, pathStoneTransforms, root, 'instanced-trail-stones');

  // Cloud sea sits below the flight corridor and outside the central sight line.
  const cloudGeo = new THREE.SphereGeometry(1, 8, 6);
  const cloudTransforms = [];
  for (let i = 0; i < 20; i++) {
    const side = i % 2 ? -1 : 1;
    cloudTransforms.push({
      x: side * (24 + (i % 4) * 7),
      y: -13 - (i % 3) * 1.4,
      z: -18 - Math.floor(i / 2) * 12,
      sx: 5.5 + (i % 3), sy: 1.35, sz: 4.5 + (i % 4) * .5
    });
  }
  addInstances(cloudGeo, cloud, cloudTransforms, root, 'low-cloud-sea');

  // Cloud arena at the entrance: jade disc, golden ring and instanced pillars.
  const platform = new THREE.Group();
  platform.name = 'mobile-cloud-arena';
  platform.position.set(0, -.45, -122);
  root.add(platform);
  addMesh(new THREE.CylinderGeometry(18, 13, 4.4, 32, 1), rock, platform, 'floating-stone-island').position.y = -2.1;
  addMesh(new THREE.ConeGeometry(13, 8, 24, 1), jade, platform, 'island-underside').position.y = -7.8;
  addMesh(new THREE.CylinderGeometry(17.5, 18, .65, 40, 1), jade, platform, 'jade-arena-disc').position.y = .15;
  const outerRing = addMesh(new THREE.TorusGeometry(16.8, .14, 8, 64), gold, platform, 'gold-arena-ring');
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = .52;
  const innerRing = addMesh(new THREE.TorusGeometry(10.2, .075, 8, 56), glow, platform, 'inner-arena-ring');
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = .55;
  const pillarTransforms = [], capTransforms = [], bankTransforms = [];
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    const x = Math.cos(a) * 14.8, z = Math.sin(a) * 14.8;
    pillarTransforms.push({ x, y: 1.85, z, sx: .8, sy: 3.7, sz: .8 });
    capTransforms.push({ x, y: 3.78, z, sx: 1.25, sy: .22, sz: 1.25 });
  }
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    bankTransforms.push({ x: Math.cos(a) * 18.2, y: -2.7, z: Math.sin(a) * 18.2, sx: 2.15, sy: .62, sz: 1.8 });
  }
  addInstances(new THREE.CylinderGeometry(.28, .42, 1, 7, 1), jade, pillarTransforms, platform, 'instanced-jade-pillars');
  addInstances(new THREE.BoxGeometry(1, 1, 1), gold, capTransforms, platform, 'instanced-gold-pillar-caps');
  addInstances(cloudGeo, cloudShade, bankTransforms, platform, 'arena-cloud-bank');
  const altar = addMesh(new THREE.CylinderGeometry(2.6, 3.2, .72, 12, 1), rock, platform, 'summit-altar');
  altar.position.set(0, .72, -3.9);
  const altarRing = addMesh(new THREE.TorusGeometry(2.35, .08, 8, 48), gold, platform, 'summit-altar-ring');
  altarRing.rotation.x = Math.PI / 2;
  altarRing.position.set(0, 1.12, -3.9);

  // Small cloud mount: seven low-poly puffs in one draw call, beneath Wukong.
  const rideCloud = new THREE.Group();
  rideCloud.name = 'cloudMount';
  rideCloud.visible = false;
  root.add(rideCloud);
  const rideGeo = new THREE.IcosahedronGeometry(1, 1);
  const rideTransforms = [];
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    rideTransforms.push({ x: Math.cos(a) * .48, y: Math.sin(i * 1.7) * .06, z: Math.sin(a) * .3, sx: .48, sy: .25, sz: .38 });
  }
  addInstances(rideGeo, cloud, rideTransforms, rideCloud, 'cloud-mount-puffs');
  const rideCore = addMesh(new THREE.IcosahedronGeometry(1, 1), cloudShade, rideCloud, 'cloud-mount-core');
  rideCore.scale.set(.88, .3, .62);
  const rideHalo = addMesh(new THREE.TorusGeometry(.8, .025, 6, 28), glow, rideCloud, 'cloud-mount-halo');
  rideHalo.rotation.x = Math.PI / 2;
  rideHalo.position.y = -.12;

  // Four distant deity pillars and one shared eye material keep the watcher motif.
  const deityStone = ownMaterial(new THREE.MeshBasicMaterial({ color: '#171f26' }));
  const deityCrown = ownMaterial(new THREE.MeshStandardMaterial({ color: '#34343a', roughness: .8, metalness: .12 }));
  const deityEyes = ownMaterial(new THREE.MeshStandardMaterial({ color: '#d68b58', emissive: '#c85a36', emissiveIntensity: .45, roughness: .35 }));
  const deityPillars = [], deityCrowns = [], deityEyeTransforms = [];
  for (let i = 0; i < DEITY_REGISTRY.length; i++) {
    const deity = DEITY_REGISTRY[i];
    const x = (i - (DEITY_REGISTRY.length - 1) / 2) * 17;
    const z = -72 - i * 5;
    deityPillars.push({ x, y: 8, z, sx: 4.8, sy: 18, sz: 4.8 });
    deityCrowns.push({ x, y: 19, z, sx: 3.1, sy: 3.8, sz: 3.1 });
    deityEyeTransforms.push({ x: x - 1.1, y: 20, z: z + 3.1, sx: .46, sy: .46, sz: .46 });
    deityEyeTransforms.push({ x: x + 1.1, y: 20, z: z + 3.1, sx: .46, sy: .46, sz: .46 });
  }
  addInstances(new THREE.CylinderGeometry(1, 1.5, 1, 7, 1), deityStone, deityPillars, root, 'distant-deity-pillars');
  addInstances(new THREE.OctahedronGeometry(1, 0), deityCrown, deityCrowns, root, 'distant-deity-crowns');
  addInstances(new THREE.SphereGeometry(1, 8, 6), deityEyes, deityEyeTransforms, root, 'distant-deity-eyes');
  const watcherEyes = watcher ? watcher.children.filter(o => o.isMesh && o.geometry?.type === 'SphereGeometry' && Math.abs(o.position.y - 1) < .01) : [];
  const watcherCones = watcher?.children.find(o => o.isGroup && o.children.length === 2)?.children || [];
  const watcherEntries = watcherEyes.map((eye, i) => ({ eyeMat: eye.material, cone: watcherCones[i], coneMat: watcherCones[i]?.material }));
  if (watcherLight) watcherEntries.push({ light: watcherLight, baseLight: 0 });
  const mood = createDeityMoodController([{ eyeMat: deityEyes, baseLight: .45, phase: 0 }, ...watcherEntries]);

  // Three thin mist sheets are instanced, lowered and kept away from the camera.
  const mistTransforms = [-45, -72, -98].map((z, i) => ({ x: i % 2 ? -18 : 18, y: -1.5, z, ry: i % 2 ? -.15 : .15, sx: 1, sy: 1, sz: 1 }));
  addInstances(new THREE.PlaneGeometry(40, 6), mist, mistTransforms, root, 'distant-mist-layers');

  // Landing burst is two draw calls, not sixteen separate cloud meshes.
  const impactGroup = new THREE.Group();
  impactGroup.name = 'landing-cloud-burst';
  impactGroup.visible = false;
  root.add(impactGroup);
  const impactRing = addMesh(new THREE.TorusGeometry(1, .1, 8, 48), gold, impactGroup, 'landing-shock-ring');
  impactRing.rotation.x = Math.PI / 2;
  impactRing.position.y = .13;
  const impactPuffs = addInstances(cloudGeo, cloud, Array.from({ length: 12 }, (_, i) => {
    const a = i * Math.PI / 6;
    return { x: Math.cos(a) * 1.2, y: .2, z: Math.sin(a) * 1.2, sx: .42, sy: .2, sz: .35 };
  }), impactGroup, 'landing-shock-puffs');

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 9, 24),
    new THREE.Vector3(-5, 13, 9),
    new THREE.Vector3(6, 15, -8),
    new THREE.Vector3(-4, 13, -28),
    new THREE.Vector3(7, 12, -50),
    new THREE.Vector3(-3, 9, -32),
    new THREE.Vector3(0, .65, 5)
  ]);
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  let started = false, landed = false, disposed = false, impactElapsed = 0, heroVisual = null;

  return {
    mood,
    setCharacterModel(slotKey, model) {
      if (!CHARACTER_MODEL_MANIFEST[slotKey] || !model?.isObject3D) return false;
      registeredModels.set(slotKey, model);
      if (slotKey === 'wukong') {
        if (heroVisual && heroVisual !== model) { hero.remove(heroVisual); }
        if (model.parent !== hero) hero.add(model);
        heroVisual = model;
      }
      return true;
    },
    getCharacterModel(slotKey) { return registeredModels.get(slotKey) || null; },
    start() {
      started = true;
      landed = false;
      impactElapsed = 0;
      root.visible = true;
      platform.visible = false;
      rideCloud.visible = true;
    },
    update(progress, elapsed = 0) {
      if (disposed) return;
      if (started) {
        const p = THREE.MathUtils.clamp(progress, 0, 1);
        curve.getPointAt(p, point);
        curve.getTangentAt(p, tangent).normalize();
        hero.position.copy(point);
        hero.lookAt(offset.copy(point).add(tangent));
        rideCloud.position.copy(point);
        rideCloud.position.y -= .38 + Math.sin(elapsed * 3.5) * .045;
        rideCloud.rotation.y = Math.atan2(tangent.x, tangent.z);
        rideCloud.rotation.z = Math.sin(elapsed * 1.8) * .025;
        lookTarget.copy(point).addScaledVector(tangent, 11);
        camera.position.copy(point).addScaledVector(tangent, -8).add(offset.set(0, 2.8, 0));
        camera.lookAt(lookTarget);
        camera.fov = THREE.MathUtils.lerp(56, 63, Math.min(1, p * 1.3));
        camera.updateProjectionMatrix();
        mood.update(elapsed);
        if (watcher) watcher.rotation.y = Math.sin(elapsed * .25) * .08;
        return;
      }
      if (landed) {
        impactElapsed += .016;
        const k = Math.min(1, impactElapsed / 1.1);
        impactRing.scale.setScalar(.4 + k * 6.5);
        impactRing.material.opacity = 1 - k;
        impactRing.material.transparent = true;
        impactGroup.visible = k < 1;
        impactPuffs.material.opacity = 1 - k;
        impactPuffs.material.transparent = true;
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6;
          const radius = 1.2 + k * 4.2;
          dummy.position.set(Math.cos(a) * radius, .2 + Math.sin(k * Math.PI) * 1.2, Math.sin(a) * radius);
          dummy.scale.set(.42 + k * .5, .2 + k * .2, .35 + k * .4);
          dummy.updateMatrix();
          impactPuffs.setMatrixAt(i, dummy.matrix);
        }
        impactPuffs.instanceMatrix.needsUpdate = true;
        return;
      }
      mood.update(elapsed);
    },
    land() {
      if (disposed || landed) return;
      landed = true;
      started = false;
      impactElapsed = 0;
      impactGroup.position.set(0, 0, 5);
      impactGroup.visible = true;
      impactRing.scale.setScalar(.4);
      impactRing.material.opacity = 1;
      impactPuffs.material.opacity = 1;
      platform.visible = true;
      rideCloud.visible = false;
      hero.position.set(0, 0, 5);
      hero.rotation.set(0, Math.PI, 0);
      camera.position.set(0, 8.6, 17.5);
      camera.lookAt(0, 1, -3);
      camera.fov = 54;
      camera.updateProjectionMatrix();
    },
    setMood(name, intensity) { mood.setMood(name, intensity); },
    updateMood(elapsed = 0) { mood.update(elapsed); },
    dispose() {
      if (disposed) return;
      disposed = true;
      scene.remove(root);
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
      root.clear();
    }
  };
}
