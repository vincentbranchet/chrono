<script>
  import { app } from '../lib/app.svelte.js';
  import { formatDuration } from '../lib/duration.js';
  import { createBlock, createStep, MAX_PREP_SECONDS, MAX_REPEAT, MIN_REPEAT, SERIES_COLORS, stepCount, totalSeconds } from '../lib/series.js';
  import { isModified, isUnsaved, move, needsLeaveConfirmation, runError, validationError } from '../lib/editor.js';
  import StepRow from '../components/StepRow.svelte';

  const draft = $derived(app.draft);
  const series = $derived(draft.series);
  const unsaved = $derived(isUnsaved(draft));

  let message = $state(null);
  let savedFlash = $state(false);

  $effect(() => {
    // Any edit clears the previous message.
    JSON.stringify(series);
    message = null;
  });

  function back() {
    if (needsLeaveConfirmation(draft) && !confirm('Abandonner les modifications ?')) return;
    app.closeEditor();
  }

  function save() {
    const error = validationError(series);
    if (error) {
      message = error;
      return;
    }
    app.saveCurrentDraft();
    savedFlash = true;
    setTimeout(() => (savedFlash = false), 1500);
  }

  function run() {
    const error = runError(series);
    if (error) {
      message = error;
      return;
    }
    app.startSeries(series, { fromEditor: true });
  }

  function duplicate() {
    if (isModified(draft) && !confirm('Les modifications non enregistrées seront perdues. Dupliquer la série enregistrée ?')) return;
    app.duplicateSeries(series.id);
  }

  function remove() {
    const saved = app.findSeries(series.id);
    if (!confirm(`Supprimer la série « ${saved?.name ?? series.name} » ?`)) return;
    app.deleteSeries(series.id);
    app.closeEditor();
  }

  function setRepeat(block, value) {
    block.repeat = Math.min(MAX_REPEAT, Math.max(MIN_REPEAT, value));
  }

  function setPrep(event) {
    const value = Math.round(Number(event.currentTarget.value) || 0);
    series.prepSeconds = Math.min(MAX_PREP_SECONDS, Math.max(0, value));
    event.currentTarget.value = series.prepSeconds;
  }
</script>

