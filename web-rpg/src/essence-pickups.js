import * as THREE from 'three';

export function createEssencePickups(scene, capacity = 40) {
  if (!scene) throw new TypeError('Essence pickups require a Three.js scene');
  const root = new THREE.Group();
  root.name = 'earned-essence-pickups';
  scene.add(root);

  const orbGeometry = new THREE.IcosahedronGeometry(.38, 1);
  const ringGeometry = new THREE.TorusGeometry(.55, .035, 6, 20);
  const orbMaterial = new THREE.MeshStandardMaterial({
    color: '#e7bd72', emissive: '#c86c27', emissiveIntensity: 1.8,
    metalness: .22, roughness: .24
  });
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: '#f7dba0', transparent: true, opacity: .86, depthWrite: false
  });
  const orbMesh = new THREE.InstancedMesh(orbGeometry, orbMaterial, capacity);
  const ringMesh = new THREE.InstancedMesh(ringGeometry, ringMaterial, capacity);
  orbMesh.name = 'instanced-essence-orbs';
  ringMesh.name = 'instanced-essence-rings';
  orbMesh.frustumCulled = false;
  ringMesh.frustumCulled = false;
  root.add(orbMesh, ringMesh);

  const records = Array.from({ length: capacity }, () => ({
    x: 0, y: 0, z: 0, phase: 0, value: 0, alive: false
  }));
  const dummy = new THREE.Object3D();
  const playerProbe = new THREE.Vector3();
  let disposed = false;

  function writeInstance(index, record, elapsed) {
    dummy.position.set(record.x, record.y + Math.sin(record.phase + elapsed) * .14, record.z);
    dummy.rotation.set(0, record.phase + elapsed, 0);
    dummy.scale.setScalar(record.alive ? 1 : 0);
    dummy.updateMatrix();
    orbMesh.setMatrixAt(index, dummy.matrix);

    dummy.position.y -= .08;
    dummy.rotation.set(Math.PI / 2, 0, record.phase + elapsed);
    dummy.scale.setScalar(record.alive ? .8 : 0);
    dummy.updateMatrix();
    ringMesh.setMatrixAt(index, dummy.matrix);
  }

  return {
    drop(position, amount = 1) {
      if (disposed || !position) return 0;
      let created = 0;
      for (let n = 0; n < Math.max(0, Math.floor(amount)); n++) {
        const index = records.findIndex(record => !record.alive);
        if (index < 0) break;
        const record = records[index];
        record.x = position.x + (n - (amount - 1) / 2) * .72;
        record.y = .9;
        record.z = position.z;
        record.phase = (index * 1.71) % (Math.PI * 2);
        record.value = 1;
        record.alive = true;
        writeInstance(index, record, 0);
        created++;
      }
      orbMesh.instanceMatrix.needsUpdate = true;
      ringMesh.instanceMatrix.needsUpdate = true;
      return created;
    },
    update(dt, playerPosition, elapsed = 0) {
      if (disposed) return 0;
      let collected = 0;
      if (playerPosition) playerProbe.copy(playerPosition);
      for (let i = 0; i < records.length; i++) {
        const record = records[i];
        if (!record.alive) continue;
        record.phase += Math.max(0, dt) * 2.1;
        writeInstance(i, record, elapsed * .08);
        const dx = record.x - playerProbe.x;
        const dy = record.y - playerProbe.y;
        const dz = record.z - playerProbe.z;
        if (playerPosition && dx * dx + dy * dy + dz * dz < 5.2) {
          record.alive = false;
          record.value = 0;
          writeInstance(i, record, elapsed * .08);
          collected++;
        }
      }
      orbMesh.instanceMatrix.needsUpdate = true;
      ringMesh.instanceMatrix.needsUpdate = true;
      return collected;
    },
    getState() { return records.filter(record => record.alive).map(record => ({ x: record.x, y: record.y, z: record.z, value: record.value })); },
    dispose() {
      if (disposed) return;
      disposed = true;
      scene.remove(root);
      orbGeometry.dispose();
      ringGeometry.dispose();
      orbMaterial.dispose();
      ringMaterial.dispose();
      root.clear();
    }
  };
}
