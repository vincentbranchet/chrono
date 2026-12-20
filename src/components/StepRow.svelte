<script>
  // One step of the editor. `step` is part of the draft (deep reactive state): edited in place.
  import DurationInput from './DurationInput.svelte';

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
</div>

<style>
  .step { display: flex; flex-direction: column; gap: 0.5rem; padding: 0.75rem; background: var(--surface-2); border-radius: 12px; }
  .timing { justify-content: space-between; flex-wrap: wrap; }
  .wait { color: var(--wait); min-height: 44px; display: flex; align-items: center; }
  .toggle { display: flex; align-items: center; gap: 0.4rem; color: var(--muted); min-height: 44px; }
  .toggle input { width: 1.3rem; height: 1.3rem; min-height: 0; accent-color: var(--accent); }
</style>
