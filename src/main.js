import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { router } from './lib/router.svelte.js';

const app = mount(App, { target: document.getElementById('app') });

// Updates are activated (page reload) only on screens without anything to lose:
// never during a run, never in the editor.
const SAFE_PATHS = new Set(['/', '/settings']);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  import('virtual:pwa-register').then(({ registerSW }) => {
    let pending = false;
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        pending = true;
        applyIfSafe();
      },
    });
    function applyIfSafe() {
      if (pending && SAFE_PATHS.has(router.path)) updateSW(true);
    }
    router.onChange(applyIfSafe);
  });
}

export default app;
