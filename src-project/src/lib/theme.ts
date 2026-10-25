/**
 * Appearance theme — Light (default, the white system) / Dark.
 *
 * Owner order Oct 24, 2026 added the Light theme as a user option with
 * Dark as the default. Owner order Oct 25, 2026 (white-system build)
 * PROMOTES the white system to the face: Light is now the default —
 * the app opens in the same white system as the welcome door — and
 * Dark stays available in Settings → Theme. The choice is per-device
 * (localStorage), applies instantly (a `data-theme` attribute on
 * <html> that index.css keys the whole light layer on), and survives
 * reload — the inline bootstrap in index.html re-applies it before
 * first paint so there is no flash. Only an explicit stored 'dark'
 * choice keeps a device on the dark skin.
 */
export type AppTheme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'aa_theme_v1';
export const DEFAULT_THEME: AppTheme = 'light';

export function readStoredTheme(): AppTheme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyTheme(theme: AppTheme): void {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#eef2f8' : '#000000');
}

export function setTheme(theme: AppTheme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* private mode etc. — the attribute still applies for this session */
  }
  applyTheme(theme);
}
