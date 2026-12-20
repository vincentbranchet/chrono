// Sound cues, synthesized with Web Audio.
//
// Web Audio only (no <audio> element, no MediaSession): it does not take over media playback,
// so the music played by another app keeps going. On iOS, the 'ambient' audio session mixes
// with other audio and follows the silent switch.

const SOUNDS = {
  tick: [{ offset: 0, duration: 0.12, frequency: 880 }],
  end: [{ offset: 0, duration: 0.6, frequency: 1320 }],
  finish: [
    { offset: 0, duration: 0.45, frequency: 1320 },
    { offset: 0.6, duration: 0.8, frequency: 1320 },
  ],
};

// Cues later than this are not played (app suspended in the background, for instance).
const LATE_TOLERANCE_MS = 150;

let context = null;
let master = null;
let volume = 0.8;
const scheduled = new Map(); // cue id -> { at, nodes }

function setAmbientSession() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
  } catch {
    // Not supported: the browser default applies.
  }
}

/** Must be called from a user gesture (tap), at least once, before any sound can play. */
export function unlockAudio() {
  setAmbientSession();
  if (!context) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    context = new AudioContextClass({ latencyHint: 'interactive' });
    master = context.createGain();
    master.gain.value = volume;
    master.connect(context.destination);
  }
  if (context.state !== 'running') context.resume().catch(() => {});
}

/** Called when the app comes back to the foreground: iOS may have suspended the context. */
export function resumeAudio() {
  if (context && context.state !== 'running') context.resume().catch(() => {});
}

export function setVolume(value) {
  volume = value;
  if (master) master.gain.value = value;
}

export function playNow(type) {
  if (!context) return;
  playAt(type, context.currentTime + 0.02);
}

/**
 * Schedules cues on the audio clock. `now` is the engine clock (performance.now()),
 * cue.at is on the same clock. Already scheduled cues are skipped.
 */
export function scheduleCues(cues, now) {
  if (!context || context.state !== 'running') return;
  for (const cue of cues) {
    if (scheduled.has(cue.id)) continue;
    const delayMs = cue.at - now;
    if (delayMs < -LATE_TOLERANCE_MS) continue;
    const nodes = playAt(cue.type, context.currentTime + Math.max(0, delayMs) / 1000);
    scheduled.set(cue.id, { at: cue.at, nodes });
  }
  forgetPlayed(now);
}

/** Cancels every cue not played yet (pause, stop). */
export function cancelCues() {
  for (const { nodes } of scheduled.values()) {
    for (const node of nodes) {
      try {
        node.stop();
      } catch {
        // Already stopped.
      }
    }
  }
  scheduled.clear();
}

function forgetPlayed(now) {
  for (const [id, cue] of scheduled) if (cue.at < now - 5000) scheduled.delete(id);
}

function playAt(type, when) {
  const nodes = [];
  for (const tone of SOUNDS[type]) {
    const start = when + tone.offset;
    const end = start + tone.duration;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.value = tone.frequency;
    // Short attack and release, to avoid clicks.
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.35, start + 0.01);
    gain.gain.setValueAtTime(0.35, end - 0.03);
    gain.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(end + 0.01);
    nodes.push(oscillator);
  }
  return nodes;
}
