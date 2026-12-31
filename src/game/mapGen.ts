import { getCustomMap, getEnemyOverrides } from './editorStore';
import { getRegionForStage } from './regions';
import {
  BOSS_CELL,
  CustomMapData,
  Enemy,
  EnemyPart,
  EnemyRole,
  EnemyRoleStats,
  EnemyTier,
  IDLE_TURN_MAX_SEC,
  IDLE_TURN_MIN_SEC,
  Layer,
  MAP_SIZE,
  MID_BOSS_CELL,
  SPEEDS,
  StagePhaseKind,
  START_CELL,
} from './types';

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function randomTurnInterval(rng: () => number): number {
  return IDLE_TURN_MIN_SEC + rng() * (IDLE_TURN_MAX_SEC - IDLE_TURN_MIN_SEC);
}

export function isStageUnlocked(
  stageId: number,
  clearedStageIds: number[],
  bypassAll = false
): boolean {
  if (bypassAll) return true;
  if (stageId <= 1) return true;
  return clearedStageIds.includes(stageId - 1);
}

export function getStagePhaseKindForId(stageId: number): StagePhaseKind {
  const ep = ((Math.max(1, stageId) - 1) % 10) + 1;
  if (ep <= 4) return 'infiltration';
  if (ep <= 8) return 'defense';
  if (ep === 9) return 'allout';
  return 'boss_duel';
}

export const DEFAULT_ROLE_STATS: Record<EnemyRole, EnemyRoleStats> = {
  wall: {
    baseHp: 60,
    baseDamage: 0,
    speed: 0,
    weight: 9999, // 壁は動かない
    radius: 0.49,
    coneRange: 0,
    coneHalfAngle: 0,
    attackInterval: 99,
  },
  normal: {
    baseHp: 50,
    baseDamage: 8,
    speed: SPEEDS.ENEMY_NORMAL, // ~1.6 cells/s
    weight: 1.0, // 標準重さ: 爆風でよく吹き飛ぶ
    radius: 0.36,
    coneRange: 5.5,
    coneHalfAngle: Math.PI / 5, // 72° full cone
    attackInterval: 1.15,
  },
  gun: {
    baseHp: 45,
    baseDamage: 10,
    speed: SPEEDS.ENEMY_SLOW,
    weight: 0.85, // やや軽量
    radius: 0.36,
    coneRange: 7.2,
    coneHalfAngle: Math.PI / 6, // 60° full cone
    attackInterval: 1.65,
  },
  sword: {
    baseHp: 65,
    baseDamage: 14,
    speed: SPEEDS.ENEMY_FAST,
    weight: 1.2,
    radius: 0.38,
    coneRange: 5.2,
    coneHalfAngle: Math.PI / 4.5, // 80° full cone
    attackInterval: 0.95,
  },
  shield: {
    baseHp: 110,
    baseDamage: 10,
    speed: SPEEDS.ENEMY_SLOW * 0.95,
    weight: 2.8, // 重装なので吹き飛びにくい
    radius: 0.42,
    coneRange: 5.0,
    coneHalfAngle: Math.PI / 5.5,
    attackInterval: 1.35,
  },
  mid_boss: {
    baseHp: 380,
    baseDamage: 14,
    speed: SPEEDS.ENEMY_SLOW * 1.05,
    weight: 6.5, // 中ボスは重い
    radius: 0.88,
    coneRange: 8.5,
    coneHalfAngle: Math.PI / 3.4,
    attackInterval: 1.45,
  },
  boss: {
    baseHp: 900,
    baseDamage: 18,
    speed: SPEEDS.ENEMY_BOSS,
    weight: 14.0, // ボスは非常に重い
    radius: 1.25,
    coneRange: 10.5,
    coneHalfAngle: Math.PI / 3.2,
    attackInterval: 1.35,
  },
};

export function getEffectiveRoleStats(role: EnemyRole): EnemyRoleStats {
  const base = DEFAULT_ROLE_STATS[role];
  const ov = getEnemyOverrides()[role];
  if (!ov) return base;
  return { ...base, ...ov };
}

export function createEnemyParts(role: EnemyRole, multiplier: number): EnemyPart[] | undefined {
  if (role === 'mid_boss') {
    const partHp = Math.max(1, Math.round(120 * multiplier));
    const coreHp = Math.max(1, Math.round(180 * multiplier));
    return [
      { id: 'left_pod', label: '左副砲', offsetX: 0.15, offsetY: -0.78, radius: 0.34, hp: partHp, maxHp: partHp, isWeakPoint: false, broken: false },
      { id: 'right_pod', label: '右副砲', offsetX: 0.15, offsetY: 0.78, radius: 0.34, hp: partHp, maxHp: partHp, isWeakPoint: false, broken: false },
      { id: 'core', label: '弱点核', offsetX: -0.62, offsetY: 0, radius: 0.36, hp: coreHp, maxHp: coreHp, isWeakPoint: true, broken: false },
    ];
  }
  if (role === 'boss') {
    const partHp = Math.max(1, Math.round(240 * multiplier));
    const shieldHp = Math.max(1, Math.round(280 * multiplier));
    const coreHp = Math.max(1, Math.round(350 * multiplier));
    return [
      { id: 'left_cannon', label: '左砲門', offsetX: 0.25, offsetY: -1.12, radius: 0.42, hp: partHp, maxHp: partHp, isWeakPoint: false, broken: false },
      { id: 'right_cannon', label: '右砲門', offsetX: 0.25, offsetY: 1.12, radius: 0.42, hp: partHp, maxHp: partHp, isWeakPoint: false, broken: false },
      { id: 'front_shell', label: '前部外殻', offsetX: 0.98, offsetY: 0, radius: 0.44, hp: shieldHp, maxHp: shieldHp, isWeakPoint: false, broken: false },
      { id: 'weak_core', label: '弱点コア', offsetX: -0.88, offsetY: 0, radius: 0.42, hp: coreHp, maxHp: coreHp, isWeakPoint: true, broken: false },
    ];
  }
  return undefined;
}

