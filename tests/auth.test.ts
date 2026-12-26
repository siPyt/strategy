import { beforeEach, describe, expect, it } from 'vitest';
import {
  AUTH_STORAGE_KEY,
  authenticate,
  isAuthenticated,
  signOut,
} from '../src/app/services/auth.service';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

describe('War Room login authentication', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: new MemoryStorage(),
      configurable: true,
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: new MemoryStorage(),
      configurable: true,
    });
  });

  it('starts locked and rejects blank or invalid credentials', () => {
    expect(isAuthenticated()).toBe(false);

    const empty = authenticate('', '');
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.error).toMatch(/Enter both/);
    expect(isAuthenticated()).toBe(false);

    const badPass = authenticate('admin123', 'wrong');
    expect(badPass.ok).toBe(false);
    if (!badPass.ok) expect(badPass.error).toMatch(/Access denied/);

    const badUser = authenticate('commander', 'admin123');
    expect(badUser.ok).toBe(false);
    expect(isAuthenticated()).toBe(false);
  });

  it('authorizes admin123 / admin123, respects remember-device and signs out cleanly', () => {
    const res = authenticate('  admin123  ', 'admin123', true);
    expect(res.ok).toBe(true);
    expect(isAuthenticated()).toBe(true);
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeTruthy();
    expect(sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeTruthy();

    signOut();
    expect(isAuthenticated()).toBe(false);
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();

    // Session-only login (remember = false) does not persist to localStorage
    const sessionOnly = authenticate('admin123', 'admin123', false);
    expect(sessionOnly.ok).toBe(true);
    expect(isAuthenticated()).toBe(true);
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeTruthy();
  });
});
