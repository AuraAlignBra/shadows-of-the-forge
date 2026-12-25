// SHADOWS world runtime: deterministic, renderer-light mountain corridor and shrine landmarks.
// Geometry is generated once; the frame update only animates existing cloud groups.
export function createWorldRuntime(THREE, scene, { mobile = false } = {}) {
  const root = new THREE.Group();
  root.name = 'shadows-world-runtime';
  scene.add(root);
  const mat = (color, roughness = 0.92, metalness = 0.02) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const rockMat = [mat(0x303b3d), mat(0x3c4644), mat(0x4a4a43)];
  const pineMat = mat(0x182c2a);
  const trunkMat = mat(0x514033);
  const jadeMat = mat(0x6f9e91, 0.34, 0.38);
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd5a45b, roughness: 0.3, metalness: 0.72,
    emissive: 0x3d2108, emissiveIntensity: 0.35
  });
  const pathMat = new THREE.MeshStandardMaterial({
    color: 0x766b5a, roughness: 0.96, vertexColors: true
  });

  // Sculpt a broad valley floor. The existing combat arena remains the playable
  // centre; the raised shoulders frame the route without blocking the camera.
  const divisions = mobile ? 32 : 56;
  const width = 76, depth = 104;
  const vertices = [], colors = [], indices = [];
  for (let iz = 0; iz <= divisions; iz++) {
    const z = 22 - (iz / divisions) * depth;
    for (let ix = 0; ix <= divisions; ix++) {
      const x = -width / 2 + (ix / divisions) * width;
      const shoulder = Math.max(0, Math.abs(x) - 10) / 28;
      const ridge = shoulder * shoulder * (2.2 + 1.3 * Math.sin(z * 0.12 + x * 0.08));
      const undulation = Math.sin(x * 0.31 + z * 0.17) * 0.16 + Math.cos(z * 0.24 - x * 0.11) * 0.12;
      const y = Math.max(-0.28, ridge + undulation - 0.16);
      vertices.push(x, y, z);
      const shade = 0.78 + Math.min(0.18, shoulder * 0.15);
      colors.push(0.39 * shade, 0.38 * shade, 0.33 * shade);
      if (ix < divisions && iz < divisions) {
        const a = iz * (divisions + 1) + ix;
        const b = a + divisions + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.setIndex(indices);
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, pathMat);
  terrain.name = 'sculpted-karst-valley-floor';
  terrain.receiveShadow = !mobile;
  root.add(terrain);

  // Layered karst spires use a small shared geometry set and one material per mesh.
  const spireGeo = new THREE.ConeGeometry(1, 1, mobile ? 5 : 7, 3);
  const spireCount = mobile ? 18 : 30;
  for (let i = 0; i < spireCount; i++) {
    const side = i % 2 ? 1 : -1;
    const lane = Math.floor(i / 2);
    const z = 16 - lane * (mobile ? 5.5 : 4.8);
    const h = 12 + (lane % 5) * 4.5 + (i % 3) * 1.6;
    const radius = 2.6 + (lane % 3) * 0.8;
    const spire = new THREE.Mesh(spireGeo, rockMat[i % rockMat.length]);
    spire.name = 'karst-limestone-spire';
    spire.position.set(side * (16 + (lane % 4) * 5), h * 0.46 - 0.5, z - (lane % 3) * 2);
    spire.scale.set(radius, h, radius * (0.78 + (lane % 2) * 0.18));
    spire.rotation.z = side * (0.05 + (lane % 3) * 0.035);
    spire.castShadow = !mobile;
    spire.receiveShadow = !mobile;
    root.add(spire);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.08, h * 0.42, mobile ? 5 : 7), rockMat[(i + 1) % rockMat.length]);
    crown.position.set(spire.position.x - side * 0.35, h * 0.84 - 0.5, spire.position.z);
    crown.scale.z = 0.84;
    crown.rotation.z = side * 0.08;
    root.add(crown);
  }

  // Instanced pine forest: low draw-call count, deterministic placement, no per-frame allocations.
  const pineCount = mobile ? 74 : 150;
  const trunkGeo = new THREE.CylinderGeometry(0.09, 0.14, 1.15, 5);
  const crownGeo = new THREE.ConeGeometry(0.82, 2.7, mobile ? 5 : 6, 2);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
  const crowns = new THREE.InstancedMesh(crownGeo, pineMat, pineCount);
  const dummy = new THREE.Object3D();
  let placed = 0;
  for (let i = 0; i < pineCount; i++) {
    const side = i % 2 ? 1 : -1;
    const lane = Math.floor(i / 2);
    const z = 19 - ((lane * 7.37) % 86);
    const x = side * (11.5 + ((lane * 5.13) % 15));
    const scale = 0.72 + ((lane * 17) % 9) * 0.075;
    dummy.position.set(x, 0.55 * scale, z);
    dummy.scale.setScalar(scale);
    dummy.rotation.y = (lane * 1.71) % 6.28;
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    dummy.position.y = 1.7 * scale;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    crowns.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  trunks.count = placed;
  crowns.count = placed;
  trunks.name = 'instanced-gnarled-pine-trunks';
  crowns.name = 'instanced-gnarled-pine-canopies';
  trunks.castShadow = crowns.castShadow = !mobile;
  root.add(trunks, crowns);

  // Cloud banks sit behind the ridgeline; mobile uses fewer, larger silhouettes.
  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0x9eaaa6, transparent: true, opacity: 0.19, depthWrite: false });
  const cloudGeo = new THREE.SphereGeometry(1, mobile ? 7 : 9, 6);
  const cloudCount = mobile ? 4 : 8;
  for (let i = 0; i < cloudCount; i++) {
    const cloud = new THREE.Group();
    cloud.name = 'cloud-bank-atmosphere';
    const lobes = mobile ? 2 : 3;
    for (let j = 0; j < lobes; j++) {
      const lobe = new THREE.Mesh(cloudGeo, cloudMat);
      lobe.position.set((j - (lobes - 1) / 2) * 1.6, (j % 2) * 0.35, 0);
      lobe.scale.set(2.2, 0.75 + (j % 2) * 0.2, 1.05);
      cloud.add(lobe);
    }
    cloud.position.set((i % 2 ? 1 : -1) * (23 + (i % 3) * 5), 12 + (i % 3) * 3, -16 - Math.floor(i / 2) * 17);
    cloud.userData.drift = (i % 2 ? 1 : -1) * (0.12 + (i % 3) * 0.025);
    clouds.push(cloud);
    root.add(cloud);
  }

  function makeShrine(x, z, name, kind) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 0.32, 8), rockMat[1]);
    base.position.y = 0.16;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.6, 8), jadeMat);
    pillar.position.y = 1.05;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 8, 24), goldMat);
    crown.position.y = 1.95;
    crown.rotation.x = Math.PI / 2;
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), goldMat);
    flame.position.y = 2.1;
    group.add(base, pillar, crown, flame);
    root.add(group);
    return { name, kind, group, position: group.position, used: false };
  }

  function makeEssence(x, z, name) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, 0, z);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.22, 7), rockMat[1]);
    pedestal.position.y = 0.11;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.055, 7, 20), goldMat);
    ring.position.y = 0.42;
    ring.rotation.x = Math.PI / 2;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 1), jadeMat);
    crystal.position.y = 0.78;
    crystal.name = 'floating-jade-essence';
    group.add(pedestal, ring, crystal);
    root.add(group);
    return { name, kind: 'essence', group, position: group.position, crystal, used: false };
  }

  const points = [
    makeShrine(-7.5, 3.5, 'Ashen Waystone', 'shrine'),
    makeEssence(0, -8, 'Amber Essence'),
    makeEssence(-4.5, -17, 'Jade Essence'),
    makeShrine(8.5, -24, 'Cloudbreak Cache', 'cache'),
    makeEssence(5, -32, 'Cloud Pearl'),
    makeShrine(-8, -43, 'Old Pilgrim Shrine', 'shrine'),
    makeEssence(2.5, -48, 'Mountain Heart'),
    makeEssence(-3, -56, 'Peak Ember')
  ];
  const pointByName = new Map(points.map(point => [point.name, point]));
  let worldClock = 0;
  let currentBiome = 'ASHEN MOUNTAIN PASS';
  function update(dt) {
    worldClock += Math.min(0.05, Math.max(0, dt || 0));
    for (let i = 0; i < clouds.length; i++) {
      const cloud = clouds[i];
      cloud.position.x += cloud.userData.drift * dt;
      if (cloud.position.x > 37) cloud.position.x = -37;
      if (cloud.position.x < -37) cloud.position.x = 37;
    }
    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      if (point.kind === 'shrine') point.group.children[3].rotation.y = worldClock * 0.8;
      else if (point.kind === 'essence') point.crystal.rotation.y = worldClock * 1.1;
    }
  }
  function nearest(position, maxDistance = 3.2) {
    let found = null, best = maxDistance * maxDistance;
    for (const point of points) {
      if (point.used) continue;
      const dx = point.position.x - position.x, dz = point.position.z - position.z;
      const distance = dx * dx + dz * dz;
      if (distance < best) { best = distance; found = point; }
    }
    return found;
  }
  function markUsed(name) {
    const point = pointByName.get(name);
    if (!point) return false;
    point.used = true;
    point.group.scale.setScalar(1.12);
    return true;
  }
  function interact(position) {
    const point = nearest(position);
    if (!point) return null;
    markUsed(point.name);
    return point;
  }
  function biomeAt(z) {
    if (z > -9) return 'ASHEN MOUNTAIN PASS';
    if (z > -32) return 'CLOUDPINE FOREST';
    if (z > -58) return 'JADE TEMPLE APPROACH';
    return 'THE WATCHING PEAKS';
  }
  function dispose() {
    root.traverse(object => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) material?.dispose?.();
      }
    });
    scene.remove(root);
  }
  return { root, points, pointByName, update, nearest, interact, markUsed, biomeAt, dispose };
}
