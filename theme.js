(() => {
  'use strict';

  const storageKey = 'mySite.theme';
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  let preference = null;
  let toggle;

  function parsePreference(value) {
    return value === 'light' || value === 'dark' ? value : null;
  }

  try {
    preference = parsePreference(window.localStorage.getItem(storageKey));
  } catch {
    // The theme can still be changed for this page when storage is unavailable.
  }

  function applyTheme() {
    const theme = preference ?? (systemTheme.matches ? 'dark' : 'light');
    root.dataset.theme = theme;
    if (toggle) {
      toggle.textContent = theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';
    }
  }

  applyTheme();
  systemTheme.addEventListener('change', applyTheme);
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) {
      preference = parsePreference(event.newValue);
      applyTheme();
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.querySelector('[data-theme-toggle]');
    if (!toggle) return;

    toggle.addEventListener('click', () => {
      preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      try {
        window.localStorage.setItem(storageKey, preference);
      } catch {
        // Keep the current selection for this page.
      }
    });

    applyTheme();
    toggle.hidden = false;
  });
})();
