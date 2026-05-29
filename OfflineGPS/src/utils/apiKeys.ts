/**
 * apiKeys.ts
 *
 * Central place for all API keys. Keys are persisted in AsyncStorage so the
 * user can set / update them inside the app on their phone without rebuilding.
 *
 * Usage:
 *   const key = await getKey('maptiler');
 *   await setKey('maptiler', 'abc123');
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Key names ────────────────────────────────────────────────────────────────

export type ApiKeyName = 'maptiler' | 'osrm' | 'nominatim';

const STORAGE_PREFIX = '@alexmaps_apikey_';

// Built-in fallback values (public / demo endpoints)
const DEFAULTS: Record<ApiKeyName, string> = {
  maptiler:  '',                               // user must supply a free key
  osrm:      'http://router.project-osrm.org', // public demo — limited, use self-hosted for offline
  nominatim: 'https://nominatim.openstreetmap.org', // public — rate-limited
};

// In-memory cache so we don't hit AsyncStorage on every route call
const cache: Partial<Record<ApiKeyName, string>> = {};

// ─── Public API ───────────────────────────────────────────────────────────────

export async function getKey(name: ApiKeyName): Promise<string> {
  if (cache[name] !== undefined) return cache[name]!;
  try {
    const stored = await AsyncStorage.getItem(STORAGE_PREFIX + name);
    const value = stored ?? DEFAULTS[name];
    cache[name] = value;
    return value;
  } catch {
    return DEFAULTS[name];
  }
}

export async function setKey(name: ApiKeyName, value: string): Promise<void> {
  const trimmed = value.trim();
  cache[name] = trimmed;
  try {
    await AsyncStorage.setItem(STORAGE_PREFIX + name, trimmed);
  } catch (e) {
    console.warn('[apiKeys] Failed to persist key:', name, e);
  }
}

export async function clearKey(name: ApiKeyName): Promise<void> {
  delete cache[name];
  try {
    await AsyncStorage.removeItem(STORAGE_PREFIX + name);
  } catch {}
}

export async function getAllKeys(): Promise<Record<ApiKeyName, string>> {
  const [maptiler, osrm, nominatim] = await Promise.all([
    getKey('maptiler'),
    getKey('osrm'),
    getKey('nominatim'),
  ]);
  return { maptiler, osrm, nominatim };
}

// MapTiler full style URL helper
export function maptilerStyleUrl(key: string, style = 'dataviz-dark'): string {
  if (!key) return ''; // will fall back to OSM raster in MapScreen
  return `https://api.maptiler.com/maps/${style}/style.json?key=${key}`;
}
