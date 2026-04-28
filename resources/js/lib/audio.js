// Lazy-init shared AudioContext. Browsers require a prior user gesture before
// audio can play; we wire up a one-shot listener on the first pointerdown /
// keydown that creates and resumes the context, so by the time a real beep
// is needed the context is already running.
let ctx;
let armed = false;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  return ctx;
}

function arm() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') {
    c.resume().catch(() => {});
  }
  armed = true;
}

if (typeof window !== 'undefined') {
  const onFirstGesture = () => {
    arm();
    window.removeEventListener('pointerdown', onFirstGesture, true);
    window.removeEventListener('keydown',     onFirstGesture, true);
    window.removeEventListener('touchstart',  onFirstGesture, true);
  };
  window.addEventListener('pointerdown', onFirstGesture, true);
  window.addEventListener('keydown',     onFirstGesture, true);
  window.addEventListener('touchstart',  onFirstGesture, true);
}

function getCtx() {
  const c = ensureCtx();
  if (!c) return null;
  if (c.state === 'suspended') {
    // Best-effort resume — succeeds inside event handlers but may throw if
    // we got here from a polling timer with no recent user interaction.
    c.resume().catch(() => {});
  }
  return c;
}

/**
 * Two-tone "ping" used when a new ticket is created.
 * Total length ~340ms. Pass `{ force: true }` to bypass the mute flag for
 * a test play.
 */
export function playNewTicketBeep({ force = false } = {}) {
  if (typeof window === 'undefined') return;
  if (!force && localStorage.getItem('packrs_mute') === '1') return;

  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;

  const schedule = (freq, offset, duration = 0.18) => {
    const osc  = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + offset);
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.20, now + offset + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
    osc.connect(gain).connect(c.destination);
    osc.start(now + offset);
    osc.stop(now + offset + duration + 0.02);
  };

  schedule(880,  0);    // A5
  schedule(1320, 0.13); // E6
}

export function isMuted() {
  return typeof window !== 'undefined' && localStorage.getItem('packrs_mute') === '1';
}

export function setMuted(muted) {
  if (typeof window === 'undefined') return;
  if (muted) localStorage.setItem('packrs_mute', '1');
  else       localStorage.removeItem('packrs_mute');
}

// Repeats playNewTicketBeep() every `intervalMs` until stopNewTicketLoop()
// is called. Idempotent — calling startNewTicketLoop() again while one is
// already running does nothing.
let loopTimer = null;

export function startNewTicketLoop(intervalMs = 2500) {
  if (loopTimer) return;          // already running
  playNewTicketBeep();             // play immediately
  loopTimer = setInterval(() => {
    if (isMuted()) {
      stopNewTicketLoop();
      return;
    }
    playNewTicketBeep();
  }, intervalMs);
}

export function stopNewTicketLoop() {
  if (loopTimer) {
    clearInterval(loopTimer);
    loopTimer = null;
  }
}

export function isLoopRunning() {
  return loopTimer !== null;
}

/**
 * Soft single-note "blip" for plain new chat messages. Lower pitch and shorter
 * than the new-ticket ping so it's noticeable without being alarming.
 */
export function playChatBlip({ force = false } = {}) {
  if (typeof window === 'undefined') return;
  if (!force && localStorage.getItem('packrs_mute') === '1') return;
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;

  const osc  = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(660, now); // E5
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  osc.connect(gain).connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}

/**
 * Triple-note "mention" alert — three quick rising pings to grab attention
 * when someone @-tags the current user.
 */
export function playMentionBeep({ force = false } = {}) {
  if (typeof window === 'undefined') return;
  if (!force && localStorage.getItem('packrs_mute') === '1') return;
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;

  const tones = [[784, 0], [988, 0.10], [1175, 0.20]]; // G5 → B5 → D6
  tones.forEach(([freq, t]) => {
    const osc  = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + t);
    gain.gain.setValueAtTime(0.0001, now + t);
    gain.gain.exponentialRampToValueAtTime(0.22, now + t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.16);
    osc.connect(gain).connect(c.destination);
    osc.start(now + t);
    osc.stop(now + t + 0.18);
  });
}
