'use strict';

const STORAGE_KEYS = {
  count: 'tusbiix_count',
  target: 'tusbiix_target',
  preset: 'tusbiix_preset'
};

const HOLD_MS = 550;
const RING_RADIUS = 132;
const MAX_VISIBLE_BEADS = 300;
const MIN_VISIBLE_BEADS = 12;

const state = {
  count: Number.parseInt(localStorage.getItem(STORAGE_KEYS.count) || '0', 10),
  target: Number.parseInt(localStorage.getItem(STORAGE_KEYS.target) || '33', 10),
  preset: Number.parseInt(localStorage.getItem(STORAGE_KEYS.preset) || '33', 10),
  locked: false,
  wakeLock: null,
  holdTimer: null
};

const els = {
  body: document.body,
  tapBtn: document.getElementById('tap-btn'),
  countBadge: document.getElementById('count-badge'),
  countText: document.getElementById('count-text'),
  resetBtn: document.getElementById('reset-btn'),
  lockBtn: document.getElementById('lock-btn'),
  beadRing: document.getElementById('bead-ring'),
  targetRow: document.getElementById('target-row'),
  presetTargetBtn: document.getElementById('preset-target-btn'),
  customTargetBtn: document.getElementById('custom-target-btn'),
  targetHintValue: document.getElementById('target-value'),
  modal: document.getElementById('confirm-modal'),
  confirmReset: document.getElementById('confirm-reset'),
  cancelReset: document.getElementById('cancel-reset'),
  customTargetModal: document.getElementById('custom-target-modal'),
  customTargetInput: document.getElementById('custom-target-input'),
  cancelCustomTarget: document.getElementById('cancel-custom-target'),
  saveCustomTarget: document.getElementById('save-custom-target'),
  milestoneModal: document.getElementById('milestone-modal'),
  milestoneText: document.getElementById('milestone-text'),
  milestoneContinue: document.getElementById('milestone-continue'),
  milestoneThanks: document.getElementById('milestone-thanks')
};

state.visibleBeadCount = 0;
state.lastCurrentBead = -1;

function persistState() {
  localStorage.setItem(STORAGE_KEYS.count, String(state.count));
  localStorage.setItem(STORAGE_KEYS.target, String(state.target));
  localStorage.setItem(STORAGE_KEYS.preset, String(state.preset));
}

function getVisibleBeadCount() {
  if (state.target <= 0) return MIN_VISIBLE_BEADS;
  return Math.max(1, Math.min(state.target, MAX_VISIBLE_BEADS));
}

function renderBeadRing() {
  const visibleBeads = getVisibleBeadCount();
  if (visibleBeads === state.visibleBeadCount) return;

  state.visibleBeadCount = visibleBeads;
  state.lastCurrentBead = -1;

  if (!els.beadRing) return;
  els.beadRing.innerHTML = '';

  const beadRadius = visibleBeads <= 33 ? 4.6 : visibleBeads <= 99 ? 3.4 : 2.6;
  const ns = 'http://www.w3.org/2000/svg';

  for (let i = 0; i < visibleBeads; i += 1) {
    const angle = (i / visibleBeads) * Math.PI * 2 - Math.PI / 2;
    const x = 150 + Math.cos(angle) * RING_RADIUS;
    const y = 150 + Math.sin(angle) * RING_RADIUS;
    const bead = document.createElementNS(ns, 'circle');
    bead.setAttribute('cx', x.toFixed(2));
    bead.setAttribute('cy', y.toFixed(2));
    bead.setAttribute('r', beadRadius.toFixed(2));
    bead.setAttribute('class', 'tasbih-bead');
    bead.dataset.index = String(i);
    els.beadRing.appendChild(bead);
  }
}

