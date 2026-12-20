// Keeps the screen on during a run (Screen Wake Lock API).
// The system releases the lock when the app goes to the background: it is requested again
// when the app comes back, as long as keepAwake() is active.

let sentinel = null;
let wanted = false;

export function isWakeLockSupported() {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

/** Returns true if the lock is held. */
export async function keepAwake() {
  wanted = true;
  return acquire();
}

export async function allowSleep() {
  wanted = false;
  const current = sentinel;
  sentinel = null;
  if (current) await current.release().catch(() => {});
}

async function acquire() {
  if (!isWakeLockSupported()) return false;
  if (sentinel && !sentinel.released) return true;
  try {
    sentinel = await navigator.wakeLock.request('screen');
    if (!wanted) {
      await sentinel.release();
      sentinel = null;
      return false;
    }
    return true;
  } catch {
    sentinel = null;
    return false;
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (wanted && document.visibilityState === 'visible') acquire();
  });
}
