export const AUTH_STORAGE_KEY = 'battleground.auth.v1';
const VALID_USER = 'admin123';
const VALID_PASS = 'admin123';
const SESSION_TOKEN = 'war-room-authorized-v1';

function readStorage(store: Storage | undefined): string | null {
  try {
    return store?.getItem(AUTH_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

function writeStorage(store: Storage | undefined, value: string | null) {
  try {
    if (!store) return;
    if (value === null) store.removeItem(AUTH_STORAGE_KEY);
    else store.setItem(AUTH_STORAGE_KEY, value);
  } catch {
    // Ignore private-browsing quota errors.
  }
}

/** True when the current browser session or remembered device has signed into the War Room. */
export function isAuthenticated(): boolean {
  const session = typeof sessionStorage !== 'undefined' ? readStorage(sessionStorage) : null;
  const local = typeof localStorage !== 'undefined' ? readStorage(localStorage) : null;
  return session === SESSION_TOKEN || local === SESSION_TOKEN;
}

/** Validates War Room credentials and persists the session when authorized. */
export function authenticate(
  username: string,
  password: string,
  remember = true,
): { ok: true } | { ok: false; error: string } {
  const cleanUser = username.trim();
  if (!cleanUser || !password) {
    return { ok: false, error: 'Enter both username and password.' };
  }
  if (cleanUser !== VALID_USER || password !== VALID_PASS) {
    return { ok: false, error: 'Access denied. Invalid username or password.' };
  }
  if (typeof sessionStorage !== 'undefined') writeStorage(sessionStorage, SESSION_TOKEN);
  if (typeof localStorage !== 'undefined') {
    writeStorage(localStorage, remember ? SESSION_TOKEN : null);
  }
  return { ok: true };
}

/** Clears active War Room authentication while preserving saved campaigns. */
export function signOut(): void {
  if (typeof sessionStorage !== 'undefined') writeStorage(sessionStorage, null);
  if (typeof localStorage !== 'undefined') writeStorage(localStorage, null);
}
