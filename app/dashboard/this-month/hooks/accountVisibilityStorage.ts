// Browser localStorage persistence helper for Account Safe Balances hidden banks and filter preset.

export type AccountVisibilityPreset = 'active' | 'checking' | 'all';

export interface StoredAccountVisibility {
  hiddenAccountIds: Record<string, boolean>;
  accountPreset: AccountVisibilityPreset;
}

const STORAGE_KEY = 'moneydumb:this-month:account-visibility:v1';
const VALID_PRESETS: ReadonlySet<string> = new Set(['active', 'checking', 'all']);

function pruneHiddenMap(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const clean: Record<string, boolean> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof key === 'string' && key.length > 0 && val === true) {
      clean[key] = true;
    }
  }
  return clean;
}

export function readAccountVisibility(): StoredAccountVisibility | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const preset =
      typeof parsed.accountPreset === 'string' && VALID_PRESETS.has(parsed.accountPreset)
        ? (parsed.accountPreset as AccountVisibilityPreset)
        : 'all';
    const hiddenAccountIds = pruneHiddenMap(parsed.hiddenAccountIds);
    return {
      hiddenAccountIds,
      accountPreset: preset,
    };
  } catch {
    return null;
  }
}

export function writeAccountVisibility(prefs: StoredAccountVisibility): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: StoredAccountVisibility = {
      hiddenAccountIds: pruneHiddenMap(prefs.hiddenAccountIds),
      accountPreset: VALID_PRESETS.has(prefs.accountPreset) ? prefs.accountPreset : 'all',
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode restrictions gracefully.
  }
}
