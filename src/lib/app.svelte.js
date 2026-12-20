// Application state shared by the views.

import { createStorage, DEFAULT_SETTINGS } from './storage.js';
import { duplicateDraft, editDraft, newDraft, saveDraft } from './editor.js';
import { cloneSeries, createSeries, createStep } from './series.js';
import { setVolume, unlockAudio } from './audio.js';
import { router } from './router.svelte.js';

class AppState {
  series = $state([]);
  settings = $state({ ...DEFAULT_SETTINGS });
  loadError = $state(null);
  /** Editor draft, in memory only. */
  draft = $state(null);
  /** Current run: { series, fromEditor }. */
  session = $state(null);

  #storage = createStorage(window.localStorage);
  #persistRequested = false;

  init() {
    try {
      const data = this.#storage.load();
      this.series = data.series;
      this.settings = data.settings;
    } catch (error) {
      this.loadError = error.message;
    }
    setVolume(this.settings.volume);
  }

  findSeries(id) {
    return this.series.find((s) => s.id === id) ?? null;
  }

  // --- Editor -----------------------------------------------------------------------------

  openNewSeries() {
    this.draft = newDraft(this.settings.prepSeconds);
    router.go('/edit');
  }

  openSeries(id) {
    const saved = this.findSeries(id);
    if (!saved) return;
    this.draft = editDraft(saved);
    router.go('/edit');
  }

  duplicateSeries(id) {
    const saved = this.findSeries(id);
    if (!saved) return;
    this.draft = duplicateDraft(saved);
    router.go('/edit', { replace: true });
  }

  /** The only way a series reaches storage: an explicit tap on "Enregistrer". */
  saveCurrentDraft() {
    this.series = saveDraft(this.draft, this.#storage);
    this.#requestPersistence();
  }

  deleteSeries(id) {
    this.series = this.#storage.deleteSeries(id);
  }

  closeEditor() {
    this.draft = null;
    router.go('/', { replace: true });
  }

  /** Starts a run with the same series again (finished screen). */
  restartRun() {
    if (this.session) this.#startRun(cloneSeries(this.session.series), this.session.fromEditor);
  }

  // --- Runs -------------------------------------------------------------------------------

  /** Must be called from a tap handler: it unlocks audio. */
  startTimer(seconds) {
    this.saveSettings({ lastTimerSeconds: seconds });
    const series = createSeries({ name: 'Minuteur', prepSeconds: this.settings.prepSeconds, items: [createStep('', seconds)] });
    this.#startRun(series, false);
  }

  /** Must be called from a tap handler: it unlocks audio. */
  startSeries(series, { fromEditor = false } = {}) {
    this.#startRun(cloneSeries(series), fromEditor);
  }

  #startRun(series, fromEditor) {
    unlockAudio();
    this.session = { series, fromEditor };
    router.go('/run');
  }

  endRun() {
    // The session is cleared by the route change (App.svelte).
    router.go(this.session?.fromEditor && this.draft ? '/edit' : '/', { replace: true });
  }

  // --- Settings and import ----------------------------------------------------------------

  saveSettings(partial) {
    this.settings = this.#storage.saveSettings(partial);
    setVolume(this.settings.volume);
  }

  addImportedSeries(list) {
    this.series = this.#storage.addSeries(list);
    this.#requestPersistence();
  }

  #requestPersistence() {
    if (this.#persistRequested) return;
    this.#persistRequested = true;
    navigator.storage?.persist?.().catch(() => {});
  }
}

export const app = new AppState();
