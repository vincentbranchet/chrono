import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  createStorage,
  exportFileName,
  exportText,
  migrate,
  prepareImport,
} from '../src/lib/storage.js';
import { createBlock, createSeries, createStep } from '../src/lib/series.js';
import {
  duplicateDraft,
  editDraft,
  isUnsaved,
  move,
  needsLeaveConfirmation,
  newDraft,
  runError,
  saveDraft,
  validationError,
} from '../src/lib/editor.js';

function memoryBackend() {
  const values = new Map();
  let writes = 0;
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => {
      writes++;
      values.set(key, value);
    },
    get writes() {
      return writes;
    },
  };
}

/** A series as written before steps had a colour. */
function withoutColors(series) {
  return JSON.parse(JSON.stringify(series, (key, value) => (key === 'color' ? undefined : value)));
}

const abs = () => createSeries({ name: 'Abdos', prepSeconds: 5, items: [createBlock(4, [createStep('Gainage', 45), createStep('Repos', 15)])] });

describe('storage', () => {
  it('starts empty with default settings', () => {
    const storage = createStorage(memoryBackend());
    expect(storage.load()).toEqual({ version: 1, series: [], settings: { ...DEFAULT_SETTINGS } });
  });

  it('inserts, replaces and deletes series', () => {
    const storage = createStorage(memoryBackend());
    const series = abs();
    storage.saveSeries(series);
    series.name = 'Abdos 2';
    expect(storage.saveSeries(series)).toHaveLength(1);
    expect(storage.load().series[0].name).toBe('Abdos 2');
    expect(storage.deleteSeries(series.id)).toEqual([]);
  });

  it('ignores corrupted data instead of failing', () => {
    const backend = memoryBackend();
    backend.setItem(STORAGE_KEY, '{not json');
    expect(createStorage(backend).load().series).toEqual([]);
    const valid = abs();
    expect(migrate({ version: 1, series: [{ broken: true }, valid], settings: { volume: 5 } })).toEqual({
      version: 1,
      series: [valid],
      settings: { ...DEFAULT_SETTINGS },
    });
  });

  it('saves step colours, and loads older steps without one in white', () => {
    const storage = createStorage(memoryBackend());
    const series = abs();
    series.items[0].steps[0].color = 'green';
    storage.saveSeries(series);
    expect(storage.load().series[0].items[0].steps.map((s) => s.color)).toEqual(['green', 'white']);

    expect(migrate({ version: 1, series: [withoutColors(abs())] }).series[0].items[0].steps[0].color).toBe('white');
  });

  it('refuses data from a newer version', () => {
    expect(() => migrate({ version: 99, series: [] })).toThrow(/récente/);
  });

  it('saves settings', () => {
    const storage = createStorage(memoryBackend());
    storage.saveSettings({ prepSeconds: 15 });
    expect(storage.load().settings.prepSeconds).toBe(15);
  });
});

describe('export / import', () => {
  it('round-trips, with fresh ids and unique names', () => {
    const series = abs();
    const imported = prepareImport(exportText([series, { ...abs(), name: 'Jambes' }]), [series]);
    expect(imported.map((s) => s.name)).toEqual(['Abdos (2)', 'Jambes']);
    expect(imported[0].id).not.toBe(series.id);
    expect(imported[0].items[0].steps.map((s) => s.name)).toEqual(['Gainage', 'Repos']);
  });

  it('keeps step colours through export and import, white for files without them', () => {
    const series = abs();
    series.items[0].steps[1].color = 'lilac';
    const [imported] = prepareImport(exportText([series]), []);
    expect(imported.items[0].steps[1].color).toBe('lilac');
    expect(prepareImport(exportText([withoutColors(abs())]), [])[0].items[0].steps[0].color).toBe('white');
  });

  it('makes names unique within the imported file too', () => {
    const imported = prepareImport(exportText([abs(), abs()]), []);
    expect(imported.map((s) => s.name)).toEqual(['Abdos', 'Abdos (2)']);
  });

  it('rejects an invalid file as a whole', () => {
    expect(() => prepareImport('hello', [])).toThrow(/illisible/);
    expect(() => prepareImport('{"series": []}', [])).toThrow(/pas un export/);
    const broken = JSON.parse(exportText([abs()]));
    broken.series.push({ name: 'x', items: [{ type: 'step', seconds: -1 }] });
    expect(() => prepareImport(JSON.stringify(broken), [])).toThrow(/Série invalide/);
  });

  it('names the file after the date', () => {
    expect(exportFileName(new Date(2026, 0, 5))).toBe('chrono-series-20260105.json');
  });
});

describe('editor drafts', () => {
  it('never writes a draft to storage until it is saved', () => {
    const backend = memoryBackend();
    const storage = createStorage(backend);
    const draft = newDraft(10);
    draft.series.name = 'Course';
    draft.series.items.push(createStep('Fractionné', 60));
    expect(backend.writes).toBe(0);
    expect(isUnsaved(draft)).toBe(true);

    saveDraft(draft, storage);
    expect(backend.writes).toBe(1);
    expect(isUnsaved(draft)).toBe(false);
    expect(storage.load().series[0].name).toBe('Course');
  });

  it('keeps changes to a saved series out of storage until saved', () => {
    const storage = createStorage(memoryBackend());
    const saved = abs();
    storage.saveSeries(saved);
    const draft = editDraft(storage.load().series[0]);
    draft.series.items[0].repeat = 8;
    expect(storage.load().series[0].items[0].repeat).toBe(4);
    expect(needsLeaveConfirmation(draft)).toBe(true);
    saveDraft(draft, storage);
    expect(storage.load().series[0].items[0].repeat).toBe(8);
    expect(needsLeaveConfirmation(draft)).toBe(false);
  });

  it('asks before leaving only when there is something to lose', () => {
    expect(needsLeaveConfirmation(newDraft(10))).toBe(false);
    expect(needsLeaveConfirmation(editDraft(abs()))).toBe(false);
    const copy = duplicateDraft(abs());
    expect(copy.series.name).toBe('Abdos (copie)');
    expect(needsLeaveConfirmation(copy)).toBe(true);
    expect(isUnsaved(copy)).toBe(true);
  });

  it('validates before saving and running', () => {
    const draft = newDraft(10);
    expect(validationError(draft.series)).toMatch(/nom/);
    draft.series.name = 'X';
    expect(validationError(draft.series)).toMatch(/étape/);
    expect(runError(draft.series)).toMatch(/étape/);
    draft.series.items.push(createBlock(2, []));
    expect(runError(draft.series)).toMatch(/étape/);
    draft.series.items.push(createStep('A', 5));
    expect(runError(draft.series)).toMatch(/bloc/);
  });

  it('moves items within bounds', () => {
    const list = ['a', 'b', 'c'];
    move(list, 0, 1);
    expect(list).toEqual(['b', 'a', 'c']);
    move(list, 2, 1);
    expect(list).toEqual(['b', 'a', 'c']);
  });
});
