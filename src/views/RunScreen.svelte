<script>
  import { onMount } from 'svelte';
  import { app } from '../lib/app.svelte.js';
  import { Run } from '../lib/engine.js';
  import { expandSeries } from '../lib/series.js';
  import { formatDuration, formatRemaining } from '../lib/duration.js';
  import { isUnsaved } from '../lib/editor.js';
  import { cancelCues, resumeAudio, scheduleCues, unlockAudio } from '../lib/audio.js';
  import { allowSleep, keepAwake } from '../lib/wakeLock.js';

  // Cues are scheduled on the audio clock this far ahead; past cues are never replayed.
  const LOOKAHEAD_MS = 1500;
  const LATE_MS = 150;

  const session = app.session;
  const segments = expandSeries(session.series);
  const run = new Run(segments);
  const timedSteps = segments.filter((s) => s.kind === 'step').length;

  // View state, refreshed from the engine on every frame.
  let view = $state(snapshot(0));
  let wakeLockFailed = $state(false);
  let showSilentHint = $state(isIOS() && !app.settings.silentHintShown);

  function snapshot(now) {
    const current = run.current;
    const remaining = run.remaining(now);
    return {
      status: run.status,
      kind: current?.kind,
      name: current?.kind === 'prep' ? 'Préparation' : current?.name || (session.series.items.length === 1 ? '' : 'Étape'),
      color: current?.color,
      remaining,
      text: remaining === null ? '' : formatRemaining(remaining),
      last: run.status === 'running' && remaining !== null && remaining <= 3000,
      progress: current?.durationMs ? 1 - (remaining ?? 0) / current.durationMs : 0,
      round: current?.round,
      rounds: current?.rounds,
      position: segments.slice(0, run.index + 1).filter((s) => s.kind === 'step').length,
      next: run.next,
      elapsedTotal: run.elapsedTotal,
    };
  }

  function tick() {
    const now = performance.now();
    run.update(now);
    if (run.status === 'running') scheduleCues(run.cuesBetween(now - LATE_MS, now + LOOKAHEAD_MS), now);
    if (run.status === 'finished' && view.status !== 'finished') allowSleep();
    view = snapshot(now);
  }

  function pause() {
    run.pause(performance.now());
    cancelCues();
    tick();
  }

  function resume() {
    unlockAudio();
    run.resume(performance.now());
    tick();
  }

  function advance() {
    unlockAudio();
    run.advance(performance.now());
    tick();
  }

  function dismissSilentHint() {
    showSilentHint = false;
    app.saveSettings({ silentHintShown: true });
  }

  function isIOS() {
    return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  onMount(() => {
    run.start(performance.now());
    keepAwake().then((held) => (wakeLockFailed = !held));

    let frame = requestAnimationFrame(function loop() {
      tick();
      frame = requestAnimationFrame(loop);
    });
    // Backup when animation frames are throttled (low power mode).
    const interval = setInterval(tick, 250);

    function onVisibility() {
      if (document.visibilityState === 'visible') {
        resumeAudio();
        tick();
      }
    }
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      cancelCues();
      allowSleep();
    };
  });

  const digitsWidth = $derived.by(() => {
    // Approximate width of the text in em, for tabular digits: used to fill the screen.
    const digits = view.text.replace(':', '').length;
    const colons = view.text.includes(':') ? 1 : 0;
    return Math.max(2, digits) * 0.62 + colons * 0.32;
  });

  const nextLabel = $derived.by(() => {
    if (!view.next) return timedSteps > 1 ? 'Dernière étape' : '';
    const name = view.next.name || 'Étape';
    if (view.next.durationMs === null) return `Ensuite : ${name} (attente)`;
    return `Ensuite : ${name} · ${formatDuration(view.next.durationMs / 1000)}`;
  });
</script>

