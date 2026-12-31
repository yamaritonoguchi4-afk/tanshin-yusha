import type { CustomMapData, EnemyRole, EnemyRoleStats } from './types';

const STORAGE_KEYS = {
  weapons: 'sheetant_editor_weapon_overrides_v1',
  armors: 'sheetant_editor_armor_overrides_v1',
  enemies: 'sheetant_editor_enemy_overrides_v1',
  maps: 'sheetant_editor_custom_maps_v1',
} as const;

type Listener = () => void;
const listeners = new Set<Listener>();

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

// Keep loose partial records here so editorStore has zero circular dependency on catalog.ts
export type RawOverrideMap = Record<string, Record<string, unknown>>;

let weaponOverrides: RawOverrideMap = safeReadJson<RawOverrideMap>(STORAGE_KEYS.weapons, {});
let armorOverrides: RawOverrideMap = safeReadJson<RawOverrideMap>(STORAGE_KEYS.armors, {});
let enemyOverrides: Partial<Record<EnemyRole, Partial<EnemyRoleStats>>> = safeReadJson(
  STORAGE_KEYS.enemies,
  {}
);
let customMaps: Record<number, CustomMapData> = safeReadJson(STORAGE_KEYS.maps, {});

function notify(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // Ignore subscriber error
    }
  }
}

export function subscribeEditorStore(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// --- Weapon overrides ---
export function getWeaponOverrides(): RawOverrideMap {
  return weaponOverrides;
}

export function setWeaponOverride(id: string, patch: Record<string, unknown>): void {
  const prev = weaponOverrides[id] || {};
  weaponOverrides = { ...weaponOverrides, [id]: { ...prev, ...patch } };
  safeWriteJson(STORAGE_KEYS.weapons, weaponOverrides);
  notify();
}

export function clearWeaponOverride(id: string): void {
  if (!weaponOverrides[id]) return;
  const next = { ...weaponOverrides };
  delete next[id];
  weaponOverrides = next;
  safeWriteJson(STORAGE_KEYS.weapons, weaponOverrides);
  notify();
}

export function clearAllWeaponOverrides(): void {
  weaponOverrides = {};
  safeWriteJson(STORAGE_KEYS.weapons, weaponOverrides);
  notify();
}

// --- Armor overrides ---
export function getArmorOverrides(): RawOverrideMap {
  return armorOverrides;
}

export function setArmorOverride(id: string, patch: Record<string, unknown>): void {
  const prev = armorOverrides[id] || {};
  armorOverrides = { ...armorOverrides, [id]: { ...prev, ...patch } };
  safeWriteJson(STORAGE_KEYS.armors, armorOverrides);
  notify();
}

export function clearArmorOverride(id: string): void {
  if (!armorOverrides[id]) return;
  const next = { ...armorOverrides };
  delete next[id];
  armorOverrides = next;
  safeWriteJson(STORAGE_KEYS.armors, armorOverrides);
  notify();
}

export function clearAllArmorOverrides(): void {
  armorOverrides = {};
  safeWriteJson(STORAGE_KEYS.armors, armorOverrides);
  notify();
}

// --- Enemy role overrides ---
export function getEnemyOverrides(): Partial<Record<EnemyRole, Partial<EnemyRoleStats>>> {
  return enemyOverrides;
}

export function setEnemyRoleOverride(role: EnemyRole, patch: Partial<EnemyRoleStats>): void {
  const prev = enemyOverrides[role] || {};
  enemyOverrides = { ...enemyOverrides, [role]: { ...prev, ...patch } };
  safeWriteJson(STORAGE_KEYS.enemies, enemyOverrides);
  notify();
}

export function clearEnemyRoleOverride(role: EnemyRole): void {
  if (!enemyOverrides[role]) return;
  const next = { ...enemyOverrides };
  delete next[role];
  enemyOverrides = next;
  safeWriteJson(STORAGE_KEYS.enemies, enemyOverrides);
  notify();
}

export function clearAllEnemyOverrides(): void {
  enemyOverrides = {};
  safeWriteJson(STORAGE_KEYS.enemies, enemyOverrides);
  notify();
}

// --- Custom stage maps ---
export function getCustomMap(stageId: number): CustomMapData | null {
  return customMaps[stageId] || null;
}

export function getAllCustomMaps(): Record<number, CustomMapData> {
  return customMaps;
}

export function saveCustomMap(data: CustomMapData): void {
  customMaps = { ...customMaps, [data.stageId]: data };
  safeWriteJson(STORAGE_KEYS.maps, customMaps);
  notify();
}

export function deleteCustomMap(stageId: number): void {
  if (!customMaps[stageId]) return;
  const next = { ...customMaps };
  delete next[stageId];
  customMaps = next;
  safeWriteJson(STORAGE_KEYS.maps, customMaps);
  notify();
}

export function getOverrideCounts(): {
  weapons: number;
  armors: number;
  enemies: number;
  maps: number;
} {
  return {
    weapons: Object.keys(weaponOverrides).length,
    armors: Object.keys(armorOverrides).length,
    enemies: Object.keys(enemyOverrides).length,
    maps: Object.keys(customMaps).length,
  };
}
