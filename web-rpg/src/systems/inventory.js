const DEFAULT_INVENTORY = {
  items: { potion: 3, ether: 1 },
  equipment: { weapon: null, armor: null },
  gold: 0
};

/**
 * BAG state/model only. The main HUD or a later UI step renders the drawer.
 * Mutations are intentionally explicit so the game can persist the snapshot.
 */
export function createInventoryController({
  initial = DEFAULT_INVENTORY,
  onChange = () => {}
} = {}) {
  let state = {
    isOpen: false,
    activeTab: 'items',
    items: { ...(initial.items || {}) },
    equipment: { ...(initial.equipment || {}) },
    gold: Number(initial.gold) || 0
  };

  function snapshot() {
    return {
      isOpen: state.isOpen,
      label: 'BAG',
      activeTab: state.activeTab,
      items: { ...state.items },
      equipment: { ...state.equipment },
      gold: state.gold
    };
  }

  function publish() {
    const value = snapshot();
    onChange(value);
    return value;
  }

  function open(tab = state.activeTab) {
    state.isOpen = true;
    state.activeTab = tab;
    return publish();
  }

  function close() {
    state.isOpen = false;
    return publish();
  }

  function toggle(tab = state.activeTab) {
    state.isOpen = !state.isOpen;
    if (state.isOpen) state.activeTab = tab;
    return publish();
  }

  function setTab(tab) {
    if (!['items', 'equipment', 'journal'].includes(tab)) return snapshot();
    state.activeTab = tab;
    return publish();
  }

  function sync(next = {}) {
    if (next.items) state.items = { ...next.items };
    if (next.equipment) state.equipment = { ...next.equipment };
    if (Number.isFinite(next.gold)) state.gold = next.gold;
    return publish();
  }

  function getState() { return snapshot(); }

  return { open, close, toggle, setTab, sync, getState };
}

export { DEFAULT_INVENTORY };