function updateRing(animateCurrent = false) {
  renderBeadRing();
  if (!els.beadRing || state.visibleBeadCount <= 0) return;

  let cycleCount = 0;
  if (state.target > 0 && state.count > 0) {
    const mod = state.count % state.target;
    cycleCount = mod === 0 ? state.target : mod;
  }

  const ratio = state.target > 0 ? cycleCount / state.target : 0;
  const doneCount = Math.floor(ratio * state.visibleBeadCount);
  const currentIndex = doneCount > 0 ? Math.min(doneCount - 1, state.visibleBeadCount - 1) : -1;
  const beads = els.beadRing.children;

  for (let i = 0; i < beads.length; i += 1) {
    const bead = beads[i];
    bead.classList.toggle('done', i < doneCount);
    bead.classList.toggle('current', i === currentIndex);
    bead.classList.remove('drop');
  }

  if (animateCurrent && currentIndex >= 0 && currentIndex !== state.lastCurrentBead) {
    const bead = beads[currentIndex];
    if (bead) {
      bead.classList.add('drop');
    }
  }

  state.lastCurrentBead = currentIndex;
}

function updateTargetPills() {
  const pills = els.targetRow.querySelectorAll('.target-pill');
  els.presetTargetBtn.textContent = `Hadaf: ${state.preset}`;
  if (els.customTargetBtn) {
    els.customTargetBtn.textContent = 'Hadaf Cusub';
  }
  pills.forEach((pill) => {
    const raw = pill.dataset.target;
    pill.classList.toggle('active', raw === 'preset');
  });
}

function updateCountUI(animate = false) {
  els.countText.textContent = String(state.count);
  els.countBadge.hidden = false;
  els.targetHintValue.textContent = String(state.target);

  if (animate) {
    els.countBadge.classList.remove('bump');
    void els.countBadge.offsetWidth;
    els.countBadge.classList.add('bump');
  }

  updateRing(animate);
}

function haptic() {
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate(10);
  }
}

function milestoneHaptic() {
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate([50, 30, 50]);
  }
}

function playClap() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const bufferSize = ctx.sampleRate * 0.15;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 2200;
    bandpass.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.value = 0.4;
    source.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(ctx.destination);
    source.start();
    source.onended = () => ctx.close();
  } catch (_) { }
}

function rippleTapButton() {
  els.tapBtn.classList.remove('ripple');
  void els.tapBtn.offsetWidth;
  els.tapBtn.classList.add('ripple');
}

function incrementCount() {
  state.count += 1;
  persistState();
  updateCountUI(true);
  haptic();
  rippleTapButton();

  const reachedTarget = state.target > 0 && state.count > 0 && state.count % state.target === 0;
  if (!state.locked && reachedTarget) {
    milestoneHaptic();
    playClap();
    openMilestoneModal();
  }
}

function openResetModal() {
  if (state.locked) return;
  els.modal.hidden = false;
}

function closeResetModal() {
  els.modal.hidden = true;
}

function resetCount() {
  state.count = 0;
  persistState();
  updateCountUI(false);
  closeResetModal();
  haptic();
}

function openCustomTargetModal() {
  els.customTargetInput.value = String(state.target);
  els.customTargetModal.hidden = false;
  window.setTimeout(() => {
    els.customTargetInput.focus();
    els.customTargetInput.select();
  }, 0);
}

function closeCustomTargetModal() {
  els.customTargetModal.hidden = true;
}

function saveCustomTarget() {
  const raw = els.customTargetInput.value.trim();
  const value = Number.parseInt(raw, 10);

  if (!raw || !Number.isFinite(value) || value < 1) {
    els.customTargetInput.focus();
    return;
  }

  state.preset = value;
  state.target = value;
  persistState();
  updateTargetPills();
  updateCountUI(false);
  closeCustomTargetModal();
}

function openMilestoneModal() {
  if (!els.milestoneModal || !els.milestoneText) return;
  const rounds = Math.floor(state.count / state.target);
  els.milestoneText.textContent = rounds > 1
    ? `Waxaad dhamaysay ${rounds} wareeg oo midkiiba yahay ${state.target}.`
    : `Waxaad dhamaysay ${state.target}.`;
  els.milestoneModal.hidden = false;
}

function closeMilestoneModal() {
  els.milestoneModal.hidden = true;
}

function setTarget(value) {
  if (value === 'preset') {
    state.target = state.preset;
    persistState();
    updateTargetPills();
    updateCountUI(false);
    return;
  }

  if (value === 'custom') {
    openCustomTargetModal();
  }
}

async function releaseWakeLock() {
  if (!state.wakeLock) return;
  try {
    await state.wakeLock.release();
  } catch (_) {
    // Ignore release errors; API can reject on lifecycle edge cases.
  }
  state.wakeLock = null;
}

