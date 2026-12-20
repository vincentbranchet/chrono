<script>
  import { app } from '../lib/app.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { MAX_PREP_SECONDS } from '../lib/series.js';
  import { exportFileName, exportText, prepareImport } from '../lib/storage.js';
  import { playNow, setVolume, unlockAudio } from '../lib/audio.js';

  const version = __APP_REVISION__ ? `${__APP_VERSION__} (${__APP_REVISION__})` : __APP_VERSION__;

  let importMessage = $state(null);
  let importError = $state(false);
  let fileInput;

  function setPrep(event) {
    const value = Math.min(MAX_PREP_SECONDS, Math.max(0, Math.round(Number(event.currentTarget.value) || 0)));
    event.currentTarget.value = value;
    app.saveSettings({ prepSeconds: value });
  }

  function previewVolume(event) {
    setVolume(Number(event.currentTarget.value));
  }

  function saveVolume(event) {
    app.saveSettings({ volume: Number(event.currentTarget.value) });
  }

  function testSound() {
    unlockAudio();
    playNow('end');
  }

  async function exportSeries() {
    const name = exportFileName();
    const file = new File([exportText(app.series)], name, { type: 'application/json' });
    // On phones, the share sheet is the reliable way to keep a file (Files, Drive, mail…).
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function importSeries(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    try {
      const list = prepareImport(await file.text(), app.series);
      app.addImportedSeries(list);
      importError = false;
      importMessage = list.length === 0 ? 'Le fichier ne contient aucune série.' : `${list.length} série${list.length > 1 ? 's' : ''} importée${list.length > 1 ? 's' : ''}.`;
    } catch (error) {
      importError = true;
      importMessage = error.message;
    }
  }
</script>

<main class="page">
  <header class="topbar">
    <button class="ghost" onclick={() => router.go('/', { replace: true })}>‹ Retour</button>
    <h1>Réglages</h1>
  </header>

  <label class="field">
    <span>Préparation par défaut (secondes), pour le minuteur et les nouvelles séries</span>
    <input class="short" type="number" inputmode="numeric" min="0" max={MAX_PREP_SECONDS} value={app.settings.prepSeconds} onchange={setPrep} />
  </label>

  <label class="field">
    <span>Volume des signaux</span>
    <div class="row">
      <input class="grow" type="range" min="0" max="1" step="0.05" value={app.settings.volume} oninput={previewVolume} onchange={saveVolume} />
      <button onclick={testSound}>Tester</button>
    </div>
  </label>
  <p class="muted small">
    Les signaux se mélangent à la musique sans l'interrompre. Ils suivent le volume du téléphone et,
    sur iPhone, sont coupés en mode silencieux.
  </p>

  <h2>Sauvegarde</h2>
  <p class="muted small">
    Les séries sont enregistrées uniquement sur ce téléphone. Un export permet de les garder ou de les
    copier sur un autre appareil. L'import ajoute les séries du fichier, sans modifier les vôtres.
  </p>
  <div class="row">
    <button class="grow" disabled={app.series.length === 0} onclick={exportSeries}>Exporter les séries</button>
    <button class="grow" onclick={() => fileInput.click()}>Importer</button>
  </div>
  <input bind:this={fileInput} type="file" accept="application/json,.json" hidden onchange={importSeries} />
  {#if importMessage}<p class={{ error: importError }}>{importMessage}</p>{/if}

  <p class="version muted">Chrono · version {version}</p>
</main>

<style>
  .short { max-width: 8rem; }
  .small { font-size: 0.9rem; }
  input[type='range'] { accent-color: var(--accent); padding: 0; border: none; background: transparent; }
  .version { margin-top: 3rem; text-align: center; font-size: 0.85rem; }
</style>
