// Editor draft logic. A draft lives in memory only: it reaches storage solely through
// saveDraft(), called when the user taps "Enregistrer".

import { cloneSeries, createSeries, hasRunnableStep, sameSeries } from './series.js';

/** Draft for a new, empty series. */
export function newDraft(prepSeconds) {
  const series = createSeries({ prepSeconds });
  return { series, baseline: cloneSeries(series), persisted: false };
}

/** Draft editing a saved series: changes apply only when saved. */
export function editDraft(saved) {
  return { series: cloneSeries(saved), baseline: cloneSeries(saved), persisted: true };
}

/** Draft for a copy of a saved series, not saved yet. */
export function duplicateDraft(saved) {
  const series = cloneSeries(saved, { freshIds: true });
  series.name = `${saved.name} (copie)`.trim();
  return { series, baseline: cloneSeries(series), persisted: false };
}

export function isModified(draft) {
  return !sameSeries(draft.series, draft.baseline);
}

/** True when the draft's current content is not in storage. */
export function isUnsaved(draft) {
  return !draft.persisted || isModified(draft);
}

/** Leaving the editor discards work: ask first, unless there is nothing to lose. */
export function needsLeaveConfirmation(draft) {
  if (draft.persisted) return isModified(draft);
  return draft.series.items.length > 0 || draft.series.name.trim() !== '';
}

/** Returns a user-facing message if the series cannot be saved, null otherwise. */
export function validationError(series) {
  if (series.name.trim() === '') return 'Donnez un nom à la série.';
  return runError(series);
}

/** Returns a user-facing message if the series cannot be run, null otherwise. */
export function runError(series) {
  if (!hasRunnableStep(series)) return 'Ajoutez au moins une étape.';
  if (series.items.some((item) => item.type === 'block' && item.steps.length === 0)) {
    return 'Un bloc doit contenir au moins une étape.';
  }
  return null;
}

/** Writes the draft to storage. Returns the updated series list. */
export function saveDraft(draft, storage) {
  draft.series.name = draft.series.name.trim();
  const list = storage.saveSeries(draft.series);
  draft.baseline = cloneSeries(draft.series);
  draft.persisted = true;
  return list;
}

/** Moves an element of `list` by `delta` positions (in place). */
export function move(list, index, delta) {
  const target = index + delta;
  if (target < 0 || target >= list.length) return;
  const [item] = list.splice(index, 1);
  list.splice(target, 0, item);
}