<main class="page editor">
  <header class="topbar">
    <button class="ghost" onclick={back}>‹ Retour</button>
    <h1>{draft.persisted ? 'Modifier la série' : 'Nouvelle série'}</h1>
  </header>

  <label class="field">
    <span>Nom</span>
    <input type="text" maxlength="60" placeholder="Ex. Fractionné 30/10" bind:value={series.name} />
  </label>

  <label class="field prep">
    <span>Préparation avant la première étape (secondes)</span>
    <input type="number" inputmode="numeric" min="0" max={MAX_PREP_SECONDS} value={series.prepSeconds} onchange={setPrep} />
  </label>

  <fieldset class="field colors">
    <legend>Couleur</legend>
    <div class="swatches">
      {#each SERIES_COLORS as color (color.id)}
        <label class="swatch" style:--swatch="var(--series-{color.id})" title={color.label}>
          <input type="radio" name="series-color" value={color.id} aria-label={color.label} bind:group={series.color} />
        </label>
      {/each}
    </div>
  </fieldset>

  <h2>Étapes</h2>
  {#if series.items.length === 0}
    <p class="muted">Ajoutez des étapes, ou un bloc d'étapes à répéter.</p>
  {/if}

  <ol class="items">
    {#each series.items as item, index (item.id)}
      <li>
        {#if item.type === 'block'}
          <div class="block">
            <div class="row block-head">
              <span class="grow">Bloc répété</span>
              <button class="icon" aria-label="Une répétition de moins" onclick={() => setRepeat(item, item.repeat - 1)}>−</button>
              <span class="repeat">× {item.repeat}</span>
              <button class="icon" aria-label="Une répétition de plus" onclick={() => setRepeat(item, item.repeat + 1)}>+</button>
            </div>
            <div class="row block-tools">
              <button class="ghost icon" aria-label="Monter le bloc" disabled={index === 0} onclick={() => move(series.items, index, -1)}>↑</button>
              <button class="ghost icon" aria-label="Descendre le bloc" disabled={index === series.items.length - 1} onclick={() => move(series.items, index, 1)}>↓</button>
              <button class="ghost danger" onclick={() => series.items.splice(index, 1)}>Supprimer le bloc</button>
            </div>
            <ol class="items nested">
              {#each item.steps as step, stepIndex (step.id)}
                <li>
                  <StepRow
                    {step}
                    first={stepIndex === 0}
                    last={stepIndex === item.steps.length - 1}
                    onmove={(delta) => move(item.steps, stepIndex, delta)}
                    onremove={() => item.steps.splice(stepIndex, 1)}
                  />
                </li>
              {/each}
            </ol>
            <button class="add" onclick={() => item.steps.push(createStep('', 30))}>+ Étape dans le bloc</button>
          </div>
        {:else}
          <StepRow
            step={item}
            first={index === 0}
            last={index === series.items.length - 1}
            onmove={(delta) => move(series.items, index, delta)}
            onremove={() => series.items.splice(index, 1)}
          />
        {/if}
      </li>
    {/each}
  </ol>

  <div class="row adders">
    <button class="grow" onclick={() => series.items.push(createStep('', 30))}>+ Étape</button>
    <button class="grow" onclick={() => series.items.push(createBlock())}>+ Bloc répété</button>
  </div>

  <p class="total muted">
    Durée totale : {formatDuration(totalSeconds(series))} · {stepCount(series)} étape{stepCount(series) > 1 ? 's' : ''}
  </p>

  {#if draft.persisted}
    <div class="row manage">
      <button class="grow" onclick={duplicate}>Dupliquer</button>
      <button class="grow danger" onclick={remove}>Supprimer</button>
    </div>
  {/if}

  <footer class="actions">
    {#if message}<p class="error">{message}</p>{/if}
    <p class={["status", { unsaved }]}>
      {#if savedFlash}Série enregistrée{:else if unsaved}Non enregistrée{:else}Enregistrée{/if}
    </p>
    <div class="row">
      <button class="grow" onclick={run}>Lancer</button>
      <button class="grow primary" disabled={!unsaved} onclick={save}>Enregistrer</button>
    </div>
  </footer>
</main>

<style>
  .editor { padding-bottom: calc(10rem + var(--safe-bottom)); }
  .prep input { max-width: 8rem; }
  .colors { border: 0; margin: 0 0 1rem; padding: 0; min-width: 0; }
  .colors legend { padding: 0; color: var(--muted); font-size: 0.9rem; margin-bottom: 0.3rem; }
  .swatches { display: flex; flex-wrap: wrap; gap: 0.6rem; }
  .swatch {
    position: relative;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: var(--swatch);
    border: 3px solid var(--bg);
    box-shadow: 0 0 0 2px var(--border);
    cursor: pointer;
  }
  .swatch:has(input:checked) { box-shadow: 0 0 0 3px var(--text); }
  .swatch:has(input:focus-visible) { outline: 2px solid var(--accent); outline-offset: 4px; }
  .swatch input { position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0; pointer-events: none; }
  .items { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; }
  .nested { margin: 0.75rem 0; }
  .block { border: 2px solid var(--accent); border-radius: var(--radius); padding: 0.75rem; }
  .block-head { font-weight: 600; }
  .block-tools { justify-content: flex-end; margin-top: 0.25rem; }
  .repeat { font-size: 1.3rem; font-weight: 700; min-width: 3.2rem; text-align: center; font-variant-numeric: tabular-nums; }
  .add { width: 100%; }
  .adders { margin-top: 1rem; }
  .total { margin: 1rem 0; }
  .manage { margin-top: 1rem; }
  .actions {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 0.75rem calc(1rem + var(--safe-right)) calc(0.75rem + var(--safe-bottom)) calc(1rem + var(--safe-left));
    background: color-mix(in srgb, var(--bg) 92%, transparent);
    border-top: 1px solid var(--border);
    backdrop-filter: blur(8px);
  }
  .actions .row { max-width: 640px; margin: 0 auto; }
  .actions p { max-width: 640px; margin: 0 auto 0.5rem; font-size: 0.9rem; }
  .status { color: var(--muted); }
  .status.unsaved { color: var(--wait); }
</style>