async function requestWakeLock() {
  if (!('wakeLock' in navigator)) return false;

  try {
    state.wakeLock = await navigator.wakeLock.request('screen');
    state.wakeLock.addEventListener('release', () => {
      if (state.locked && document.visibilityState === 'visible') {
        applyLockState(false);
      }
    });
    return true;
  } catch (_) {
    return false;
  }
}

function applyLockState(locked) {
  state.locked = locked;
  els.body.classList.toggle('locked', locked);
  els.lockBtn.setAttribute('aria-pressed', locked ? 'true' : 'false');
}

async function toggleScreenLock() {
  if (!state.locked) {
    const lockGranted = await requestWakeLock();
    applyLockState(lockGranted);
    if (lockGranted) {
      closeResetModal();
      closeCustomTargetModal();
      closeMilestoneModal();
    }
    return;
  }

  await releaseWakeLock();
  applyLockState(false);
}

function onBadgePressStart() {
  if (state.locked) return;
  clearTimeout(state.holdTimer);
  state.holdTimer = window.setTimeout(() => {
    openResetModal();
  }, HOLD_MS);
}

function onBadgePressEnd() {
  clearTimeout(state.holdTimer);
}

function bindEvents() {
  els.tapBtn.addEventListener('click', incrementCount);
  els.tapBtn.addEventListener('pointerdown', () => {
    els.tapBtn.classList.add('pressing');
  });
  els.tapBtn.addEventListener('pointerup', () => {
    els.tapBtn.classList.remove('pressing');
  });
  els.tapBtn.addEventListener('pointerleave', () => {
    els.tapBtn.classList.remove('pressing');
  });

  els.countBadge.addEventListener('click', openResetModal);
  els.countBadge.addEventListener('pointerdown', onBadgePressStart);
  els.countBadge.addEventListener('pointerup', onBadgePressEnd);
  els.countBadge.addEventListener('pointercancel', onBadgePressEnd);
  els.countBadge.addEventListener('pointerleave', onBadgePressEnd);

  els.resetBtn.addEventListener('click', openResetModal);
  els.confirmReset.addEventListener('click', resetCount);
  els.cancelReset.addEventListener('click', closeResetModal);
  els.modal.addEventListener('click', (event) => {
    if (event.target === els.modal) {
      closeResetModal();
    }
  });

  els.lockBtn.addEventListener('click', toggleScreenLock);

  els.cancelCustomTarget.addEventListener('click', closeCustomTargetModal);
  els.saveCustomTarget.addEventListener('click', saveCustomTarget);
  els.customTargetModal.addEventListener('click', (event) => {
    if (event.target === els.customTargetModal) {
      closeCustomTargetModal();
    }
  });
  els.customTargetInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      saveCustomTarget();
    }
  });

  els.milestoneContinue.addEventListener('click', closeMilestoneModal);
  els.milestoneThanks.addEventListener('click', closeMilestoneModal);
  els.milestoneModal.addEventListener('click', (event) => {
    if (event.target === els.milestoneModal) {
      closeMilestoneModal();
    }
  });

  els.targetRow.addEventListener('click', (event) => {
    const button = event.target.closest('.target-pill');
    if (!button) return;
    setTarget(button.dataset.target || 'preset');
  });

  document.addEventListener('visibilitychange', async () => {
    if (!state.locked) return;
    if (document.visibilityState === 'visible') {
      const lockGranted = await requestWakeLock();
      if (!lockGranted) {
        applyLockState(false);
      }
    } else {
      await releaseWakeLock();
    }
  });
}

function init() {
  const presetExists = localStorage.getItem(STORAGE_KEYS.preset) !== null;

  if (!Number.isFinite(state.count) || state.count < 0) {
    state.count = 0;
  }

  if (!Number.isFinite(state.target) || state.target < 1) {
    state.target = 33;
  }
  if (!Number.isFinite(state.preset) || state.preset < 1) {
    state.preset = state.target;
  }
  if (!presetExists) {
    state.preset = state.target;
  }

  persistState();
  bindEvents();
  renderBeadRing();
  updateTargetPills();
  updateCountUI(false);
}

init();
