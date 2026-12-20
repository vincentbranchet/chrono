// Duration helpers. Durations are whole seconds in the data model, milliseconds in the engine.

export const MAX_STEP_SECONDS = 99 * 60 + 59;

/** Remaining time as shown on the run screen: "m:ss", or "ss" under a minute. */
export function formatRemaining(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes === 0) return String(seconds);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Human-readable duration for lists: "45 s", "5 min", "1 min 30 s", "1 h 05 min". */
export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, '0')} min`;
  if (minutes === 0) return `${seconds} s`;
  if (seconds === 0) return `${minutes} min`;
  return `${minutes} min ${seconds} s`;
}

export function splitSeconds(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds || 0));
  return { minutes: Math.floor(s / 60), seconds: s % 60 };
}

export function joinSeconds(minutes, seconds) {
  const m = Math.max(0, Math.floor(Number(minutes) || 0));
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return Math.min(MAX_STEP_SECONDS, m * 60 + s);
}
