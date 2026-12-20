<script>
  import { onMount } from 'svelte';
  import { app } from './lib/app.svelte.js';
  import { router } from './lib/router.svelte.js';
  import { needsLeaveConfirmation } from './lib/editor.js';
  import Home from './views/Home.svelte';
  import Editor from './views/Editor.svelte';
  import RunScreen from './views/RunScreen.svelte';
  import Settings from './views/Settings.svelte';

  app.init();

  onMount(() =>
    router.onChange((from, to) => {
      // System back button out of the editor: same confirmation as the in-app button.
      if (from === '/edit' && to !== '/edit' && to !== '/run' && app.draft) {
        if (needsLeaveConfirmation(app.draft) && !confirm('Abandonner les modifications ?')) {
          router.go('/edit');
          return;
        }
        app.draft = null;
      }
      // Leaving the run screen ends the run.
      if (from === '/run' && to !== '/run') app.session = null;
    }),
  );

  // Screens that need in-memory state fall back to the home screen after a reload.
  $effect(() => {
    if (router.path === '/edit' && !app.draft) router.go('/', { replace: true });
    if (router.path === '/run' && !app.session) router.go('/', { replace: true });
  });
</script>

{#if app.loadError}
  <main class="page">
    <h1>Chrono</h1>
    <p class="error">{app.loadError}</p>
  </main>
{:else if router.path === '/edit' && app.draft}
  <Editor />
{:else if router.path === '/run' && app.session}
  {#key app.session}<RunScreen />{/key}
{:else if router.path === '/settings'}
  <Settings />
{:else}
  <Home />
{/if}