{#if view.status === 'finished'}
  <main class="finished">
    <h1>Terminé</h1>
    <p class="series-name">{session.series.name}</p>
    {#if view.elapsedTotal !== null}
      <p class="muted">Durée : {formatDuration(view.elapsedTotal / 1000)}</p>
    {/if}
    <div class="finish-actions">
      <button class="primary big" onclick={() => app.restartRun()}>Relancer</button>
      {#if session.fromEditor && app.draft}
        <button class="big" onclick={() => app.endRun()}>
          {isUnsaved(app.draft) ? 'Retour à l’éditeur pour enregistrer' : 'Retour à l’éditeur'}
        </button>
      {:else}
        <button class="big" onclick={() => app.endRun()}>Accueil</button>
      {/if}
    </div>
  </main>
{:else}
  <main
    class={['run', view.status, { prep: view.kind === 'prep', last: view.last }]}
    style:--step-color={view.color ? `var(--step-${view.color})` : null}
  >
    <div class="progress" style:transform="scaleX({view.progress})"></div>

    <header class="info">
      <p class="name">{view.name}</p>
      <p class="meta">
        {#if view.rounds}<span class="round">{view.round} / {view.rounds}</span>{/if}
        {#if timedSteps > 1 && view.kind === 'step'}<span>Étape {view.position} / {timedSteps}</span>{/if}
      </p>
    </header>

    {#if view.status === 'waiting'}
      <button class="clock wait-area" onclick={advance}>
        <span class="wait-text">Appuyer pour continuer</span>
      </button>
    {:else}
      <div class="clock" aria-live="off">
        <span class="digits" style:--width={digitsWidth}>{view.text}</span>
      </div>
    {/if}

    <footer class="controls">
      <p class="next">{nextLabel}</p>
      {#if showSilentHint}
        <p class="hint">
          Sur iPhone, les bips sont coupés en mode silencieux.
          <button class="ghost" onclick={dismissSilentHint}>OK</button>
        </p>
      {/if}
      {#if wakeLockFailed}
        <p class="hint">L'écran risque de se mettre en veille : ce navigateur ne permet pas de le garder allumé.</p>
      {/if}
      {#if view.status === 'paused'}
        <div class="row buttons">
          <button class="big stop" onclick={() => app.endRun()}>Arrêter</button>
          <button class="big primary" onclick={resume}>Reprendre</button>
        </div>
      {:else if view.status === 'running'}
        <button class="big pause" onclick={pause}>Pause</button>
      {/if}
    </footer>
  </main>
{/if}

<style>
  .run {
    --state: var(--step-color, var(--text));
    position: fixed;
    inset: 0;
    display: grid;
    grid-template-rows: auto 1fr auto;
    padding: calc(0.5rem + var(--safe-top)) calc(1rem + var(--safe-right)) calc(1rem + var(--safe-bottom)) calc(1rem + var(--safe-left));
    background: var(--bg);
    user-select: none;
    -webkit-user-select: none;
  }
  .run.prep { --state: var(--prep); }
  .run.last { --state: var(--last); }
  .run.waiting { --state: var(--wait); }
  .run.paused { --state: var(--muted); }

  .progress {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: calc(6px + var(--safe-top));
    background: var(--state);
    transform-origin: left;
  }

  .info { text-align: center; padding-top: 0.75rem; }
  .name {
    margin: 0;
    font-size: clamp(1.8rem, 9vw, 4rem);
    font-weight: 800;
    color: var(--state);
    line-height: 1.1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-height: 1.1em;
  }
  .meta { margin: 0.25rem 0 0; display: flex; justify-content: center; gap: 1.25rem; color: var(--muted); font-size: clamp(1rem, 4.5vw, 1.6rem); font-weight: 600; }
  .round { color: var(--text); }

  .clock {
    container-type: size;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 0;
    overflow: hidden;
  }
  .digits {
    font-size: min(calc(94cqw / var(--width)), 88cqh);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    line-height: 1;
    color: var(--state);
  }
  .paused .digits { opacity: 0.55; }

  .wait-area {
    border: 3px dashed var(--wait);
    background: transparent;
    border-radius: 24px;
    margin: 1rem 0;
  }
  .wait-text { font-size: clamp(1.6rem, 8cqw, 4rem); color: var(--wait); font-weight: 800; text-align: center; }

  .controls { display: flex; flex-direction: column; gap: 0.75rem; }
  .next { margin: 0; text-align: center; color: var(--muted); font-size: clamp(1rem, 4.5vw, 1.5rem); }
  .hint { margin: 0; text-align: center; color: var(--wait); font-size: 0.95rem; }
  .hint button { min-height: 36px; padding: 0.2rem 0.6rem; color: var(--wait); }
  .pause, .buttons .big { min-height: 84px; font-size: 1.6rem; }
  .buttons { gap: 0.75rem; }
  .buttons .big { flex: 1; }
  .stop { color: var(--danger); }

  @media (orientation: landscape) and (max-height: 600px) {
    .run { grid-template-columns: 1fr auto; grid-template-rows: auto 1fr; column-gap: 1rem; }
    .info { grid-column: 1 / -1; padding-top: 0.25rem; }
    .name { font-size: clamp(1.4rem, 7vh, 2.5rem); }
    .meta { font-size: clamp(0.9rem, 5vh, 1.3rem); }
    .controls { justify-content: flex-end; width: min(30vw, 260px); }
    .next { font-size: 1rem; }
    .pause, .buttons .big { min-height: 72px; }
    .buttons { flex-direction: column; }
    .buttons .big { width: 100%; }
  }

  .finished {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: calc(1rem + var(--safe-top)) 1.5rem calc(1rem + var(--safe-bottom));
    text-align: center;
  }
  .finished h1 { font-size: clamp(3rem, 15vw, 6rem); color: var(--accent); }
  .series-name { font-size: 1.4rem; margin: 0; }
  .finish-actions { display: flex; flex-direction: column; gap: 0.75rem; width: min(100%, 420px); margin-top: 2rem; }
</style>