export interface GeneratedWorld {
  enemies: Enemy[];
  nextId: number;
  wallLookup: Int32Array; // MAP_SIZE * MAP_SIZE -> enemy index or -1
  totalWallCount: number;
}

interface StageLayoutGrid {
  grid: Uint8Array;
  chamberCenters: Array<{ x: number; y: number; r: number }>;
  phaseKind: StagePhaseKind;
  regionId: number;
  episode: number;
  stageSeed: number;
  startX: number;
  startY: number;
  midBossX: number;
  midBossY: number;
  bossX: number;
  bossY: number;
  hasMidBoss: boolean;
}

/**
 * Generates a unique deterministic wall grid for each stage #1..#100
 * based on Region architectural style (10 regions) x Episode phase (infiltration / defense / allout / boss_duel).
 */
function buildStageLayoutGrid(seed: number, stageId: number): StageLayoutGrid {
  const clampedStage = Math.max(1, Math.min(100, stageId));
  const region = getRegionForStage(clampedStage);
  const episode = ((clampedStage - 1) % 10) + 1;
  const phaseKind = getStagePhaseKindForId(clampedStage);
  const stageSeed = ((seed ^ Math.imul(clampedStage, 2654435761)) + Math.imul(region.id, 97531)) >>> 0;
  const rng = createRng(stageSeed);

  const grid = new Uint8Array(MAP_SIZE * MAP_SIZE); // 0 = floor, 1 = black low wall, 2 = blue high wall

  const setWall = (x: number, y: number, val: number) => {
    if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) return;
    grid[y * MAP_SIZE + x] = val;
  };

  const carveRect = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) setWall(x, y, 0);
    }
  };

  const carveDisc = (cx: number, cy: number, r: number) => {
    const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) setWall(x, y, 0);
      }
    }
  };

  const addWallLine = (x0: number, y0: number, x1: number, y1: number, thickness = 1, val = 1) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    if (steps === 0) {
      setWall(x0, y0, val);
      return;
    }
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      for (let dy = 0; dy < thickness; dy++) {
        for (let dx = 0; dx < thickness; dx++) {
          setWall(x + dx, y + dy, val);
        }
      }
    }
  };

  const addWallRectOutline = (x0: number, y0: number, x1: number, y1: number, val = 1) => {
    addWallLine(x0, y0, x1, y0, 1, val);
    addWallLine(x0, y1, x1, y1, 1, val);
    addWallLine(x0, y0, x0, y1, 1, val);
    addWallLine(x1, y0, x1, y1, 1, val);
  };

  const addWallRing = (cx: number, cy: number, radius: number, val: number, gapAngles: number[] = []) => {
    const steps = Math.max(24, Math.round(radius * 7));
    for (let i = 0; i < steps; i++) {
      const ang = (i / steps) * Math.PI * 2;
      const skip = gapAngles.some((g) => {
        let d = Math.abs(ang - g);
        if (d > Math.PI) d = Math.PI * 2 - d;
        return d < 0.28;
      });
      if (skip) continue;
      setWall(Math.round(cx + Math.cos(ang) * radius), Math.round(cy + Math.sin(ang) * radius), val);
    }
  };

  // Outer perimeter fortress ring (high blue wall)
  addWallLine(1, 1, MAP_SIZE - 2, 1, 1, 2);
  addWallLine(1, MAP_SIZE - 2, MAP_SIZE - 2, MAP_SIZE - 2, 1, 2);
  addWallLine(1, 1, 1, MAP_SIZE - 2, 1, 2);
  addWallLine(MAP_SIZE - 2, 1, MAP_SIZE - 2, MAP_SIZE - 2, 1, 2);

  // Jitter chamber positions subtly per stage so every single episode plays distinctly
  const jitter = () => Math.round((rng() - 0.5) * 6);
  const startX = START_CELL.x;
  const startY = START_CELL.y;
  const bossX = phaseKind === 'boss_duel' ? 60 : BOSS_CELL.x;
  const bossY = phaseKind === 'boss_duel' ? 60 : BOSS_CELL.y;
  const midBossX = MID_BOSS_CELL.x + Math.round((rng() - 0.5) * 10);
  const midBossY = MID_BOSS_CELL.y + Math.round((rng() - 0.5) * 10);
  const hasMidBoss = phaseKind !== 'boss_duel';

  const chamberCenters: Array<{ x: number; y: number; r: number }> = [
    { x: startX, y: startY, r: 9 },
    { x: 24 + jitter(), y: 18 + jitter(), r: 8 },
    { x: 18 + jitter(), y: 38 + jitter(), r: 7 },
    { x: 42 + jitter(), y: 28 + jitter(), r: 9 },
    { x: 58 + jitter(), y: 16 + jitter(), r: 7 },
    { x: 35 + jitter(), y: 52 + jitter(), r: 8 },
    { x: 60 + jitter(), y: 45 + jitter(), r: 10 },
    { x: 82 + jitter(), y: 30 + jitter(), r: 8 },
    { x: 98 + jitter(), y: 22 + jitter(), r: 7 },
    { x: 22 + jitter(), y: 74 + jitter(), r: 8 },
    { x: 48 + jitter(), y: 72 + jitter(), r: 9 },
    { x: 74 + jitter(), y: 68 + jitter(), r: 10 },
    { x: 96 + jitter(), y: 58 + jitter(), r: 8 },
    { x: 30 + jitter(), y: 98 + jitter(), r: 8 },
    { x: 62 + jitter(), y: 96 + jitter(), r: 9 },
    { x: 88 + jitter(), y: 88 + jitter(), r: 8 },
    { x: bossX, y: bossY, r: phaseKind === 'boss_duel' ? 24 : 11 },
  ];

  // --- Region-Specific Architectural Terrain Blueprints (10 distinct biomes) ---
  if (phaseKind === 'boss_duel') {
    // Episode 10: Dramatic central duel sanctum tailored to the region's material
    addWallRing(60, 60, 34, 2, [Math.PI * 1.25, Math.PI * 0.25]);
    addWallRing(60, 60, 22, region.id >= 7 ? 2 : 1, [0, Math.PI / 2, Math.PI, Math.PI * 1.5]);
    // Symmetrical tactical cover pillars for dodging / sniper sightlines
    const pillarDist = 11 + (region.id % 4);
    for (let i = 0; i < 4 + (region.id % 3); i++) {
      const a = (i / (4 + (region.id % 3))) * Math.PI * 2 + Math.PI / 4;
      const px = Math.round(60 + Math.cos(a) * pillarDist);
      const py = Math.round(60 + Math.sin(a) * pillarDist);
      addWallLine(px - 1, py, px + 1, py, 2, region.id % 2 === 0 ? 2 : 1);
    }
    // Corridor connecting start (6,6) straight into the duel arena
    carveRect(startX - 2, startY - 2, 42, 42);
    addWallLine(16, 18, 34, 36, 1, 1);
    addWallLine(20, 14, 38, 32, 1, 1);
    carveDisc(60, 60, 18);
    addWallLine(50, 50, 52, 50, 1, 1);
    addWallLine(70, 50, 68, 50, 1, 1);
    addWallLine(50, 70, 52, 70, 1, 1);
    addWallLine(70, 70, 68, 70, 1, 1);
  } else {
    switch (region.id) {
      case 1: {
        // 第1地区：沖縄（草原・巣外周）— Organic ant-nest ribs + curving chambers
        for (let y = 12; y < MAP_SIZE - 12; y += 14) {
          const segLen = 10 + Math.floor(rng() * 12);
          for (let x = 8; x < MAP_SIZE - 14; x += 22) {
            const offset = ((y / 14) % 2) * 8;
            const sx = x + offset;
            const ex = Math.min(MAP_SIZE - 6, sx + segLen);
            addWallLine(sx, y, ex, y, 1, 1);
            if (rng() > 0.38) addWallLine(sx, y + 1, Math.min(ex, sx + 5), y + 1, 1, 1);
            const vyEnd = Math.min(MAP_SIZE - 6, y + 6 + Math.floor(rng() * 6));
            addWallLine(sx + Math.floor(segLen * 0.5), y, sx + Math.floor(segLen * 0.5), vyEnd, 1, 1);
          }
        }
        for (let d = 18; d <= 96; d += 18) {
          addWallLine(d, Math.max(4, d - 12), Math.min(MAP_SIZE - 5, d + 10), Math.max(4, d - 2), 1, 1);
        }
        break;
      }
      case 2: {
        // 第2地区：森林 — Dense sight-blocking tree clusters & flanking trails
        for (let i = 0; i < 95; i++) {
          const cx = 6 + Math.floor(rng() * (MAP_SIZE - 12));
          const cy = 6 + Math.floor(rng() * (MAP_SIZE - 12));
          const isHigh = rng() < 0.35;
          const r = 1 + Math.floor(rng() * 2);
          for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
              if (Math.abs(dx) + Math.abs(dy) <= r + (rng() > 0.5 ? 1 : 0)) {
                setWall(cx + dx, cy + dy, isHigh ? 2 : 1);
              }
            }
          }
        }
        break;
      }
      case 3: {
        // 第3地区：砂漠 — Sweeping crescent dune ridges & wide open flanks
        for (let i = 0; i < 24; i++) {
          const cx = 14 + Math.floor(rng() * (MAP_SIZE - 28));
          const cy = 14 + Math.floor(rng() * (MAP_SIZE - 28));
          const radius = 6 + Math.floor(rng() * 8);
          const startAng = rng() * Math.PI * 2;
          const arcLen = 1.1 + rng() * 0.9;
          for (let s = 0; s <= 18; s++) {
            const a = startAng + (s / 18) * arcLen;
            setWall(Math.round(cx + Math.cos(a) * radius), Math.round(cy + Math.sin(a) * radius), 1);
          }
        }
        break;
      }
      case 4: {
        // 第4地区：雪原 — Crisp glacier corridors & long sniper sightlines
        for (let y = 14; y < MAP_SIZE - 14; y += 18) {
          for (let x = 10; x < MAP_SIZE - 18; x += 28) {
            const w = 10 + Math.floor(rng() * 8);
            const val = rng() < 0.55 ? 2 : 1;
            addWallLine(x, y, x + w, y, 2, val);
          }
        }
        for (let x = 22; x < MAP_SIZE - 16; x += 24) {
          addWallLine(x, 8 + Math.floor(rng() * 14), x, 26 + Math.floor(rng() * 16), 1, 2);
          addWallLine(x, 62 + Math.floor(rng() * 14), x, 88 + Math.floor(rng() * 16), 1, 1);
        }
        break;
      }
      case 5: {
        // 第5地区：地下施設 — Orthogonal bunker rooms & tight doorway corridors
        for (let ry = 8; ry < MAP_SIZE - 18; ry += 18) {
          for (let rx = 8; rx < MAP_SIZE - 18; rx += 18) {
            const rw = 12 + Math.floor(rng() * 4);
            const rh = 12 + Math.floor(rng() * 4);
            const val = rng() < 0.35 ? 2 : 1;
            addWallRectOutline(rx, ry, rx + rw, ry + rh, val);
            // Cut 2-4 doorways
            setWall(rx + Math.floor(rw / 2), ry, 0);
            setWall(rx + Math.floor(rw / 2) + 1, ry, 0);
            setWall(rx + Math.floor(rw / 2), ry + rh, 0);
            setWall(rx + Math.floor(rw / 2) + 1, ry + rh, 0);
            setWall(rx, ry + Math.floor(rh / 2), 0);
            setWall(rx + rw, ry + Math.floor(rh / 2), 0);
          }
        }
        break;
      }
      case 6: {
        // 第6地区：沿岸湾港 — Parallel shipping container yards & docking lanes
        for (let y = 10; y < MAP_SIZE - 10; y += 12) {
          const horizontal = ((y / 12) + episode) % 3 !== 0;
          if (horizontal) {
            for (let x = 8; x < MAP_SIZE - 16; x += 15) {
              if (rng() < 0.2) continue;
              const len = 8 + Math.floor(rng() * 4);
              const val = rng() < 0.45 ? 2 : 1;
              addWallLine(x, y, Math.min(MAP_SIZE - 5, x + len), y, 2, val);
            }
          }
        }
        addWallLine(42, 6, 42, MAP_SIZE - 6, 1, 1);
        addWallLine(78, 6, 78, MAP_SIZE - 6, 1, 1);
        for (let y = 18; y < MAP_SIZE - 12; y += 18) {
          carveRect(40, y, 44, y + 4);
          carveRect(76, y, 80, y + 4);
        }
        break;
      }
      case 7: {
        // 第7地区：工業跡地 — Factory assembly grid & machinery islands
        for (let y = 14; y < MAP_SIZE - 14; y += 16) {
          for (let x = 14; x < MAP_SIZE - 14; x += 16) {
            const val = (x + y) % 32 === 0 ? 2 : 1;
            addWallRectOutline(x - 3, y - 3, x + 3, y + 3, val);
            if (rng() < 0.5) {
              addWallLine(x + 3, y, Math.min(MAP_SIZE - 5, x + 10), y, 1, 1);
            }
          }
        }
        break;
      }
      case 8: {
        // 第8地区：高層廃墟 — Broken urban block shells with collapsed breach walls
        for (let by = 10; by < MAP_SIZE - 20; by += 20) {
          for (let bx = 10; bx < MAP_SIZE - 20; bx += 20) {
            const w = 12 + Math.floor(rng() * 4);
            const h = 12 + Math.floor(rng() * 4);
            addWallRectOutline(bx, by, bx + w, by + h, 2);
            // Collapse random wall breaches
            const breaches = 3 + Math.floor(rng() * 3);
            for (let b = 0; b < breaches; b++) {
              const side = Math.floor(rng() * 4);
              const off = 2 + Math.floor(rng() * (w - 4));
              if (side === 0) carveRect(bx + off, by, bx + off + 2, by);
              else if (side === 1) carveRect(bx + off, by + h, bx + off + 2, by + h);
              else if (side === 2) carveRect(bx, by + off, bx, by + off + 2);
              else carveRect(bx + w, by + off, bx + w, by + off + 2);
            }
          }
        }
        break;
      }
      case 9: {
        // 第9地区：中枢外縁 — Concentric security rings with radial choke gates
        for (let r = 16; r <= 52; r += 12) {
          const val = r % 24 === 16 ? 2 : 1;
          addWallRing(60, 60, r, val, [
            0 + episode * 0.15,
            Math.PI / 2 + episode * 0.15,
            Math.PI + episode * 0.15,
            Math.PI * 1.5 + episode * 0.15,
          ]);
        }
        for (let i = 0; i < 4; i++) {
          const a = i * (Math.PI / 2) + Math.PI / 4;
          addWallLine(
            Math.round(60 + Math.cos(a) * 18),
            Math.round(60 + Math.sin(a) * 18),
            Math.round(60 + Math.cos(a) * 50),
            Math.round(60 + Math.sin(a) * 50),
            1,
            1
          );
        }
        break;
      }
      default: {
        // 第10地区：中枢コア — Symmetrical layered citadel
        for (let r = 12; r <= 48; r += 9) {
          addWallRectOutline(60 - r, 60 - r, 60 + r, 60 + r, r >= 30 ? 2 : 1);
          carveRect(57, 60 - r, 63, 60 - r);
          carveRect(57, 60 + r, 63, 60 + r);
          carveRect(60 - r, 57, 60 - r, 63);
          carveRect(60 + r, 57, 60 + r, 63);
        }
        addWallLine(16, 16, 36, 36, 2, 2);
        addWallLine(84, 84, 104, 104, 2, 2);
        break;
      }
    }

    // --- Phase-specific structural tweaks ---
    if (phaseKind === 'defense') {
      // Defensive barricades & forward bunker ring around start
      addWallRing(startX + 4, startY + 4, 13, 1, [0.4, 1.3, 2.5, 4.1, 5.2]);
    } else if (phaseKind === 'allout') {
      // Wide central arena with 4-way breach avenues for multi-directional total war
      carveDisc(60, 60, 20);
      carveRect(56, 6, 64, MAP_SIZE - 6);
      carveRect(6, 56, MAP_SIZE - 6, 64);
      addWallRing(60, 60, 22, 1, [0, Math.PI / 2, Math.PI, Math.PI * 1.5]);
    }

    // Carve chambers so player & enemies always have navigable space
    for (const c of chamberCenters) {
      carveDisc(c.x, c.y, c.r - 2);
    }
    carveDisc(midBossX, midBossY, 7);

    // Ensure boss fortress ring & entry gaps
    carveDisc(bossX, bossY, 10);
    addWallRing(bossX, bossY, 11, 2, [Math.PI, -Math.PI / 2]);
  }

  // Always guarantee safe start chamber with sample low & high wall nearby for teaching/testing
  carveRect(2, 2, 16, 16);
  if (phaseKind !== 'boss_duel') {
    addWallLine(14, 4, 14, 7, 1, 1); // black low wall
    addWallLine(14, 9, 14, 12, 1, 2); // blue high wall
    setWall(14, 8, 0);
  }
  carveDisc(startX, startY, 3.2);
  setWall(startX, startY, 0);

  // Subtle unique diagonal breach per episode so consecutive stages feel different
  const breachY = 20 + ((episode * 7) % 68);
  carveRect(12, breachY, MAP_SIZE - 12, breachY + 2);

  // Re-enforce outer perimeter ring
  addWallLine(1, 1, MAP_SIZE - 2, 1, 1, 2);
  addWallLine(1, MAP_SIZE - 2, MAP_SIZE - 2, MAP_SIZE - 2, 1, 2);
  addWallLine(1, 1, 1, MAP_SIZE - 2, 1, 2);
  addWallLine(MAP_SIZE - 2, 1, MAP_SIZE - 2, MAP_SIZE - 2, 1, 2);

  return {
    grid,
    chamberCenters,
    phaseKind,
    regionId: region.id,
    episode,
    stageSeed,
    startX,
    startY,
    midBossX,
    midBossY,
    bossX,
    bossY,
    hasMidBoss,
  };
}

