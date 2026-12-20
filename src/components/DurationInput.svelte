<script>
  // Minutes + seconds input, bound to a number of seconds.
  import { joinSeconds, splitSeconds } from '../lib/duration.js';

  let { value = $bindable(0), min = 1, large = false, label = 'Durée' } = $props();

  let minutes = $state(0);
  let seconds = $state(0);

  $effect(() => {
    const parts = splitSeconds(value);
    minutes = parts.minutes;
    seconds = parts.seconds;
  });

  function commit() {
    value = Math.max(min, joinSeconds(minutes, seconds));
    const parts = splitSeconds(value);
    minutes = parts.minutes;
    seconds = parts.seconds;
  }

  function selectAll(event) {
    event.currentTarget.select();
  }
</script>

<div class={["duration", { large }]} role="group" aria-label={label}>
  <input
    type="number"
    inputmode="numeric"
    min="0"
    max="99"
    aria-label="Minutes"
    bind:value={minutes}
    onchange={commit}
    onfocus={selectAll}
  />
  <span class="unit">min</span>
  <input
    type="number"
    inputmode="numeric"
    min="0"
    max="59"
    aria-label="Secondes"
    bind:value={seconds}
    onchange={commit}
    onfocus={selectAll}
  />
  <span class="unit">s</span>
</div>

<style>
  .duration { display: flex; align-items: center; gap: 0.35rem; }
  input { width: 4.2rem; text-align: center; font-variant-numeric: tabular-nums; padding: 0.5rem 0.25rem; }
  .unit { color: var(--muted); }
  .large input { width: 5.5rem; font-size: 2rem; min-height: 64px; font-weight: 700; }
  .large .unit { font-size: 1.1rem; }
</style>
