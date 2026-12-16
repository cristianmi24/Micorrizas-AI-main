(() => {
  const storageKey = 'micorrizas-theme-mode';
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const listeners = new Set();

  const readMode = () => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // The system preference still works when storage is blocked.
    }
    return 'system';
  };

  let mode = readMode();
  const applyTheme = () => {
    document.documentElement.classList.toggle('dark', mode === 'dark' || (mode === 'system' && systemTheme.matches));
  };

  const updateMode = (next) => {
    if (next === mode) return;
    mode = next;
    applyTheme();
    listeners.forEach((listener) => listener());
  };

  window.micorrizasTheme = {
    getMode: () => mode,
    setMode(next) {
      if (next !== 'system' && next !== 'light' && next !== 'dark') return;
      updateMode(next);
      try {
        if (next === 'system') localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, next);
      } catch {
        // The chosen theme applies for the current page without storage.
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  applyTheme();
  systemTheme.addEventListener('change', applyTheme);
  window.addEventListener('storage', (event) => {
    if (event.key === storageKey || event.key === null) updateMode(readMode());
  });
})();
