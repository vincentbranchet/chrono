// Series data model.
//
// A series:   { id, name, prepSeconds, items: Item[] }
// An item is either
//   a step:   { id, type: 'step', name, seconds, color }    seconds === null means "wait for a tap";
//             color is an id of STEP_COLORS
//   a block:  { id, type: 'block', repeat, steps: Step[] }   (blocks do not nest)

import { MAX_STEP_SECONDS } from './duration.js';

export const MAX_PREP_SECONDS = 60;
export const MIN_REPEAT = 2;
export const MAX_REPEAT = 99;
export const MAX_NAME_LENGTH = 60;

// Colour of the digits while a step runs. The values live in app.css (--step-<id>);
// each one stays clearly distinct from the preparation blue and the last-seconds red.
export const STEP_COLORS = Object.freeze([
  { id: 'white', label: 'Blanc' },
  { id: 'green', label: 'Vert' },
  { id: 'lime', label: 'Citron vert' },
  { id: 'teal', label: 'Turquoise' },
  { id: 'pink', label: 'Rose' },
  { id: 'lilac', label: 'Lilas' },
]);
export const DEFAULT_COLOR = 'white';

export function newId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function createStep(name = '', seconds = 30, color = DEFAULT_COLOR) {
  return { id: newId(), type: 'step', name, seconds, color };
}

export function createBlock(repeat = 4, steps = [createStep('Travail', 30), createStep('Repos', 10)]) {
  return { id: newId(), type: 'block', repeat, steps };
}

export function createSeries({ name = '', prepSeconds = 10, items = [] } = {}) {
  return { id: newId(), name, prepSeconds, items };
}

/** Deep copy. With freshIds, every id is regenerated (used to duplicate a series). */
export function cloneSeries(series, { freshIds = false } = {}) {
  // JSON round trip rather than structuredClone: it also accepts Svelte state proxies.
  const copy = JSON.parse(JSON.stringify(series));
  if (freshIds) {
    copy.id = newId();
    for (const item of copy.items) {
      item.id = newId();
      if (item.type === 'block') for (const step of item.steps) step.id = newId();
    }
  }
  return copy;
}

/** Compares content, ignoring nothing: used to detect unsaved changes in the editor. */
export function sameSeries(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Flattens a series into the ordered list of segments the engine runs.
 * Each segment: { kind: 'prep' | 'step', name, durationMs (null = wait), color, round, rounds }
 * color is the step's colour id, null for the preparation.
 * round/rounds are set for steps inside a block (1-based), null otherwise.
 */
export function expandSeries(series) {
  const segments = [];
  if (series.prepSeconds > 0) {
    segments.push({ kind: 'prep', name: 'Préparation', durationMs: series.prepSeconds * 1000, color: null, round: null, rounds: null });
  }
  for (const item of series.items) {
    if (item.type === 'block') {
      for (let round = 1; round <= item.repeat; round++) {
        for (const step of item.steps) segments.push(stepSegment(step, round, item.repeat));
      }
    } else {
      segments.push(stepSegment(item, null, null));
    }
  }
  return segments;
}

function stepSegment(step, round, rounds) {
  return {
    kind: 'step',
    name: step.name,
    durationMs: step.seconds === null ? null : step.seconds * 1000,
    color: step.color,
    round,
    rounds,
  };
}

/** Total timed duration in seconds, wait steps excluded, preparation included. */
export function totalSeconds(series) {
  let total = series.prepSeconds || 0;
  for (const item of series.items) {
    if (item.type === 'block') total += item.repeat * item.steps.reduce((sum, s) => sum + (s.seconds ?? 0), 0);
    else total += item.seconds ?? 0;
  }
  return total;
}

/** Number of steps the user goes through, blocks unrolled, preparation excluded. */
export function stepCount(series) {
  return series.items.reduce((n, item) => n + (item.type === 'block' ? item.repeat * item.steps.length : 1), 0);
}

export function hasRunnableStep(series) {
  return expandSeries({ ...series, prepSeconds: 0 }).length > 0;
}

/**
 * Validates untrusted data (storage, imported file) and returns a clean series,
 * or throws an Error with a user-facing message.
 */
export function normalizeSeries(raw) {
  if (!isObject(raw)) throw new Error('Série invalide.');
  if (!Array.isArray(raw.items)) throw new Error('Série invalide : liste des étapes absente.');
  const items = raw.items.map((item) => {
    if (!isObject(item)) throw new Error('Série invalide : étape illisible.');
    if (item.type === 'block') {
      if (!Array.isArray(item.steps) || item.steps.length === 0) throw new Error('Série invalide : bloc vide.');
      return {
        id: cleanId(item.id),
        type: 'block',
        repeat: clampInt(item.repeat, MIN_REPEAT, MAX_REPEAT, 'nombre de répétitions'),
        steps: item.steps.map(normalizeStep),
      };
    }
    if (item.type === 'step') return normalizeStep(item);
    throw new Error('Série invalide : type d’élément inconnu.');
  });
  return {
    id: cleanId(raw.id),
    name: cleanName(raw.name),
    prepSeconds: clampInt(raw.prepSeconds ?? 0, 0, MAX_PREP_SECONDS, 'préparation'),
    items,
  };
}

/** Missing or unknown colours (older data, hand-edited files) fall back to the default. */
function cleanColor(color) {
  return STEP_COLORS.some((c) => c.id === color) ? color : DEFAULT_COLOR;
}

function normalizeStep(step) {
  if (!isObject(step) || (step.type !== undefined && step.type !== 'step')) {
    throw new Error('Série invalide : étape illisible.');
  }
  return {
    id: cleanId(step.id),
    type: 'step',
    name: cleanName(step.name),
    seconds: step.seconds === null ? null : clampInt(step.seconds, 1, MAX_STEP_SECONDS, 'durée'),
    color: cleanColor(step.color),
  };
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanId(id) {
  return typeof id === 'string' && id.length > 0 && id.length <= 64 ? id : newId();
}

function cleanName(name) {
  return typeof name === 'string' ? name.trim().slice(0, MAX_NAME_LENGTH) : '';
}

function clampInt(value, min, max, label) {
  if (typeof value !== 'number' || !Number.isInteger(value)) throw new Error(`Série invalide : ${label} incorrect(e).`);
  if (value < min || value > max) throw new Error(`Série invalide : ${label} hors limites.`);
  return value;
}
