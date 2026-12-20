import * as THREE from 'three';

const material = (color, roughness = .7, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const M = {
  fur: material('#705139', .9, .02),
  furLight: material('#94704b', .86, .02),
  furDark: material('#38271f', .94, 0),
  jade: material('#315b54', .3, .72),
  leather: material('#33231f', .88, .02),
  ivory: material('#e2c99a', .46, .04),
  goldBright: material('#f0c56d', .22, .9),
  skin: material('#a87959', .72, .02),
  skinDark: material('#694735', .78, .01),
  armor: material('#24252a', .48, .62),
  armorEdge: material('#454047', .42, .68),
  gold: material('#d0a04c', .28, .86),
  goldDark: material('#86602b', .36, .78),
  crimson: material('#76251f', .72, .08),
  cloth: material('#3b2421', .88, .02),
  eye: new THREE.MeshStandardMaterial({ color: '#f4b34c', emissive: '#a94a16', emissiveIntensity: .75, roughness: .25 }),
};

function part(parent, geometry, mat, position, rotation = [0, 0, 0], scale = [1, 1, 1], name = '') {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.scale.set(...scale);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const sphere = (parent, mat, pos, scale, name) =>
  part(parent, new THREE.SphereGeometry(1, 20, 14), mat, pos, [0, 0, 0], scale, name);

/** Stylized, articulated Sun Wukong fallback. Root origin is at the soles. */
export function createWukongCharacter() {
  const root = new THREE.Group();
  root.name = 'sun-wukong-hero-rig';
  root.userData.character = 'sun-wukong';
  root.userData.design = 'bronze scale-mail, crimson sash, circlet, fur, tail, Ruyi staff grip';

  // Lower body and layered scale-mail tassets.
  const pelvis = new THREE.Group();
  pelvis.name = 'wukong-pelvis';
  pelvis.position.y = .91;
  root.add(pelvis);
  part(pelvis, new THREE.SphereGeometry(1, 24, 18), M.armor, [0, 0, 0], [0, 0, 0], [.225, .16, .205], 'waist-armor');
  part(pelvis, new THREE.TorusGeometry(.218, .035, 10, 28), M.gold, [0, .08, 0], [Math.PI / 2, 0, 0], [1, 1, .9], 'belt-gold-rim');
  part(pelvis, new THREE.BoxGeometry(.17, .13, .075), M.gold, [0, -.01, .205], [0, 0, 0], [1, 1, .6], 'dragon-buckle');
  sphere(pelvis, M.crimson, [0, -.015, .248], [.035, .035, .018], 'buckle-gem');

  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const tasset = new THREE.Group();
    tasset.position.set(Math.sin(a) * .19, -.15, Math.cos(a) * .19);
    tasset.rotation.y = a;
    pelvis.add(tasset);
    part(tasset, new THREE.BoxGeometry(.135, .25, .055), M.armor, [0, -.09, 0], [.12, 0, 0], [1, 1, 1], 'scale-mail-skirt');
    part(tasset, new THREE.BoxGeometry(.14, .035, .065), M.gold, [0, -.205, .005], [0, 0, 0], [1, 1, 1], 'tasset-gold-edge');
    part(tasset, new THREE.BoxGeometry(.105, .025, .018), M.goldDark, [0, -.06, .033], [0, 0, 0]);
  }

  // Separate hip and knee pivots make the greaves and feet articulate independently.
  const legs = [];
  const knees = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.name = side < 0 ? 'left-leg' : 'right-leg';
    leg.position.set(side * .125, .82, 0);
    root.add(leg);
    part(leg, new THREE.CapsuleGeometry(.079, .17, 5, 12), M.fur, [0, -.15, 0], [0, 0, 0], [1, 1, .95], 'fur-thigh');
    const knee = new THREE.Group();
    knee.name = side < 0 ? 'left-knee-pivot' : 'right-knee-pivot';
    knee.position.set(0, -.29, .015);
    leg.add(knee);
    part(knee, new THREE.SphereGeometry(.083, 14, 10), M.armorEdge, [0, 0, 0], [0, 0, 0], [1, .9, .72], 'knee-joint');
    part(knee, new THREE.CapsuleGeometry(.081, .16, 5, 12), M.armor, [0, -.115, 0], [0, 0, 0], [1, 1, .95], 'greave');
    part(knee, new THREE.CylinderGeometry(.094, .09, .045, 16), M.gold, [0, 0, 0], [0, 0, 0], [1, 1, .95], 'greave-upper-rim');
    part(knee, new THREE.CylinderGeometry(.078, .085, .04, 16), M.gold, [0, -.23, 0], [0, 0, 0], [1, 1, .95], 'greave-lower-rim');
    sphere(knee, M.skin, [0, -.295, .05], [.095, .055, .145], 'bare-monkey-foot');
    for (let toe = 0; toe < 3; toe++) {
      sphere(knee, M.skin, [(toe - 1) * .043, -.308, .161], [.027, .025, .055], 'monkey-toe');
      sphere(knee, M.skinDark, [(toe - 1) * .043, -.311, .204], [.009, .007, .009], 'toe-nail');
    }
    part(knee, new THREE.TorusGeometry(.082, .012, 6, 18), M.goldDark,
      [0, -.255, .06], [Math.PI / 2, 0, 0], [1, .8, .8], 'ankle-greave-rim');
    legs.push(leg);
    knees.push(knee);
  }
  root.userData.legs = legs;
  root.userData.knees = knees;

  // Torso core, breastplate, collar and crossed crimson sash.
  const torso = new THREE.Group();
  torso.name = 'wukong-torso';
  torso.position.y = 1.12;
  root.add(torso);
  part(torso, new THREE.SphereGeometry(1, 24, 18), M.fur, [0, .015, 0], [0, 0, 0], [.225, .275, .205], 'torso-fur');
  part(torso, new THREE.SphereGeometry(1, 24, 18), M.armor, [0, .025, .025], [0, 0, 0], [.232, .245, .207], 'black-bronze-cuirass');
  part(torso, new THREE.TorusGeometry(.218, .035, 10, 28), M.gold, [0, .225, .025], [Math.PI / 2, 0, 0], [1, 1, .9], 'neck-gorget');
  part(torso, new THREE.BoxGeometry(.12, .36, .035), M.crimson, [0, -.19, .205], [.08, 0, -.08], [1, 1, 1], 'crimson-sash');
  for (const side of [-1, 1]) {
    part(torso, new THREE.SphereGeometry(.075, 16, 12), M.gold, [side * .105, .085, .202], [0, 0, 0], [1, .82, .35], 'chest-medallion');
    part(torso, new THREE.TorusGeometry(.075, .012, 8, 20), M.goldDark, [side * .105, .085, .214], [0, 0, 0], [1, .82, .35], 'medallion-rim');
  }
  for (let i = 0; i < 5; i++) {
    const scale = part(torso, new THREE.BoxGeometry(.075, .055, .025), M.armorEdge,
      [-.15 + i * .075, -.105, .218], [0, 0, (i - 2) * -.05], [1, 1, 1], 'chest-scale');
  }

  // Tail is mounted at its root so locomotion swings it from the pelvis, not the world origin.
  const tail = new THREE.Group();
  tail.name = 'curved-monkey-tail';
  tail.position.set(0, .98, -.13);
  root.add(tail);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(.04, -.16, -.21),
    new THREE.Vector3(.16, -.40, -.35), new THREE.Vector3(.25, -.55, -.24),
  ]);
  part(tail, new THREE.TubeGeometry(tailCurve, 28, .038, 10, false), M.fur,
    [0, 0, 0], [0, 0, 0], [1, 1, 1], 'tail-fur-tube');
  sphere(tail, M.furLight, [.25, -.55, -.24], [.055, .05, .06], 'tail-tip');
  for (let i = 0; i < 7; i++) {
    const t = .58 + i * .055;
    const p = tailCurve.getPoint(t);
    const tangent = tailCurve.getTangent(t);
    part(tail, new THREE.ConeGeometry(.018, .09, 6), i % 2 ? M.fur : M.furLight,
      [p.x, p.y, p.z], [Math.atan2(tangent.z, tangent.y) + Math.PI, 0, Math.atan2(tangent.x, tangent.y)],
      [1, 1, 1], 'tail-fur-fringe');
  }

  // Head with muzzle, cheek fur, expressive eyes, circlet and swept crest.
  const head = new THREE.Group();
  head.name = 'wukong-head';
  head.position.set(0, 1.55, .015);
  root.add(head);
  sphere(head, M.fur, [0, 0, 0], [.155, .17, .14], 'head-fur');
  sphere(head, M.skin, [0, -.025, .105], [.125, .125, .095], 'face');
  sphere(head, M.skin, [0, -.075, .177], [.085, .06, .055], 'muzzle');
  const eyes = [];
  for (const side of [-1, 1]) {
    sphere(head, M.furLight, [side * .135, -.005, .005], [.055, .075, .065], 'cheek-fur');
    sphere(head, M.skin, [side * .155, .005, .005], [.045, .07, .045], 'ear');
    sphere(head, M.armor, [side * .055, .015, .19], [.027, .021, .012], 'eye-socket');
    eyes.push(sphere(head, M.eye, [side * .055, .015, .201], [.014, .012, .008], 'amber-eye'));
    part(head, new THREE.BoxGeometry(.06, .018, .018), M.fur, [side * .055, .052, .195], [0, 0, side * -.18], [1, 1, 1], 'brow');
  }
  sphere(head, M.skinDark, [0, -.065, .224], [.009, .008, .006], 'nose');
  part(head, new THREE.TorusGeometry(.145, .018, 10, 32), M.gold, [0, .055, .005], [Math.PI / 2.1, 0, 0], [1, .9, 1], 'golden-circlet');
  part(head, new THREE.BoxGeometry(.055, .055, .025), M.gold, [0, .055, .15], [0, 0, 0], [1, 1, 1], 'circlet-front-plate');
  part(head, new THREE.ConeGeometry(.105, .19, 12), M.furLight, [0, .19, -.035], [-.28, 0, 0], [1, 1.1, 1], 'swept-fur-crest');
  for (let i = 0; i < 3; i++) {
    const tuft = part(head, new THREE.ConeGeometry(.045, .13, 8), M.fur,
      [(i - 1) * .065, .245, -.055], [-.5, 0, (i - 1) * -.18], [1, 1, 1], 'crown-tuft');
  }

  // Sculpted simian expression: muzzle cleft, nostrils, mouth, eye glints and cheek whiskers.
  part(head, new THREE.TorusGeometry(.034, .006, 6, 16), M.skinDark, [0, -.103, .219], [0, 0, 0], [1.35, .5, 1], 'muzzle-cleft');
  for (const side of [-1, 1]) {
    sphere(head, M.furDark, [side * .018, -.065, .228], [.008, .006, .004], 'nostril');
    sphere(head, M.goldBright, [side * .055, .018, .208], [.0045, .0045, .003], 'eye-catchlight');
    part(head, new THREE.ConeGeometry(.012, .075, 6), M.furLight,
      [side * .17, -.055, .075], [0, 0, side * -.8], [1, 1, 1], 'cheek-whisker');
    for (let i = 0; i < 3; i++) {
      part(head, new THREE.ConeGeometry(.018, .085, 7), i === 1 ? M.furLight : M.fur,
        [side * (.13 + i * .012), -.025 + i * .035, -.055], [0, 0, side * (.65 + i * .1)], [1, 1, 1], 'temple-fur-spike');
    }
    sphere(head, M.crimson, [side * .155, .005, .044], [.012, .012, .012], 'ear-jade-stud');
  }
  const mouthCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.052, -.105, .224), new THREE.Vector3(0, -.119, .231), new THREE.Vector3(.052, -.105, .224),
  ]);
  part(head, new THREE.TubeGeometry(mouthCurve, 10, .0045, 6, false), M.skinDark, [0, 0, 0], [0, 0, 0], [1, 1, 1], 'subtle-mouth-line');
  part(head, new THREE.TorusGeometry(.16, .012, 8, 32), M.goldDark, [0, .055, .005], [Math.PI / 2.1, 0, 0], [1.02, .92, 1], 'circlet-inner-ridge');
  part(head, new THREE.OctahedronGeometry(.045, 1), M.jade, [0, .055, .181], [0, 0, 0], [1, 1.25, .55], 'circlet-jade-seal');

  // Shoulder armour, upper arms, forearm bracers and grasping hands.
  const arms = [];
  const elbows = [];
  const hands = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = side < 0 ? 'left-arm' : 'right-arm';
    arm.position.set(side * .255, 1.31, .005);
    root.add(arm);
    const pauldron = new THREE.Group();
    pauldron.position.set(side * .025, .025, 0);
    pauldron.rotation.z = -side * .16;
    arm.add(pauldron);
    sphere(pauldron, M.armor, [0, 0, 0], [.145, .105, .14], 'layered-pauldron');
    for (let tier = 0; tier < 3; tier++) {
      part(pauldron, new THREE.BoxGeometry(.19 - tier * .025, .045, .16 - tier * .02), tier === 1 ? M.goldDark : M.armorEdge,
        [side * .015, -.045 - tier * .035, .025], [0, 0, -side * .12], [1, 1, 1], 'pauldron-scale');
    }
    part(arm, new THREE.CapsuleGeometry(.065, .16, 5, 12), M.fur, [side * .025, -.205, .015], [.12, 0, -side * .08], [1, 1, 1], 'upper-arm');
    const elbow = new THREE.Group();
    elbow.name = side < 0 ? 'left-elbow-pivot' : 'right-elbow-pivot';
    elbow.position.set(side * .035, -.31, .055);
    arm.add(elbow);
    sphere(elbow, M.fur, [0, 0, 0], [.067, .07, .067], 'elbow-joint');
    part(elbow, new THREE.CapsuleGeometry(.069, .115, 5, 12), M.armor, [0, -.125, 0], [.22, 0, -side * .05], [1, 1, 1], 'forearm-bracer');
    part(elbow, new THREE.CylinderGeometry(.079, .074, .045, 16), M.gold, [0, -.03, 0], [.22, 0, -side * .05], [1, 1, 1], 'bracer-rim');
    const hand = new THREE.Group();
    hand.name = side < 0 ? 'left-hand-grip' : 'right-hand-grip';
    hand.position.set(side * .005, -.25, .04);
    elbow.add(hand);
    sphere(hand, M.skin, [0, 0, 0], [.065, .07, .065], 'palm');
    for (let finger = 0; finger < 4; finger++) {
      const x = (finger - 1.5) * .022;
      part(hand, new THREE.CapsuleGeometry(.012, .045, 3, 6), M.skin,
        [x, -.045, .04], [0, 0, 0], [1, 1, 1], 'finger');
      sphere(hand, M.skin, [x, -.025, .065], [.014, .013, .012], 'finger-knuckle');
    }
    // Opposing thumb curls across the grip instead of leaving a flat mitten hand.
    part(hand, new THREE.CapsuleGeometry(.014, .055, 4, 7), M.skin,
      [side * -.068, -.005, .035], [0, 0, side * -.82], [1, 1, 1], 'opposable-thumb');
    sphere(hand, M.skin, [side * -.095, -.03, .062], [.016, .018, .018], 'thumb-knuckle');
    hands.push(hand);
    elbows.push(elbow);
    arms.push(arm);
  }

  // Hand-fitted scale details, jade inlays and layered fur silhouette.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const x = (col - 2) * .066;
      const y = .145 - row * .105;
      const plate = part(torso, new THREE.SphereGeometry(.052, 10, 8), row === 1 ? M.goldDark : M.armorEdge,
        [x, y, .226], [0, 0, (col - 2) * .09], [.92, .72, .24], 'overlapping-chest-scale');
      plate.rotation.z = (col - 2) * -.06;
    }
  }
  part(torso, new THREE.TorusGeometry(.105, .014, 8, 28), M.goldBright,
    [0, -.015, .238], [0, 0, 0], [1, .72, .32], 'chest-sun-emblem-rim');
  part(torso, new THREE.OctahedronGeometry(.067, 1), M.jade,
    [0, -.015, .245], [0, 0, 0], [1, 1.12, .38], 'chest-sun-emblem');
  for (const side of [-1, 1]) {
    // Fur mantle feathers break the cylindrical shoulder silhouette.
    for (let i = 0; i < 5; i++) {
      const plume = part(root, new THREE.ConeGeometry(.052, .22 + (i % 2) * .045, 7), i % 2 ? M.fur : M.furLight,
        [side * (.22 + i * .028), 1.43 - i * .035, -.015 - i * .012],
        [0, 0, side * (.42 + i * .13)], [1, 1, 1], 'shoulder-fur-plume');
    }
    // Engraved gold bracer rings and leather wrist binding.
    for (let i = 0; i < 3; i++) {
      part(elbows[side > 0 ? 1 : 0], new THREE.TorusGeometry(.073 + i * .002, .012, 7, 18),
        i === 1 ? M.goldBright : M.goldDark, [0, -.11 - i * .045, 0],
        [.22, 0, -side * .05], [1, 1, .92], 'bracer-engraved-ring');
    }
    part(elbows[side > 0 ? 1 : 0], new THREE.BoxGeometry(.12, .055, .025), M.jade,
      [side * .005, -.17, .065], [0, 0, side * .18], [1, 1, 1], 'wrist-jade-inlay');
  }
  // Layered waist cloth: split crimson panels with a gold hem and wind-swept rear tails.
  for (let side = -1; side <= 1; side += 2) {
    const panel = part(pelvis, new THREE.ShapeGeometry((() => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.quadraticCurveTo(.11, -.12, .08, -.37);
      shape.lineTo(-.07, -.34); shape.quadraticCurveTo(-.1, -.12, 0, 0);
      return shape;
    })()), M.crimson, [side * .13, -.19, .17], [0, side * -.08, side * -.08], [side, 1, .7], 'crimson-waist-cloth');
    panel.material.side = THREE.DoubleSide;
    part(pelvis, new THREE.TorusGeometry(.085, .009, 6, 18), M.goldBright,
      [side * .13, -.51, .18], [Math.PI / 2, 0, 0], [1, .28, .5], 'waist-cloth-gold-hem');
  }
  const sashTail = new THREE.Group();
  sashTail.name = 'wind-swept-crimson-sash';
  sashTail.position.set(-.12, .77, -.1);
  root.add(sashTail);
  const sashTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(-.22, -.07, -.18),
    new THREE.Vector3(-.43, .01, -.38), new THREE.Vector3(-.66, -.11, -.46),
  ]);
  part(sashTail, new THREE.TubeGeometry(sashTailCurve, 24, .055, 8, false), M.crimson,
    [0, 0, 0], [0, 0, 0], [1, 1, 1], 'sash-cloth-ribbon');
  const sashEdgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -.005, -.025), new THREE.Vector3(-.23, -.075, -.205),
    new THREE.Vector3(-.44, .005, -.405), new THREE.Vector3(-.66, -.115, -.485),
  ]);
  part(sashTail, new THREE.TubeGeometry(sashEdgeCurve, 24, .009, 6, false), M.goldBright,
    [0, 0, 0], [0, 0, 0], [1, 1, 1], 'sash-gold-piping');
  // Rear nape fur and cheek tufts give the head a recognizable simian silhouette.
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    part(head, new THREE.ConeGeometry(.026, .11, 6), i % 2 ? M.fur : M.furLight,
      [Math.cos(a) * .12, -.02 + Math.sin(a) * .12, -.08],
      [Math.sin(a) * .55, 0, Math.cos(a) * .55], [1, 1, 1], 'nape-fur-tuft');
  }

  // Ruyi staff is parented to the right grip so every combat pose carries the weapon.
  const staff = new THREE.Group();
  staff.name = 'ruyi-golden-staff';
  staff.position.set(0, .16, .015);
  staff.rotation.z = -.34;
  const staffMetal = material('#4b2e20', .3, .82);
  const staffGold = material('#efbd59', .22, .9);
  part(staff, new THREE.CylinderGeometry(.024, .03, 1.18, 14), staffMetal,
    [0, .12, 0], [0, 0, 0], [1, 1, 1], 'staff-darkwood-core');
  for (const y of [-.42, -.34, .57, .65]) {
    part(staff, new THREE.CylinderGeometry(.043, .043, .035, 14), staffGold,
      [0, y + .12, 0], [0, 0, 0], [1, 1, 1], 'staff-gold-collar');
  }
  sphere(staff, staffGold, [0, .78, 0], [.075, .075, .075], 'staff-crown-orb');
  part(staff, new THREE.ConeGeometry(.045, .14, 10), staffGold,
    [0, -.54, 0], [Math.PI, 0, 0], [1, 1, 1], 'staff-butt-cap');
  hands[1].add(staff);

  root.userData.arms = arms;
  root.userData.elbows = elbows;
  root.userData.hands = hands;
  root.userData.staff = staff;
  root.userData.materials = { metal: M.gold, cloak: M.crimson };
  root.userData.flashMeshes = [root.getObjectByName('black-bronze-cuirass')].filter(Boolean);
  root.userData.head = head;
  root.userData.eyes = eyes;
  root.userData.torso = torso;
  root.userData.tail = tail;
  root.userData.sash = sashTail;

  let motionState = 'idle';
  let motionClock = 0;
  let motionElapsed = 0;
  root.userData.fallbackAction = (state, dt = 0) => {
    if (state !== '__tick') {
      motionState = state;
      motionClock = 0;
      return motionState;
    }
    motionElapsed += dt;
    motionClock += dt;
    const run = motionState === 'run';
    const attack = motionState === 'attack';
    const dodge = motionState === 'dodge';
    const slam = motionState === 'slam';
    const hit = motionState === 'hit';
    const guard = motionState === 'guard';
    const wave = Math.sin(motionElapsed * (run ? 10.5 : 2.1));
    const dodgePulse = dodge ? Math.sin(Math.min(1, motionClock / .42) * Math.PI) : 0;
    const slamPulse = slam ? Math.sin(Math.min(1, motionClock / .9) * Math.PI) : 0;
    const hitPulse = hit ? Math.max(0, 1 - motionClock * 3.2) : 0;
    torso.position.y = 1.12 + (run ? Math.abs(wave) * .035 : dodge ? -.11 * dodgePulse : slam ? .045 * slamPulse : Math.sin(motionElapsed * 2.1) * .012);
    torso.rotation.x = hit ? -.14 * hitPulse : slam ? -.08 * slamPulse : guard ? -.035 : 0;
    torso.rotation.y = attack ? Math.sin(Math.min(1, motionClock / .48) * Math.PI) * .2 : dodge ? Math.sin(motionClock * Math.PI / .42) * .18 : run ? Math.sin(motionElapsed * 5.25) * .075 : Math.sin(motionElapsed * 1.3) * .012;
    torso.rotation.z = hit ? .1 * Math.max(0, 1 - motionClock * 3.2) : dodge ? .22 * dodgePulse : run ? Math.sin(motionElapsed * 5.25) * .035 : 0;
    head.rotation.x = hit ? .2 * hitPulse : attack ? -.08 * Math.sin(Math.min(1, motionClock / .48) * Math.PI) : Math.sin(motionElapsed * 1.6) * .012;
    head.rotation.z = hit ? -.12 * Math.max(0, 1 - motionClock * 3.2) : Math.sin(motionElapsed * 1.1) * .018;
    const blinkPhase = (motionElapsed + 0.5) % 4.1;
    const blink = Math.max(0, 1 - Math.abs(blinkPhase - .08) / .08);
    eyes.forEach((eye) => { eye.scale.y = .012 * (1 - blink * .92); });
    tail.rotation.x = Math.sin(motionElapsed * (run ? 8 : 2.3)) * (run ? .28 : .12);
    tail.rotation.z = Math.sin(motionElapsed * (run ? 7 : 1.7)) * (run ? .3 : .14);
    tail.rotation.y = Math.sin(motionElapsed * (run ? 6 : 1.4)) * (run ? .12 : .045);
    sashTail.rotation.x = Math.sin(motionElapsed * (run ? 9 : 2.8)) * (run ? .12 : .035);
    sashTail.rotation.y = Math.sin(motionElapsed * (run ? 7 : 1.9)) * (run ? .18 : .055);
    sashTail.rotation.z = Math.sin(motionElapsed * (run ? 8 : 2.2)) * (run ? .14 : .04);
    legs.forEach((leg, index) => {
      const gait = motionElapsed * 10.5 + index * Math.PI;
      leg.rotation.x = run ? Math.sin(gait) * .48 : dodge ? -.35 * dodgePulse : 0;
      knees[index].rotation.x = hit ? .28 * hitPulse : run ? Math.max(0, -Math.sin(gait)) * .72 : dodge ? .62 * dodgePulse : slam ? .16 * slamPulse : 0;
    });
    hands.forEach((hand, index) => {
      if (attack && index === 1) {
        const p = Math.min(1, motionClock / .48);
        hand.rotation.x = .12 + Math.sin(p * Math.PI) * .2;
        hand.rotation.y = Math.sin(p * Math.PI) * .24;
        hand.rotation.z = -.16 * Math.sin(p * Math.PI);
      } else if (slam) {
        hand.rotation.x = .28 * slamPulse;
        hand.rotation.y = index === 1 ? .18 * slamPulse : 0;
        hand.rotation.z = 0;
      } else if (dodge) {
        hand.rotation.x = -.18 * dodgePulse;
        hand.rotation.y = index === 0 ? -.12 * dodgePulse : .12 * dodgePulse;
        hand.rotation.z = 0;
      } else if (guard) {
        hand.rotation.x = .18;
        hand.rotation.y = index === 0 ? -.12 : .12;
        hand.rotation.z = 0;
      } else {
        hand.rotation.x = run ? Math.sin(motionElapsed * 10.5 + index * Math.PI) * .07 : 0;
        hand.rotation.y = 0;
        hand.rotation.z = 0;
      }
    });
    arms.forEach((arm, index) => {
      if (attack && index === 1) {
        const p = Math.min(1, motionClock / .48);
        arm.rotation.x = -Math.sin(p * Math.PI) * 1.18 - (p > .45 ? .45 : 0);
        arm.rotation.y = Math.sin(p * Math.PI) * .2;
      } else if (slam) {
        const p = Math.min(1, motionClock / .9);
        arm.rotation.x = p < .55 ? -p * 1.65 : -Math.max(0, 1 - (p - .55) * 2.2) * 1.1;
      } else if (dodge) {
        arm.rotation.x = .45 + dodgePulse * .35;
        arm.rotation.z = index === 0 ? .55 * dodgePulse : -.55 * dodgePulse;
      } else if (hit) {
        arm.rotation.x = -.35 * Math.max(0, 1 - motionClock * 3.2);
      } else if (guard) {
        arm.rotation.x = index === 0 ? -.78 : -.56;
        arm.rotation.z = index === 0 ? .12 : -.08;
      } else {
        arm.rotation.x = run ? Math.sin(motionElapsed * 10.5 + index * Math.PI) * .42 : Math.sin(motionElapsed * 2.1 + index) * .025;
      }
      if (!attack && !slam && !hit && !dodge) { arm.rotation.z = index === 0 ? .035 : -.035; arm.rotation.y = 0; }
      const elbow = elbows[index];
      elbow.rotation.x = hit ? -.24 * hitPulse : attack && index === 1 ? .58 : slam ? -.35 * slamPulse : dodge ? .52 * dodgePulse : guard ? .42 : run ? .28 + Math.max(0, Math.sin(motionElapsed * 10.5 + index * Math.PI)) * .35 : .12;
      if (motionState !== 'guard' && motionClock > (slam ? 1.05 : attack ? .46 : dodge ? .3 : hit ? .42 : .42)) {
        motionState = 'idle';
        motionClock = 0;
      }
    });
    return motionState;
  };

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
      object.frustumCulled = true;
    }
  });
  return root;
}
