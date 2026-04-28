// Notification audio.
//
// The trick to making background-poll audio actually play in modern browsers:
// you can't just call `new Audio(url).play()` from a polling timer — Chrome
// rejects with NotAllowedError because there's no user-gesture chain. The
// reliable fix is:
//
//   1. On the first user interaction, pre-create one HTMLAudioElement per
//      sound variant and call play() + pause() during that gesture. Once
//      "unlocked" inside a gesture, that exact element can be re-played from
//      any context (timer, message handler, etc.).
//
//   2. Cache those pre-loaded elements and reuse them.
//
// We still synthesise the audio in-memory (WAV blob) so no asset ships.
//
// Set DEBUG_AUDIO=1 in localStorage to log every step to the console.

const TONES = {
  'new-ticket': {
    duration: 0.34,
    schedule: [
      { freq: 880,  start: 0.00, dur: 0.18 },
      { freq: 1320, start: 0.13, dur: 0.18 },
    ],
  },
  'chat': {
    duration: 0.18,
    schedule: [
      { freq: 660, start: 0.00, dur: 0.16 },
    ],
  },
  'mention': {
    duration: 0.40,
    schedule: [
      { freq: 784,  start: 0.00, dur: 0.16 },
      { freq: 988,  start: 0.10, dur: 0.16 },
      { freq: 1175, start: 0.20, dur: 0.16 },
    ],
  },
};

let unlocked = false;
const audioElements = {};   // key → HTMLAudioElement (pre-armed)
const blobUrls     = {};    // key → blob URL

function debug(...args) {
  try { if (localStorage.getItem('DEBUG_AUDIO') === '1') console.log('[audio]', ...args); } catch {}
}

// ---------------------------------------------------------------------------
// WAV synthesis (PCM 16-bit mono).
// ---------------------------------------------------------------------------

function buildWavBlob(spec) {
  const sampleRate = 22050;
  const numSamples = Math.ceil(spec.duration * sampleRate);
  const samples    = new Float32Array(numSamples);

  for (const t of spec.schedule) {
    const startIdx = Math.floor(t.start * sampleRate);
    const lenIdx   = Math.floor(t.dur * sampleRate);
    for (let i = 0; i < lenIdx && startIdx + i < numSamples; i++) {
      const env = Math.min(1, i / 200) * Math.max(0, 1 - (i - 200) / Math.max(1, lenIdx - 200));
      samples[startIdx + i] += 0.4 * env * Math.sin(2 * Math.PI * t.freq * (i / sampleRate));
    }
  }

  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view   = new DataView(buffer);
  // RIFF header
  writeStr(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(view, 8, 'WAVE');
  writeStr(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let off = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    off += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

function writeStr(view, offset, str) {
  for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
}

function getUrl(key) {
  if (blobUrls[key]) return blobUrls[key];
  try {
    blobUrls[key] = URL.createObjectURL(buildWavBlob(TONES[key]));
    return blobUrls[key];
  } catch (e) {
    debug('blob build failed', e);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Unlock — runs inside the first user gesture. play()+immediate pause() on
// each preloaded element silently primes them so future timer-driven play()
// calls succeed.
// ---------------------------------------------------------------------------

function unlock() {
  if (unlocked) return;
  if (typeof window === 'undefined') return;
  unlocked = true;

  for (const key of Object.keys(TONES)) {
    const url = getUrl(key);
    if (!url) continue;
    const a = new Audio(url);
    a.preload = 'auto';
    a.volume  = 0;
    audioElements[key] = a;

    // Tickle play() inside the gesture. Promise rejection is fine — we just
    // need the element to be associated with the gesture so future plays work.
    const p = a.play();
    if (p && p.then) {
      p.then(() => {
        a.pause();
        a.currentTime = 0;
        a.volume = 0.7;
        debug('unlocked', key);
      }).catch((err) => {
        // Some browsers reject silently when we play with volume=0 — that's
        // fine, the element is still "associated" with the gesture.
        a.volume = 0.7;
        debug('unlock play() rejected', key, err?.name);
      });
    } else {
      a.volume = 0.7;
    }
  }
}

if (typeof window !== 'undefined') {
  const onGesture = () => {
    unlock();
    window.removeEventListener('pointerdown', onGesture, true);
    window.removeEventListener('keydown',     onGesture, true);
    window.removeEventListener('touchstart',  onGesture, true);
    window.removeEventListener('click',       onGesture, true);
  };
  window.addEventListener('pointerdown', onGesture, true);
  window.addEventListener('keydown',     onGesture, true);
  window.addEventListener('touchstart',  onGesture, true);
  window.addEventListener('click',       onGesture, true);
}

// ---------------------------------------------------------------------------
// Play one of the unlocked elements.
// ---------------------------------------------------------------------------

function playKey(key) {
  if (typeof window === 'undefined') return;

  // Lazy-create if we somehow missed unlocking.
  let a = audioElements[key];
  if (!a) {
    const url = getUrl(key);
    if (!url) { debug('no url for', key); return; }
    a = new Audio(url);
    a.preload = 'auto';
    a.volume = 0.7;
    audioElements[key] = a;
  }

  try {
    a.currentTime = 0;
    const p = a.play();
    if (p && p.catch) p.catch((err) => debug('play rejected', key, err?.name));
    debug('play', key);
  } catch (e) {
    debug('play threw', key, e);
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function playNewTicketBeep({ force = false } = {}) {
  if (!force && isMuted()) return;
  playKey('new-ticket');
}
export function playChatBlip({ force = false } = {}) {
  if (!force && isMuted()) return;
  playKey('chat');
}
export function playMentionBeep({ force = false } = {}) {
  if (!force && isMuted()) return;
  playKey('mention');
}

export function isMuted() {
  return typeof window !== 'undefined' && localStorage.getItem('packrs_mute') === '1';
}
export function setMuted(muted) {
  if (typeof window === 'undefined') return;
  if (muted) localStorage.setItem('packrs_mute', '1');
  else       localStorage.removeItem('packrs_mute');
}

// ---------------------------------------------------------------------------
// New-ticket loop
// ---------------------------------------------------------------------------

let loopTimer = null;
export function startNewTicketLoop(intervalMs = 2500) {
  if (loopTimer) return;
  playNewTicketBeep();
  loopTimer = setInterval(() => {
    if (isMuted()) { stopNewTicketLoop(); return; }
    playNewTicketBeep();
  }, intervalMs);
}
export function stopNewTicketLoop() {
  if (loopTimer) { clearInterval(loopTimer); loopTimer = null; }
}
export function isLoopRunning() { return loopTimer !== null; }
