import { getRegionForStage } from '../regions';
import { REGION_01_02_LORE } from './region01_02';
import { REGION_03_04_LORE } from './region03_04';
import { REGION_05_06_LORE } from './region05_06';
import { REGION_07_08_LORE } from './region07_08';
import { REGION_09_10_LORE } from './region09_10';
import type { LoreNpcEntry, StageLoreKey } from './types';

export type { LoreNpcEntry, StageLoreKey } from './types';

const ALL_STAGE_LORE: Record<StageLoreKey, LoreNpcEntry[]> = {
  ...REGION_01_02_LORE,
  ...REGION_03_04_LORE,
  ...REGION_05_06_LORE,
  ...REGION_07_08_LORE,
  ...REGION_09_10_LORE,
};

/** Returns the 30 unique lore NPC entries for intel stages (episode 1 or 2 of any region). */
export function getStageLoreNpcs(stageId: number): LoreNpcEntry[] {
  const region = getRegionForStage(stageId);
  const ep = ((Math.max(1, stageId) - 1) % 10) + 1;
  if (ep !== 1 && ep !== 2) return [];
  const key = `${region.id}_${ep}` as StageLoreKey;
  return ALL_STAGE_LORE[key] || [];
}
