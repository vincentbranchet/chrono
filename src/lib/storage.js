// Local persistence (localStorage) and export / import files.
// Nothing is ever written here implicitly: callers save series only on an explicit user action.

import { cloneSeries, normalizeSeries } from './series.js';

export const STORAGE_KEY = 'chrono';
export const FORMAT_VERSION = 1;
export const EXPORT_APP = 'chrono';

export const DEFAULT_SETTINGS = Object.freeze({
  prepSeconds: 10,
  volume: 0.8,
  lastTimerSeconds: 60,
  silentHintShown: false,
});

/**
 * Brings stored data of any known version to the current format.
 * Invalid series are dropped rather than blocking the whole app.
 */
export function migrate(raw) {
  if (raw === null || typeof raw !== 'object') return emptyData();
  if (raw.version !== FORMAT_VERSION) {
    // Only one version so far. A future version adds its conversion steps here.
    if (typeof raw.version === 'number' && raw.version > FORMAT_VERSION) {
      throw new Error('Données enregistrées par une version plus récente de Chrono.');
    }
    return emptyData();
  }
  const series = [];
  for (const item of Array.isArray(raw.series) ? raw.series : []) {
    try {
      series.push(normalizeSeries(item));
    } catch {
      // Skipped: corrupted entry.
    }
  }
  return { version: FORMAT_VERSION, series, settings: normalizeSettings(raw.settings) };
}

function emptyData() {
  return { version: FORMAT_VERSION, series: [], settings: { ...DEFAULT_SETTINGS } };
}

function normalizeSettings(raw) {
  const settings = { ...DEFAULT_SETTINGS };
  if (raw && typeof raw === 'object') {
    if (Number.isInteger(raw.prepSeconds) && raw.prepSeconds >= 0 && raw.prepSeconds <= 60) settings.prepSeconds = raw.prepSeconds;
    if (typeof raw.volume === 'number' && raw.volume >= 0 && raw.volume <= 1) settings.volume = raw.volume;
    if (Number.isInteger(raw.lastTimerSeconds) && raw.lastTimerSeconds > 0) settings.lastTimerSeconds = raw.lastTimerSeconds;
    if (typeof raw.silentHintShown === 'boolean') settings.silentHintShown = raw.silentHintShown;
  }
  return settings;
}

/** @param backend an object with getItem / setItem, such as window.localStorage */
export function createStorage(backend) {
  function read() {
    const text = backend.getItem(STORAGE_KEY);
    if (text === null) return emptyData();
    try {
      return migrate(JSON.parse(text));
    } catch (error) {
      if (error instanceof SyntaxError) return emptyData();
      throw error;
    }
  }

  function write(data) {
    backend.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  return {
    load: read,

    /** Inserts or replaces a series (matched by id). Returns the new list. */
    saveSeries(series) {
      const data = read();
      const clean = normalizeSeries(cloneSeries(series));
      const index = data.series.findIndex((s) => s.id === clean.id);
      if (index >= 0) data.series[index] = clean;
      else data.series.push(clean);
      write(data);
      return data.series;
    },

    deleteSeries(id) {
      const data = read();
      data.series = data.series.filter((s) => s.id !== id);
      write(data);
      return data.series;
    },

    /** Appends series (already prepared by prepareImport). Returns the new list. */
    addSeries(list) {
      const data = read();
      data.series.push(...list);
      write(data);
      return data.series;
    },

    saveSettings(partial) {
      const data = read();
      data.settings = normalizeSettings({ ...data.settings, ...partial });
      write(data);
      return data.settings;
    },
  };
}

export function exportText(seriesList) {
  return JSON.stringify({ app: EXPORT_APP, version: FORMAT_VERSION, series: seriesList }, null, 2);
}

export function exportFileName(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `chrono-series-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}.json`;
}

/**
 * Parses an export file and returns the series to add: fresh ids, and names made unique
 * against `existing` ("Name (2)"). Throws with a user-facing message if the file is invalid;
 * nothing is partially imported.
 */
export function prepareImport(text, existing) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Ce fichier n’est pas un export de Chrono (JSON illisible).');
  }
  if (!raw || typeof raw !== 'object' || raw.app !== EXPORT_APP || !Array.isArray(raw.series)) {
    throw new Error('Ce fichier n’est pas un export de Chrono.');
  }
  if (typeof raw.version !== 'number' || raw.version > FORMAT_VERSION) {
    throw new Error('Ce fichier vient d’une version plus récente de Chrono.');
  }
  const taken = new Set(existing.map((s) => s.name));
  return raw.series.map((item) => {
    const series = cloneSeries(normalizeSeries(item), { freshIds: true });
    series.name = uniqueName(series.name, taken);
    taken.add(series.name);
    return series;
  });
}

export function uniqueName(name, taken) {
  if (!taken.has(name)) return name;
  for (let n = 2; ; n++) {
    const candidate = `${name} (${n})`;
    if (!taken.has(candidate)) return candidate;
  }
}
