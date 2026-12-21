export const MOUNTAIN_ENCOUNTERS = Object.freeze([
  { id: 'pine_ambush', title: 'ACT II · PINE AMBUSH', objective: 'BREAK THE PINE AMBUSH', x: 0, z: -25, radius: 12, count: 3 },
  { id: 'spirit_ravine', title: 'ACT III · SPIRIT RAVINE', objective: 'SILENCE THE RAVINE SPIRITS', x: 0, z: -61, radius: 12, count: 3 },
  { id: 'skyward_gate', title: 'ACT IV · SKYWARD GATE', objective: 'DEFEAT THE GATE WARDENS', x: 0, z: -94, radius: 13, count: 4 }
]);

export function findMountainEncounter(position, index = 0) {
  const encounter = MOUNTAIN_ENCOUNTERS[index];
  if (!encounter || !position || !Number.isFinite(position.z)) return null;
  return position.z <= encounter.z + encounter.radius ? encounter : null;
}

export function createMountainProgression() {
  let unlocked = false;
  let active = false;
  let index = 0;
  let journeyComplete = false;

  return Object.freeze({
    unlockInitialRoute() { unlocked = true; },
    check(position) {
      if (!unlocked || active || journeyComplete) return null;
      const encounter = findMountainEncounter(position, index);
      if (!encounter) return null;
      active = true;
      return { ...encounter, index };
    },
    completeEncounter() {
      if (!active || journeyComplete) return { completed: false, journeyComplete, nextIndex: index };
      active = false;
      index += 1;
      journeyComplete = index >= MOUNTAIN_ENCOUNTERS.length;
      return { completed: true, journeyComplete, nextIndex: index };
    },
    getState() { return { unlocked, active, index, journeyComplete }; }
  });
}
