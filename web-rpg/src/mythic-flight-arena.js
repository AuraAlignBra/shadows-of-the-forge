import * as THREE from 'three';
import { DEITY_REGISTRY, createDeityMoodController } from './deity-registry.js';
import { CHARACTER_MODEL_MANIFEST } from './model-manifest.js';

export function createMythicFlightArena({ scene, camera, hero, watcher, watcherLight } = {}) {
  if (!scene || !camera || !hero) throw new TypeError('Mythic flight requires scene, camera and hero rig');
  const root = new THREE.Group();
  root.name = 'celestial-mountains-cloud-realm';
  const owned = [];
  const entries = [];
  const registeredModels = new Map();
  const add = (geometry, material, parent = root) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    owned.push({ geometry, material });
    return mesh;
  };
  const standard = (color, roughness = .85, metalness = .05, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const jade = standard('#203d38', .92);
  const pineDark = standard('#142d2b', .96);
  const pineLight = standard('#31534a', .94);
  const bark = standard('#49352b', .96);
  const rock = standard('#3d4650', .96);
  const snow = standard('#d6e2e2', .9);
  const gold = standard('#bd9659', .34, .76);
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#e6edf0', roughness: 1, transparent: true, opacity: .88 });
  cloudMat.onBeforeCompile = shader => { shader.uniforms.uCloudTime = { value: 0 }; cloudMat.userData.shader = shader; shader.vertexShader = 'uniform float uCloudTime;\\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\\ntransformed += normal * (sin(position.x * 3.7 + uCloudTime * 1.8) + cos(position.z * 4.3 - uCloudTime * 1.2)) * 0.026;'); };
  const cloudShade = new THREE.MeshStandardMaterial({ color: '#aabec9', roughness: 1, transparent: true, opacity: .5 });
  const mistMat = new THREE.MeshBasicMaterial({ color: '#b9d0d7', transparent: true, opacity: .11, depthWrite: false });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#e7d5a9', transparent: true, opacity: .12, side: THREE.DoubleSide, depthWrite: false });

  // Layered Chinese mountain ranges: distant silhouettes, nearer cliffs and snow-lit crowns.
  const mountainGroups = new THREE.Group();
  mountainGroups.name = 'layered-jade-mountain-ranges';
  root.add(mountainGroups);
  for (let layer = 0; layer < 3; layer++) {
    const count = 13 + layer * 3;
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * (layer === 0 ? 17 : layer === 1 ? 13 : 10);
      const z = -58 - layer * 30 + Math.sin(i * 1.7 + layer) * 10;
      const height = (layer === 0 ? 32 : layer === 1 ? 25 : 19) + (Math.sin(i * 2.1) + 1) * 9;
      const radius = height * (layer === 0 ? .34 : .43);
      const mountainMat = layer === 0 ? standard('#263941', 1) : layer === 1 ? jade : rock;
      const peakGeometry = new THREE.ConeGeometry(radius, height, 9, 8);
      const peakPositions = peakGeometry.attributes.position;
      for (let vertex = 0; vertex < peakPositions.count; vertex++) {
        const vx = peakPositions.getX(vertex), vy = peakPositions.getY(vertex), vz = peakPositions.getZ(vertex);
        const taper = Math.max(0, 1 - Math.abs(vy) / (height * .52));
        const ridge = Math.sin(vx * .31 + i * 1.7) * Math.cos(vz * .27 - layer) * radius * .075;
        const crag = Math.sin((vx + vz) * .62 + i) * radius * .035;
        peakPositions.setXYZ(vertex, vx + ridge * taper, vy + crag * taper, vz - ridge * taper * .7);
      }
      peakGeometry.computeVertexNormals();
      const peak = add(peakGeometry, mountainMat, mountainGroups);
      peak.position.set(x, height * .42 - layer * 1.5, z);
      peak.rotation.y = i * .71;
      peak.rotation.z = Math.sin(i * 2.3) * .08;
      if (i % 2 === 0) {
        const cap = add(new THREE.ConeGeometry(radius * .38, height * .27, 7, 1), snow, mountainGroups);
        cap.position.set(x - radius * .04, height * .79 - layer * 1.5, z + .05);
        cap.rotation.y = peak.rotation.y;
      }
      // Hanging cliff shelves and narrow waterfalls.
      if (layer > 0 && i % 3 === 0) {
        const shelf = add(new THREE.BoxGeometry(radius * 1.05, 1.3, radius * .55), rock, mountainGroups);
        shelf.position.set(x + radius * .12, height * .17, z + radius * .22);
        const fall = add(new THREE.PlaneGeometry(.7, height * .36), new THREE.MeshBasicMaterial({ color: '#91c4ce', transparent: true, opacity: .28, side: THREE.DoubleSide }), mountainGroups);
        fall.position.set(x + radius * .15, height * .02, z + radius * .5);
        fall.rotation.y = Math.PI * .08;
      }
    }
  }

  // Distinctive tiered Chinese pines with crooked trunks and horizontal cloud-like boughs.
  const trees = new THREE.Group();
  trees.name = 'ancient-chinese-pine-forest';
  root.add(trees);
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? -1 : 1;
    const z = -10 - (i % 26) * 3.15;
    const x = side * (10 + (i % 5) * 2.1);
    const height = 5.8 + (i % 4) * 1.1;
    const lean = side * (.5 + (i % 3) * .18);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, -1, z),
      new THREE.Vector3(x + lean * .18, height * .24 - 1, z + .12),
      new THREE.Vector3(x + lean * .62, height * .58 - 1, z - .08),
      new THREE.Vector3(x + lean, height - 1, z)
    ]);
    const trunk = add(new THREE.TubeGeometry(trunkCurve, 9, .22 + (i % 3) * .035, 6, false), bark, trees);
    for (let tier = 0; tier < 3; tier++) {
      const y = height * (.38 + tier * .17);
      const spread = (1.9 - tier * .29) * (i % 3 === 0 ? 1.12 : 1);
      for (let branch = 0; branch < 4; branch++) {
        const a = branch * Math.PI * 2 / 4 + tier * .48;
        const limb = add(new THREE.CylinderGeometry(.025, .075, spread * 1.25, 5), bark, trees);
        limb.position.set(x + Math.cos(a) * spread * .36, y - .16, z + Math.sin(a) * spread * .36);
        limb.rotation.z = Math.PI / 2 - a;
        limb.rotation.x = a * .16;
        limb.castShadow = false;
        const canopy = add(new THREE.CylinderGeometry(spread * .25, spread, .48 + tier * .035, 9, 1), tier % 2 ? pineDark : pineLight, trees);
        canopy.scale.set(1.12, 1, .88);
        canopy.rotation.z = side * .045;
        canopy.position.set(x + Math.cos(a) * spread * .66, y + .02, z + Math.sin(a) * spread * .66);
        canopy.castShadow = false;
        canopy.receiveShadow = false;
      }
    }
  }

  // Floating cloud sea and suspended islands create depth beneath the flight path.
  const cloudSea = new THREE.Group();
  cloudSea.name = 'cloud-sea';
  root.add(cloudSea);
  for (let i = 0; i < 48; i++) {
    const x = (i % 8 - 3.5) * 12 + Math.sin(i * 1.4) * 3;
    const z = -18 - Math.floor(i / 8) * 17 + Math.cos(i * .9) * 4;
    const y = -5 + Math.sin(i * 2.2) * 1.8;
    const puff = add(new THREE.SphereGeometry(1, 10, 7), i % 3 ? cloudMat : cloudShade, cloudSea);
    puff.position.set(x, y, z);
    puff.scale.set(5 + (i % 3), 1.1 + (i % 2) * .6, 4 + (i % 4));
    puff.castShadow = false;
    puff.receiveShadow = false;
  }

  // Cloud arena: floating stone island wrapped in rolling cloud banks and a gold boundary.
  const platform = new THREE.Group();
  platform.name = 'arena';
  platform.position.set(0, -.45, -11);
  root.add(platform);
  const arenaVisual = new THREE.Group();
  arenaVisual.name = 'floating-cloud-arena';
  platform.add(arenaVisual);
  const island = add(new THREE.CylinderGeometry(19, 12.5, 5.2, 48, 4), rock, platform);
  island.position.y = -2.5;
  const underside = add(new THREE.ConeGeometry(12.5, 10, 32, 2), jade, platform);
  underside.position.y = -9;
  const top = add(new THREE.CylinderGeometry(18.6, 18.9, .75, 64), standard('#777d79', .92), platform);
  top.position.y = .1;
  const inner = add(new THREE.CylinderGeometry(10.8, 11.2, .13, 64), standard('#313d3b', .58, .3), platform);
  inner.position.y = .54;
  const outerRing = add(new THREE.TorusGeometry(17.9, .16, 12, 96), gold, platform);
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = .56;
  const innerRing = add(new THREE.TorusGeometry(10.8, .085, 10, 80), gold, platform);
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = .64;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const pillar = add(new THREE.CylinderGeometry(.28, .42, 3.8, 8), jade, platform);
    pillar.position.set(Math.cos(a) * 15.3, 1.9, Math.sin(a) * 15.3);
    const cap = add(new THREE.BoxGeometry(.95, .22, .95), gold, platform);
    cap.position.set(pillar.position.x, 3.86, pillar.position.z);
  }
  for (let i = 0; i < 34; i++) {
    const a = i * 2.399;
    const puff = add(new THREE.SphereGeometry(1, 10, 7), i % 4 ? cloudMat : cloudShade, platform);
    puff.position.set(Math.cos(a) * (17.3 + (i % 3) * .7), -1.1 + Math.sin(i * 1.3) * .5, Math.sin(a) * (17.3 + (i % 3) * .7));
    puff.scale.set(3.2 + (i % 3), 1.1, 2.6 + (i % 4));
    puff.castShadow = false;
    puff.receiveShadow = false;
  }
  const altar = add(new THREE.CylinderGeometry(2.8, 3.6, .75, 16), standard('#262b2c', .55, .4), platform);
  altar.position.set(0, .72, -4.4);
  const altarRing = add(new THREE.TorusGeometry(2.5, .09, 10, 80), gold, platform);
  altarRing.rotation.x = Math.PI / 2;
  altarRing.position.set(0, 1.14, -4.4);

  // Small drifting cloud mount under Wukong: the hero is visibly riding it, never suspended unsupported.
  const rideCloud = new THREE.Group();
  rideCloud.name = 'cloudMount';
  root.add(rideCloud);
  const cloudMountVisual = new THREE.Group();
  cloudMountVisual.name = 'wukong-flying-cloud-mount';
  rideCloud.add(cloudMountVisual);
  for (let i = 0; i < 13; i++) {
    const a = i * Math.PI * 2 / 13;
    const puffGeometry = new THREE.IcosahedronGeometry(1, 2);
    const vertices = puffGeometry.attributes.position;
    for (let v = 0; v < vertices.count; v++) {
      const n = 1 + .055 * Math.sin(vertices.getX(v) * 8 + i) * Math.cos(vertices.getZ(v) * 7 - i);
      vertices.setXYZ(v, vertices.getX(v) * n, vertices.getY(v) * n, vertices.getZ(v) * n);
    }
    puffGeometry.computeVertexNormals();
    const puff = add(puffGeometry, i % 4 ? cloudMat : cloudShade, rideCloud);
    puff.position.set(Math.cos(a) * .7, Math.sin(i * 1.7) * .1, Math.sin(a) * .42);
    puff.scale.set(.58 + (i % 3) * .13, .34 + (i % 2) * .08, .47);
  }
  const cloudCore = add(new THREE.IcosahedronGeometry(1, 3), cloudMat, rideCloud);
  cloudCore.scale.set(1.12, .38, .76);
  const cloudGlow = add(new THREE.TorusGeometry(.9, .035, 8, 40), glowMat, rideCloud);
  cloudGlow.rotation.x = Math.PI / 2;
  cloudGlow.position.y = -.1;

  DEITY_REGISTRY.forEach((deity, index) => {
    const peak = new THREE.Group();
    peak.position.set((index - 1.5) * 18, 13 + (deity.peak.y - 56) * .1, -75 - index * 5);
    peak.scale.setScalar(deity.peak.scale * .5);
    root.add(peak);
    const stone = standard('#171d23', .9, .18);
    const crownMat = standard('#282a32', .65, .2, { emissive: deity.palette.primary, emissiveIntensity: .22 });
    const eyes = standard(deity.palette.primary, .3, .1, { emissive: deity.palette.primary, emissiveIntensity: .7 });
    const pillar = add(new THREE.CylinderGeometry(3.5, 6, 18, 8), stone, peak);
    pillar.position.y = 8;
    const crown = add(new THREE.OctahedronGeometry(4, 1), crownMat, peak);
    crown.position.y = 20;
    for (const side of [-1, 1]) {
      const eye = add(new THREE.SphereGeometry(.55, 10, 8), eyes, peak);
      eye.position.set(side * 1.2, 20, 3.2);
    }
    entries.push({ eyeMat: eyes, cone: null, coneMat: null, baseLight: 1, phase: index });
  });
  const watcherEyes = watcher ? watcher.children.filter(o => o.isMesh && o.geometry?.type === 'SphereGeometry' && Math.abs(o.position.y - 1) < .01) : [];
  const watcherCones = watcher?.children.find(o => o.isGroup && o.children.length === 2)?.children || [];
  const watcherEntries = watcherEyes.map((eye, i) => ({ eyeMat: eye.material, cone: watcherCones[i], coneMat: watcherCones[i]?.material }));
  if (watcherLight) watcherEntries.push({ light: watcherLight, baseLight: 75 });
  const mood = createDeityMoodController([...entries, ...watcherEntries]);
  scene.add(root);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 9, 24),
    new THREE.Vector3(-5, 13, 9),
    new THREE.Vector3(6, 11, -8),
    new THREE.Vector3(-4, 7, -18),
    new THREE.Vector3(0, .65, 5)
  ]);
  const point = new THREE.Vector3(), tangent = new THREE.Vector3(), lookTarget = new THREE.Vector3();
  let started = false, landed = false, disposed = false, flightElapsed = 0, heroVisual = null;
  const mountPuffs = rideCloud.children.filter(o => o.isMesh).map(mesh => ({ mesh, base: mesh.scale.clone() }));
  const mistLayers = [];
  for (let i = 0; i < 9; i++) {
    const mist = add(new THREE.PlaneGeometry(34 + i * 2, 8 + (i % 3) * 2), mistMat, root);
    mist.position.set((i % 2 ? -1 : 1) * (12 + (i % 3) * 5), 1 + (i % 4) * 2.2, -42 + i * 8);
    mist.rotation.y = (i % 2 ? -.18 : .18);
    mistLayers.push(mist);
  }
  const impactGroup = new THREE.Group();
  impactGroup.name = 'landing-cloud-burst';
  impactGroup.visible = false;
  root.add(impactGroup);
  const impactRing = add(new THREE.TorusGeometry(1, .11, 10, 72), gold, impactGroup);
  impactRing.rotation.x = Math.PI / 2;
  impactRing.position.y = .13;
  const impactPuffs = [];
  for (let i = 0; i < 16; i++) {
    const puffMat = new THREE.MeshStandardMaterial({ color: i % 3 ? '#e6edf0' : '#aabec9', roughness: 1, transparent: true, opacity: 1 });
    const puff = add(new THREE.SphereGeometry(1, 9, 7), puffMat, impactGroup);
    puff.position.set(Math.cos(i * Math.PI / 8) * 1.2, .18 + (i % 4) * .08, Math.sin(i * Math.PI / 8) * 1.2);
    puff.scale.set(.5, .22, .42);
    impactPuffs.push(puff);
  }
  let impactElapsed = 0;

  const disposeVisual = object => object?.traverse?.(node => {
    if (node.isMesh) {
      node.geometry?.dispose?.();
      (Array.isArray(node.material) ? node.material : [node.material]).filter(Boolean).forEach(m => m.dispose?.());
    }
  });
  const setCharacterModel = (slotKey, model) => {
    if (!CHARACTER_MODEL_MANIFEST[slotKey] || !model?.isObject3D) return false;
    registeredModels.set(slotKey, model);
    if (slotKey === 'wukong') {
      if (heroVisual && heroVisual !== model) { hero.remove(heroVisual); disposeVisual(heroVisual); }
      if (model.parent !== hero) hero.add(model);
      heroVisual = model;
    }
    return true;
  };

  return {
    mood,
    setCharacterModel,
    getCharacterModel(slotKey) { return registeredModels.get(slotKey) || null; },
    start() { started = true; landed = false; flightElapsed = 0; root.visible = true; platform.visible = false; rideCloud.visible = true; },
    update(progress, elapsed = 0) {
      if (disposed) return;
      const cloudShader = cloudMat.userData.shader;
      if (cloudShader) cloudShader.uniforms.uCloudTime.value = elapsed;
      for (let i = 0; i < mistLayers.length; i++) {
        mistLayers[i].position.x += Math.sin(elapsed * .12 + i) * .002;
        mistLayers[i].material.opacity = .075 + (Math.sin(elapsed * .32 + i * .7) + 1) * .025;
      }
      if (landed) {
        impactElapsed += .016;
        const k = Math.min(1, impactElapsed / 1.25);
        impactRing.scale.setScalar(.4 + k * 7.5);
        impactRing.material.opacity = 1 - k;
        impactRing.material.transparent = true;
        impactPuffs.forEach((puff, i) => {
          const a = i * Math.PI / 8;
          puff.position.x = Math.cos(a) * (1.2 + k * 4.8);
          puff.position.z = Math.sin(a) * (1.2 + k * 4.8);
          puff.position.y = .18 + Math.sin(k * Math.PI) * (1.3 + (i % 3) * .25);
          puff.scale.setScalar(.45 + Math.sin(k * Math.PI) * .7);
          puff.material.opacity = 1 - k;
          puff.material.transparent = true;
        });
        impactGroup.visible = k < 1;
        return;
      }
      if (!started) return;
      const p = THREE.MathUtils.clamp(progress, 0, 1);
      flightElapsed = elapsed;
      curve.getPointAt(p, point);
      curve.getTangentAt(p, tangent).normalize();
      hero.position.copy(point);
      hero.lookAt(point.clone().add(tangent));
      rideCloud.position.copy(point).add(new THREE.Vector3(0, -.35 + Math.sin(elapsed * 4) * .07, 0));
      rideCloud.rotation.y = Math.atan2(tangent.x, tangent.z);
      rideCloud.rotation.z = Math.sin(elapsed * 2.1) * .035;
      mountPuffs.forEach(({ mesh, base }, i) => {
        const pulse = 1 + Math.sin(elapsed * 3.8 + i * .8) * .045;
        mesh.scale.set(base.x * pulse, base.y * pulse, base.z * pulse);
        mesh.rotation.z = Math.sin(elapsed * 2.4 + i) * .035;
      });
      lookTarget.copy(point).addScaledVector(tangent, 12);
      camera.position.copy(point).addScaledVector(tangent, -8.5).add(new THREE.Vector3(0, 3.1, 0));
      camera.lookAt(lookTarget);
      camera.fov = THREE.MathUtils.lerp(57, 66, Math.min(1, p * 1.5));
      camera.updateProjectionMatrix();
      mood.update(elapsed);
      if (watcher) watcher.rotation.y = Math.sin(elapsed * .3) * .1;
      if (watcherLight) watcherLight.intensity = 70 + Math.sin(elapsed * 2) * 18;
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
      impactPuffs.forEach(p => { p.material.opacity = 1; p.scale.set(.5, .22, .42); });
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
      for (const item of owned) {
        item.geometry.dispose();
        if (Array.isArray(item.material)) item.material.forEach(m => m.dispose());
        else item.material.dispose();
      }
      root.clear();
    }
  };
}
