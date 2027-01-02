import { SE_CATALOG } from './audio';
import { BGM_50_TRACKS, type BgmTrackDef } from './bgmTracks';

/**
 * Single-entry audio pack registry for future lightweight Web Audio expansion.
 * Adding new synthesized tracks only appends compact JSON-like recipes (~0.5-1KB each),
 * keeping single-file HTML/GAS bundles ultra-small with zero external MP3 dependencies.
 */
const EXTRA_BGM_TRACKS: BgmTrackDef[] = [];

export function registerExtraBgmTracks(tracks: BgmTrackDef[]): void {
  for (const t of tracks) {
    if (!EXTRA_BGM_TRACKS.some((x) => x.id === t.id)) {
      EXTRA_BGM_TRACKS.push(t);
    }
  }
}

export function getAllBgmTracks(): BgmTrackDef[] {
  return [...BGM_50_TRACKS, ...EXTRA_BGM_TRACKS];
}

export function getAudioBudgetStats(): {
  bgmTrackCount: number;
  seCount: number;
  estimatedRecipeBytes: number;
} {
  const allTracks = getAllBgmTracks();
  return {
    bgmTrackCount: allTracks.length,
    seCount: SE_CATALOG.length,
    estimatedRecipeBytes:
      JSON.stringify(allTracks).length + JSON.stringify(SE_CATALOG).length,
  };
}
