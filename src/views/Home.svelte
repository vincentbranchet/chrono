<script>
  import { app } from '../lib/app.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import { formatDuration } from '../lib/duration.js';
  import { stepCount, totalSeconds } from '../lib/series.js';
  import DurationInput from '../components/DurationInput.svelte';

  let timerSeconds = $state(app.settings.lastTimerSeconds);

  function stepsLabel(series) {
    const n = stepCount(series);
    return n > 1 ? `${n} étapes` : `${n} étape`;
  }
</script>

<main class="page">
  <header class="topbar">
    <h1>Chrono</h1>
    <button class="ghost icon" aria-label="Réglages" onclick={() => router.go('/settings')}>
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z"/></svg>
    </button>
  </header>

  <section class="card timer">
    <h2 class="first">Minuteur</h2>
    <div class="timer-row">
      <DurationInput bind:value={timerSeconds} large label="Durée du minuteur" />
    </div>
    <button class="primary big" onclick={() => app.startTimer(timerSeconds)}>Démarrer</button>
  </section>

  <h2>Séries</h2>
  {#if app.series.length === 0}
    <p class="muted">Aucune série enregistrée. Créez-en une : échauffement, fractionné, gainage…</p>
  {:else}
    <ul class="series">
      {#each app.series as series (series.id)}
        <li>
          <button class="launch" onclick={() => app.startSeries(series)}>
            <span class="name">
              <span class="dot" style:background="var(--series-{series.color})" aria-hidden="true"></span>{series.name}
            </span>
            <span class="muted">{formatDuration(totalSeconds(series))} · {stepsLabel(series)}</span>
          </button>
          <button class="edit" onclick={() => app.openSeries(series.id)}>Modifier</button>
        </li>
      {/each}
    </ul>
  {/if}
  <button class="new" onclick={() => app.openNewSeries()}>+ Nouvelle série</button>
</main>

<style>
  .timer { display: flex; flex-direction: column; gap: 1rem; }
  .first { margin-top: 0; }
  .timer-row { display: flex; justify-content: center; }
  .series { list-style: none; margin: 0 0 1rem; padding: 0; display: flex; flex-direction: column; gap: 0.6rem; }
  .series li { display: flex; gap: 0.5rem; }
  .launch {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.15rem;
    text-align: left;
    min-height: 68px;
    background: var(--surface);
  }
  .launch .name { font-size: 1.15rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
  .dot { display: inline-block; width: 0.7em; height: 0.7em; border-radius: 50%; margin-right: 0.5em; vertical-align: 0.05em; }
  .launch .muted { font-weight: 400; font-size: 0.9rem; }
  .edit { background: var(--surface); font-weight: 500; }
  .new { width: 100%; }
</style>
