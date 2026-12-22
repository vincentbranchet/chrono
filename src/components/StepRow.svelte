<script>
  // One step of the editor. `step` is part of the draft (deep reactive state): edited in place.
  import DurationInput from './DurationInput.svelte';
  import { STEP_COLORS } from '../lib/series.js';

  let { step, first = false, last = false, onmove, onremove } = $props();

  const isWait = $derived(step.seconds === null);

  function toggleWait() {
    step.seconds = isWait ? 30 : null;
  }
</script>

<div class="step">
  <div class="row">
    <input class="grow" type="text" placeholder="Nom (facultatif)" maxlength="60" bind:value={step.name} />
    <button class="ghost icon" aria-label="Monter" disabled={first} onclick={() => onmove(-1)}>↑</button>
    <button class="ghost icon" aria-label="Descendre" disabled={last} onclick={() => onmove(1)}>↓</button>
    <button class="ghost icon danger" aria-label="Supprimer l'étape" onclick={onremove}>✕</button>
  </div>
  <div class="row timing">
    {#if isWait}
      <span class="wait">Attend un appui pour continuer</span>
    {:else}
      <DurationInput bind:value={step.seconds} label="Durée de l'étape" />
    {/if}
    <label class="toggle">
      <input type="checkbox" checked={isWait} onchange={toggleWait} />
      Attente
    </label>
  </div>
  {#if !isWait}
    <!-- A wait step shows no digits: its colour would not be visible, so it is not offered. -->
    <div class="row swatches" role="radiogroup" aria-label="Couleur de l'étape">
      {#each STEP_COLORS as color (color.id)}
        <label class="swatch" style:--swatch="var(--step-{color.id})" title={color.label}>
          <input type="radio" name="color-{step.id}" value={color.id} aria-label={color.label} bind:group={step.color} />
        </label>
      {/each}
    </div>
  {/if}
</div>

<style>
  .step { display: flex; flex-direction: column; gap: 0.5rem; padding: 0.75rem; background: var(--surface-2); border-radius: 12px; }
  .timing { justify-content: space-between; flex-wrap: wrap; }
  .wait { color: var(--wait); min-height: 44px; display: flex; align-items: center; }
  .toggle { display: flex; align-items: center; gap: 0.4rem; color: var(--muted); min-height: 44px; }
  .swatches { gap: 0.5rem; flex-wrap: wrap; }
  .swatch {
    position: relative;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: var(--swatch);
    border: 3px solid var(--surface-2);
    box-shadow: 0 0 0 2px var(--border);
    cursor: pointer;
  }
  .swatch:has(input:checked) { box-shadow: 0 0 0 3px var(--text); }
  .swatch:has(input:focus-visible) { outline: 2px solid var(--accent); outline-offset: 4px; }
  .swatch input { position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0; pointer-events: none; }
  .toggle input { width: 1.3rem; height: 1.3rem; min-height: 0; accent-color: var(--accent); }
</style>
