// Minimal hash router (#/edit, #/run…): works offline and with the system back button.
// go() updates the route synchronously; hashchange covers the back / forward buttons.

function parse() {
  return location.hash.replace(/^#/, '') || '/';
}

class Router {
  path = $state(parse());
  #listeners = new Set();

  constructor() {
    window.addEventListener('hashchange', () => this.#set(parse()));
  }

  go(path, { replace = false } = {}) {
    if (replace) location.replace('#' + path);
    else location.hash = '#' + path;
    this.#set(path);
  }

  /** listener(from, to) is called after every route change. Returns an unsubscribe function. */
  onChange(listener) {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #set(path) {
    // The hashchange event that follows go() finds the route already set.
    if (path === this.path) return;
    const from = this.path;
    this.path = path;
    for (const listener of this.#listeners) listener(from, path);
  }
}

export const router = new Router();