export interface StagePreviewData {
  size: number; // e.g. 40x40 downsampled
  cells: Uint8Array; // 0=floor, 1=low wall, 2=high wall
  startPos: { x: number; y: number }; // normalized 0..1
  midBossPos: { x: number; y: number } | null;
  bossPos: { x: number; y: number };
  isCustom: boolean;
}

const previewCache = new Map<number, StagePreviewData>();

/** Produces a fast cached downsampled map preview for the Mission Briefing screen. */
export function buildStagePreviewData(stageId: number, seed = 20261227): StagePreviewData {
  const custom = getCustomMap(stageId);
  const size = 40;
  const cells = new Uint8Array(size * size);

  if (custom) {
    const scale = MAP_SIZE / size;
    for (const k of custom.walls) {
      const gx = Math.floor((k % MAP_SIZE) / scale);
      const gy = Math.floor(Math.floor(k / MAP_SIZE) / scale);
      if (gx >= 0 && gy >= 0 && gx < size && gy < size && cells[gy * size + gx] === 0) {
        cells[gy * size + gx] = 1;
      }
    }
    for (const k of custom.highWalls || []) {
      const gx = Math.floor((k % MAP_SIZE) / scale);
      const gy = Math.floor(Math.floor(k / MAP_SIZE) / scale);
      if (gx >= 0 && gy >= 0 && gx < size && gy < size) {
        cells[gy * size + gx] = 2;
      }
    }
    const mid = custom.entities.find((e) => e.role === 'mid_boss');
    const boss = custom.entities.find((e) => e.role === 'boss');
    return {
      size,
      cells,
      startPos: { x: custom.startX / MAP_SIZE, y: custom.startY / MAP_SIZE },
      midBossPos: mid ? { x: mid.x / MAP_SIZE, y: mid.y / MAP_SIZE } : null,
      bossPos: boss ? { x: boss.x / MAP_SIZE, y: boss.y / MAP_SIZE } : { x: 0.93, y: 0.93 },
      isCustom: true,
    };
  }

  const cached = previewCache.get(stageId);
  if (cached) return cached;

  const layout = buildStageLayoutGrid(seed, stageId);
  const step = MAP_SIZE / size;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let best = 0;
      const y0 = Math.floor(py * step);
      const x0 = Math.floor(px * step);
      const y1 = Math.min(MAP_SIZE, Math.ceil((py + 1) * step));
      const x1 = Math.min(MAP_SIZE, Math.ceil((px + 1) * step));
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const v = layout.grid[y * MAP_SIZE + x];
          if (v > best) best = v;
        }
      }
      cells[py * size + px] = best;
    }
  }

  const data: StagePreviewData = {
    size,
    cells,
    startPos: { x: layout.startX / MAP_SIZE, y: layout.startY / MAP_SIZE },
    midBossPos: layout.hasMidBoss ? { x: layout.midBossX / MAP_SIZE, y: layout.midBossY / MAP_SIZE } : null,
    bossPos: { x: layout.bossX / MAP_SIZE, y: layout.bossY / MAP_SIZE },
    isCustom: false,
  };
  previewCache.set(stageId, data);
  return data;
}

