const DIALOGUE_LINES = {
  sisterVale: [
    { speaker: 'Sister Vale', text: 'The forge-fire can mend steel, but it cannot mend a spirit that has forgotten how to rest.' },
    { speaker: 'Sister Vale', text: 'If the road wounds you, return to Hearthglen. I will keep a little warmth for you.' }
  ],
  elderWrexlin: [
    { speaker: 'Elder Wrexlin', text: 'Hearthglen was built around a promise: no traveller would face the dark alone.' },
    { speaker: 'Elder Wrexlin', text: 'The old paths are waking. Find the signs, speak with those who remain, and do not mistake silence for safety.' }
  ]
};

const FEEDBACK = {
  taskAccepted: { speaker: 'FIELD JOURNAL', text: 'Task accepted. The objective has been added to your journal.' },
  taskProgress: { speaker: 'FIELD JOURNAL', text: 'The task is still active. Return when the marked threats have been cleared.' },
  taskComplete: { speaker: 'FIELD JOURNAL', text: 'Task complete. Your reward has been recorded.' },
  chestOpened: { speaker: 'HEARTHGLEN CHEST', text: 'The chest opens with a quiet click. Its contents have been added to your inventory.' },
  chestEmpty: { speaker: 'HEARTHGLEN CHEST', text: 'Only dust and old ash remain inside.' },
  outOfRange: { speaker: 'NOTICE', text: 'Move closer to interact.' }
};

/**
 * Dialogue is a UI-independent modal model. The renderer owns the actual
 * modal DOM/CSS; this controller owns the active line and progression.
 */
export function createDialogueController({ onChange = () => {} } = {}) {
  let modal = null;

  function publish() {
    onChange(getState());
    return getState();
  }

  function openLines(id, lines = DIALOGUE_LINES[id]) {
    if (!Array.isArray(lines) || lines.length === 0) return null;
    modal = {
      kind: 'dialogue',
      id,
      lines: lines.map(line => ({ speaker: line.speaker || line.name || 'UNKNOWN', text: line.text })),
      index: 0,
      complete: false
    };
    return publish();
  }

  function openFeedback(id) {
    const line = FEEDBACK[id];
    if (!line) return null;
    modal = { kind: 'feedback', id, lines: [line], index: 0, complete: false };
    return publish();
  }

  function advance() {
    if (!modal) return null;
    if (!modal.complete) {
      modal.index += 1;
      if (modal.index >= modal.lines.length) modal.complete = true;
    } else {
      modal = null;
    }
    return publish();
  }

  function close() {
    modal = null;
    return publish();
  }

  function getState() {
    if (!modal) return { open: false, kind: null, id: null, speaker: '', text: '', index: 0, total: 0, complete: false };
    const line = modal.lines[Math.min(modal.index, modal.lines.length - 1)];
    return {
      open: true,
      kind: modal.kind,
      id: modal.id,
      speaker: line.speaker,
      text: line.text,
      index: modal.index,
      total: modal.lines.length,
      complete: modal.complete,
      label: modal.complete ? 'CLOSE' : modal.index === modal.lines.length - 1 ? 'FINISH' : 'CONTINUE'
    };
  }

  return {
    openLines,
    openSisterVale: () => openLines('sisterVale'),
    openElderWrexlin: () => openLines('elderWrexlin'),
    openFeedback,
    advance,
    close,
    getState
  };
}

export { DIALOGUE_LINES, FEEDBACK };
