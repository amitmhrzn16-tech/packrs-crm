// Lazy-init shared AudioContext. Browsers require a prior user gesture before
// audio can play; we silently fail if the context is suspended and the page
// hasn't been interacted with yet — the next event will succeed.
let ctx;

function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

/**
 * Two-tone "ping" used when a new ticket is created.
 * Total length ~340ms.
 */
export function playNewTicketBeep() {
  if (typeof window === 'undefined') return;
  if (localStorage.getItem('packrs_mute') === '1') return;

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