/**
 * Generates a 120x120 stage world for any stage #1..#100.
 * Guaranteed unique layout per stage, breakable black/blue walls, zero pre-carved tunnels.
 */
export function generateAntNestWorld(
  multiplier: number,
  seed = 20261227,
  stageId = 1
): GeneratedWorld {
  const layout = buildStageLayoutGrid(seed, stageId);
  const region = getRegionForStage(stageId);
  const rng = createRng(layout.stageSeed ^ 0x51a7e9);
  const wallLookup = new Int32Array(MAP_SIZE * MAP_SIZE);
  wallLookup.fill(-1);

  const getWall = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) return 2;
    return layout.grid[y * MAP_SIZE + x];
  };

  const enemies: Enemy[] = [];
  let nextId = 1;

  const makeEnemy = (
    role: EnemyRole,
    homeLayer: Layer,
    x: number,
    y: number,
    angle?: number,
    wallGridX = -1,
    wallGridY = -1,
    forceStationary?: boolean
  ): Enemy => {
    const stats = getEffectiveRoleStats(role);
    const hp = Math.max(1, Math.round(stats.baseHp * multiplier));
    const cardinal = Math.floor(rng() * 4) * (Math.PI / 2);
    const initialAngle = angle !== undefined ? angle : cardinal;
    const isUnderground = homeLayer === 'underground';
    const isStationary = isUnderground
      ? forceStationary !== undefined
        ? forceStationary
        : rng() < 0.45
      : undefined;
    const tier: EnemyTier =
      role === 'boss' ? 'boss' : role === 'mid_boss' ? 'mid_boss' : 'normal';
    return {
      id: nextId++,
      role,
      tier,
      homeLayer,
      currentLayer: homeLayer,
      x,
      y,
      spawnX: x,
      spawnY: y,
      angle: initialAngle,
      targetAngle: initialAngle,
      turnTimer: randomTurnInterval(rng),
      turnSpeed: (Math.PI / 2) / 0.38,
      isTurning: false,
      hp,
      maxHp: hp,
      baseHp: stats.baseHp,
      baseDamage: stats.baseDamage,
      speed: isStationary ? 0 : stats.speed,
      weight: stats.weight,
      knockbackVx: 0,
      knockbackVy: 0,
      radius: stats.radius,
      coneRange: stats.coneRange,
      coneHalfAngle: stats.coneHalfAngle,
      state: 'idle',
      attackCooldown: rng() * 0.4,
      attackInterval: stats.attackInterval,
      hitFlash: 0,
      discovered: !isUnderground,
      ambushTimer: 0,
      ambushCellX: Math.floor(x),
      ambushCellY: Math.floor(y),
      lastTunnelKey: -1,
      outOfSightTimer: 0,
      wallGridX,
      wallGridY,
      isStationary,
      burrowState: isUnderground ? 'burrowed' : undefined,
      detectRadius: isUnderground
        ? isStationary
          ? 1.4 + rng() * 0.6
          : 3.1 + rng() * 0.7
        : undefined,
      moveSpeed: isUnderground ? (isStationary ? 0 : stats.speed * 0.85) : undefined,
      surfaceTelegraphDuration: isUnderground
        ? isStationary
          ? 0.45 + rng() * 0.15
          : 0.52 + rng() * 0.18
        : undefined,
      exposedDuration: isUnderground
        ? isStationary
          ? 1.1 + rng() * 0.4
          : 1.6 + rng() * 0.85
        : undefined,
      burrowTimer: isUnderground ? 0 : undefined,
      undergroundVulnerableTag: isUnderground ? true : undefined,
      alive: true,
      variant: Math.floor(rng() * 3),
      parts: createEnemyParts(role, multiplier),
    };
  };

  // Convert wall grid cells into `wall` enemy units
  let wallCount = 0;
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const wv = getWall(x, y);
      if (wv === 1 || wv === 2) {
        const idx = enemies.length;
        const wEnemy = makeEnemy('wall', 'ground', x + 0.5, y + 0.5, 0, x, y);
        wEnemy.wallHeight = wv === 2 ? 'high' : 'low';
        if (wv === 2) {
          wEnemy.baseHp = wEnemy.baseHp * 4;
          wEnemy.maxHp = wEnemy.maxHp * 4;
          wEnemy.hp = wEnemy.maxHp;
        }
        enemies.push(wEnemy);
        wallLookup[y * MAP_SIZE + x] = idx;
        wallCount++;
      }
    }
  }

  if (layout.phaseKind === 'boss_duel') {
    // Focused Boss Duel arena: Boss + small honor guard only
    enemies.push(makeEnemy('boss', 'ground', layout.bossX + 0.5, layout.bossY + 0.5, Math.PI));
    const guardCount = 4 + (region.id % 4);
    for (let i = 0; i < guardCount; i++) {
      const a = (i / guardCount) * Math.PI * 2;
      const gx = layout.bossX + Math.cos(a) * 14;
      const gy = layout.bossY + Math.sin(a) * 14;
      const role: EnemyRole = i % 2 === 0 ? 'gun' : 'shield';
      const layer: Layer = region.hasAirThreat && i % 3 === 0 ? 'air' : 'ground';
      enemies.push(makeEnemy(role, layer, gx, gy, a + Math.PI));
    }
  } else {
    // Opening tactical encounter cluster near start chamber
    enemies.push(makeEnemy('normal', 'ground', 10.5, 6.5, 0));
    if (region.hasAirThreat) {
      enemies.push(makeEnemy('gun', 'air', 9.5, 3.5, Math.PI / 2));
    } else {
      enemies.push(makeEnemy('gun', 'ground', 9.5, 3.5, Math.PI / 2));
    }
    enemies.push(makeEnemy('shield', 'ground', 15.5, 8.5, Math.PI));
    enemies.push(makeEnemy('normal', 'underground', 11.5, 10.5, -Math.PI / 2, -1, -1, true));
    enemies.push(makeEnemy('gun', 'underground', 18.5, 12.5, Math.PI, -1, -1, false));
    enemies.push(makeEnemy('sword', 'ground', 12.5, 3.5, Math.PI / 2));

    // Mid-Boss & Boss
    if (layout.hasMidBoss) {
      enemies.push(
        makeEnemy('mid_boss', 'ground', layout.midBossX + 0.5, layout.midBossY + 0.5, Math.PI)
      );
    }
    enemies.push(makeEnemy('boss', 'ground', layout.bossX + 0.5, layout.bossY + 0.5, Math.PI));

    const isClear = (x: number, y: number, layer: Layer) => {
      const gx = Math.floor(x);
      const gy = Math.floor(y);
      if (gx < 3 || gy < 3 || gx >= MAP_SIZE - 3 || gy >= MAP_SIZE - 3) return false;
      const dxS = x - layout.startX;
      const dyS = y - layout.startY;
      if (dxS * dxS + dyS * dyS < 28) return false;
      const dxB = x - layout.bossX;
      const dyB = y - layout.bossY;
      if (dxB * dxB + dyB * dyB < 12) return false;
      if (layer !== 'air' && getWall(gx, gy) !== 0) return false;
      return true;
    };

    // Scale mobile density by stage phase (infiltration=lighter, defense=medium, allout=heavy)
    const mobileTarget =
      layout.phaseKind === 'infiltration'
        ? 280
        : layout.phaseKind === 'defense'
        ? 360
        : 440;
    const targetTotalEnemies = Math.max(wallCount + mobileTarget, layout.phaseKind === 'allout' ? 1400 : 1280);

    const roles: EnemyRole[] =
      layout.phaseKind === 'infiltration'
        ? ['normal', 'normal', 'normal', 'gun', 'sword']
        : layout.phaseKind === 'defense'
        ? ['normal', 'gun', 'gun', 'sword', 'shield']
        : ['normal', 'gun', 'sword', 'sword', 'shield'];

    const airChance = region.hasAirThreat ? (layout.phaseKind === 'allout' ? 0.24 : 0.18) : 0.0;
    const burrowChance =
      region.burrowDensity === 'high' ? 0.3 : region.burrowDensity === 'mid' ? 0.22 : 0.14;

    let safety = 0;
    while (enemies.length < targetTotalEnemies && safety < 24000) {
      safety++;
      let x: number;
      let y: number;
      if (layout.phaseKind === 'allout' && rng() < 0.4) {
        const a = rng() * Math.PI * 2;
        const dist = 12 + rng() * 34;
        x = Math.floor(60 + Math.cos(a) * dist) + 0.5;
        y = Math.floor(60 + Math.sin(a) * dist) + 0.5;
      } else if (rng() < 0.65) {
        const ch = layout.chamberCenters[1 + Math.floor(rng() * (layout.chamberCenters.length - 1))];
        const ang = rng() * Math.PI * 2;
        const dist = rng() * (ch.r + 3);
        x = Math.floor(ch.x + Math.cos(ang) * dist) + 0.5;
        y = Math.floor(ch.y + Math.sin(ang) * dist) + 0.5;
      } else {
        x = 4 + Math.floor(rng() * (MAP_SIZE - 8)) + 0.5;
        y = 4 + Math.floor(rng() * (MAP_SIZE - 8)) + 0.5;
      }

      const rollLayer = rng();
      const layer: Layer =
        rollLayer < airChance
          ? 'air'
          : rollLayer < airChance + burrowChance
          ? 'underground'
          : 'ground';

      if (!isClear(x, y, layer)) continue;

      const role = roles[Math.floor(rng() * roles.length)];
      enemies.push(makeEnemy(role, layer, x, y));
    }
  }

  return {
    enemies,
    nextId,
    wallLookup,
    totalWallCount: wallCount,
  };
}

/** Builds a playable 120x120 world directly from a CustomMapData edited in MapEditor. */
export function generateWorldFromCustomMap(
  custom: CustomMapData,
  multiplier: number
): GeneratedWorld {
  const rng = createRng(20261227 + custom.stageId * 37);
  const wallLookup = new Int32Array(MAP_SIZE * MAP_SIZE);
  wallLookup.fill(-1);
  const enemies: Enemy[] = [];
  let nextId = 1;

  const makeEnemy = (
    role: EnemyRole,
    homeLayer: Layer,
    x: number,
    y: number,
    angle?: number,
    wallGridX = -1,
    wallGridY = -1
  ): Enemy => {
    const stats = getEffectiveRoleStats(role);
    const hp = Math.max(1, Math.round(stats.baseHp * multiplier));
    const cardinal = Math.floor(rng() * 4) * (Math.PI / 2);
    const initialAngle = angle !== undefined ? angle : cardinal;
    const isUnderground = homeLayer === 'underground';
    const isStationary = isUnderground ? rng() < 0.45 : undefined;
    const tier: EnemyTier =
      role === 'boss' ? 'boss' : role === 'mid_boss' ? 'mid_boss' : 'normal';
    return {
      id: nextId++,
      role,
      tier,
      homeLayer,
      currentLayer: homeLayer,
      x,
      y,
      spawnX: x,
      spawnY: y,
      angle: initialAngle,
      targetAngle: initialAngle,
      turnTimer: randomTurnInterval(rng),
      turnSpeed: (Math.PI / 2) / 0.38,
      isTurning: false,
      hp,
      maxHp: hp,
      baseHp: stats.baseHp,
      baseDamage: stats.baseDamage,
      speed: isStationary ? 0 : stats.speed,
      weight: stats.weight,
      knockbackVx: 0,
      knockbackVy: 0,
      radius: stats.radius,
      coneRange: stats.coneRange,
      coneHalfAngle: stats.coneHalfAngle,
      state: 'idle',
      attackCooldown: rng() * 0.4,
      attackInterval: stats.attackInterval,
      hitFlash: 0,
      discovered: !isUnderground,
      ambushTimer: 0,
      ambushCellX: Math.floor(x),
      ambushCellY: Math.floor(y),
      lastTunnelKey: -1,
      outOfSightTimer: 0,
      wallGridX,
      wallGridY,
      isStationary,
      burrowState: isUnderground ? 'burrowed' : undefined,
      detectRadius: isUnderground
        ? isStationary
          ? 1.4 + rng() * 0.6
          : 3.1 + rng() * 0.7
        : undefined,
      moveSpeed: isUnderground ? (isStationary ? 0 : stats.speed * 0.85) : undefined,
      surfaceTelegraphDuration: isUnderground
        ? isStationary
          ? 0.45 + rng() * 0.15
          : 0.52 + rng() * 0.18
        : undefined,
      exposedDuration: isUnderground
        ? isStationary
          ? 1.1 + rng() * 0.4
          : 1.6 + rng() * 0.85
        : undefined,
      burrowTimer: isUnderground ? 0 : undefined,
      undergroundVulnerableTag: isUnderground ? true : undefined,
      alive: true,
      variant: Math.floor(rng() * 3),
      parts: createEnemyParts(role, multiplier),
    };
  };

  let wallCount = 0;
  for (const key of custom.walls) {
    if (key < 0 || key >= MAP_SIZE * MAP_SIZE) continue;
    const x = key % MAP_SIZE;
    const y = Math.floor(key / MAP_SIZE);
    if (wallLookup[key] !== -1) continue;
    const idx = enemies.length;
    const wEnemy = makeEnemy('wall', 'ground', x + 0.5, y + 0.5, 0, x, y);
    wEnemy.wallHeight = 'low';
    enemies.push(wEnemy);
    wallLookup[key] = idx;
    wallCount++;
  }
  for (const key of custom.highWalls || []) {
    if (key < 0 || key >= MAP_SIZE * MAP_SIZE) continue;
    const x = key % MAP_SIZE;
    const y = Math.floor(key / MAP_SIZE);
    if (wallLookup[key] !== -1) continue;
    const idx = enemies.length;
    const wEnemy = makeEnemy('wall', 'ground', x + 0.5, y + 0.5, 0, x, y);
    wEnemy.wallHeight = 'high';
    wEnemy.baseHp = wEnemy.baseHp * 4;
    wEnemy.maxHp = wEnemy.maxHp * 4;
    wEnemy.hp = wEnemy.maxHp;
    enemies.push(wEnemy);
    wallLookup[key] = idx;
    wallCount++;
  }

  for (const ent of custom.entities) {
    enemies.push(makeEnemy(ent.role, ent.homeLayer, ent.x, ent.y, ent.angle));
  }

  return {
    enemies,
    nextId,
    wallLookup,
    totalWallCount: wallCount,
  };
}
