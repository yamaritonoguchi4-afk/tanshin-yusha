import type { BodyClass, EnemyRole } from './types';

/**
 * Lightweight Famicom-style (8-bit indexed palette) pixel sprite & portrait registry.
 * - Zero external PNG/JPG files: each sprite is a tiny palette + ASCII pixel matrix (~0.3-1KB).
 * - Cached once on an offscreen canvas and blitted with imageSmoothingEnabled=false.
 * - Hitboxes remain governed solely by existing triangle/dot physics constants in engine.ts.
 */
export interface PixelSpriteDef {
  id: string;
  size: number; // e.g. 12, 16, or 24
  palette: Record<string, string>;
  rows: string[];
}

export type OperatorSpeaker = 'human' | 'os_ai';
export type OperatorMood = 'normal' | 'alert' | 'happy' | 'calm';

const CACHE = new Map<string, HTMLCanvasElement>();

function bakeSprite(key: string, def: PixelSpriteDef): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = CACHE.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = def.size;
  c.height = def.size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  for (let y = 0; y < def.rows.length; y++) {
    const row = def.rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = def.palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  CACHE.set(key, c);
  return c;
}

/** Draw a cached pixel sprite centered at (x, y) rotated by angle (radians). */
export function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  def: PixelSpriteDef,
  x: number,
  y: number,
  drawSize: number,
  angle = 0,
  tintKey?: string,
  paletteOverride?: Record<string, string>
): boolean {
  const mergedDef = paletteOverride
    ? { ...def, palette: { ...def.palette, ...paletteOverride } }
    : def;
  const cacheKey = tintKey ? `${def.id}:${tintKey}` : def.id;
  const img = bakeSprite(cacheKey, mergedDef);
  if (!img) return false;
  ctx.save();
  ctx.translate(x, y);
  if (angle !== 0) ctx.rotate(angle);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  ctx.restore();
  return true;
}

/** 12x12 top-down player class sprites facing right (+X), overlaid strictly on hitbox. */
export const PLAYER_PIXEL_SPRITES: Record<BodyClass, PixelSpriteDef> = {
  knight: {
    id: 'player_knight',
    size: 12,
    palette: { K: '#0f172a', M: '#64748b', L: '#e2e8f0', B: '#2563eb', G: '#f59e0b' },
    rows: [
      '....KKKK....',
      '...KMMMMK...',
      '..KMMLLMMK..',
      '..KMLLLLMK..',
      '.KKMLLBGLLK.',
      '.KMMLLBGGGL.',
      '.KMMLLBGGGL.',
      '.KKMLLBGLLK.',
      '..KMLLLLMK..',
      '..KMMLLMMK..',
      '...KMMMMK...',
      '....KKKK....',
    ],
  },
  witch: {
    id: 'player_witch',
    size: 12,
    palette: { K: '#1e1b4b', P: '#7e22ce', L: '#e879f9', W: '#fdf4ff', G: '#facc15' },
    rows: [
      '....KKKK....',
      '...KPPPPK...',
      '..KPPWWPPK..',
      '.KKPLWWLPKK.',
      '.KPPWWWWPPK.',
      'KKPLWGGWLPPK',
      'KKPLWGGWLPPK',
      '.KPPWWWWPPK.',
      '.KKPLWWLPKK.',
      '..KPPWWPPK..',
      '...KPPPPK...',
      '....KKKK....',
    ],
  },
  tank: {
    id: 'player_tank',
    size: 12,
    palette: { K: '#0f172a', D: '#334155', M: '#94a3b8', C: '#0ea5e9', W: '#f8fafc' },
    rows: [
      '..KKKKKKKK..',
      '.KDDDDDDDDK.',
      'KDDMMMMMMKK.',
      'KDMDDWWDDMCK',
      'KDMDWWWWMWCK',
      'KDMDWWWWMWCK',
      'KDMDWWWWMWCK',
      'KDMDWWWWMWCK',
      'KDMDDWWDDMCK',
      'KDDMMMMMMKK.',
      '.KDDDDDDDDK.',
      '..KKKKKKKK..',
    ],
  },
  thief: {
    id: 'player_thief',
    size: 12,
    palette: { K: '#09090b', G: '#059669', L: '#6ee7b7', W: '#f8fafc', S: '#475569' },
    rows: [
      '.....KK.....',
      '...KKSSKK...',
      '..KSSGGSSK..',
      '..KSGLLGSK..',
      '.KKSGWWGSKK.',
      '.KGGLLLLGGK.',
      '.KGGLLLLGGK.',
      '.KKSGWWGSKK.',
      '..KSGLLGSK..',
      '..KSSGGSSK..',
      '...KKSSKK...',
      '.....KK.....',
    ],
  },
};

/** 12x12 top-down enemy sprites facing right (+X). */
export const ENEMY_PIXEL_SPRITES: Partial<Record<EnemyRole, PixelSpriteDef>> = {
  normal: {
    id: 'enemy_normal',
    size: 12,
    palette: { K: '#09090b', B: '#334155', R: '#ef4444', W: '#cbd5e1' },
    rows: [
      '............',
      '...KKKKKK...',
      '..KBBBBBBK..',
      '.KBBWWWWBBK.',
      '.KBBWRRWBBK.',
      '.KBBWRRWBBK.',
      '.KBBWRRWBBK.',
      '.KBBWRRWBBK.',
      '.KBBWWWWBBK.',
      '..KBBBBBBK..',
      '...KKKKKK...',
      '............',
    ],
  },
  gun: {
    id: 'enemy_gun',
    size: 12,
    palette: { K: '#0f172a', B: '#1e3a8a', S: '#60a5fa', R: '#f97316', W: '#f1f5f9' },
    rows: [
      '............',
      '..KKKKKK....',
      '.KBBBBBBK...',
      '.KBSSSSBK...',
      '.KBSWWBKKKK.',
      '.KBSWRWSSSK.',
      '.KBSWRWSSSK.',
      '.KBSWWBKKKK.',
      '.KBSSSSBK...',
      '.KBBBBBBK...',
      '..KKKKKK....',
      '............',
    ],
  },
  sword: {
    id: 'enemy_sword',
    size: 12,
    palette: { K: '#111827', D: '#450a0a', R: '#dc2626', L: '#fca5a5', W: '#f8fafc' },
    rows: [
      '....KKKK....',
      '...KDDDDK...',
      '..KDRRRRDK..',
      '.KDRLLLRDK..',
      '.KDRLWLWWKK.',
      'KDRRWWWWWWWK',
      'KDRRWWWWWWWK',
      '.KDRLWLWWKK.',
      '.KDRLLLRDK..',
      '..KDRRRRDK..',
      '...KDDDDK...',
      '....KKKK....',
    ],
  },
  shield: {
    id: 'enemy_shield',
    size: 12,
    palette: { K: '#0f172a', D: '#334155', M: '#64748b', L: '#cbd5e1', Y: '#facc15' },
    rows: [
      '..KKKKKKK...',
      '.KDDDDDDMK..',
      '.KDMLLLLDMK.',
      'KDMLYYYYLMK.',
      'KDMLYDDYLMK.',
      'KDMLYDDYLMK.',
      'KDMLYDDYLMK.',
      'KDMLYDDYLMK.',
      'KDMLYYYYLMK.',
      '.KDMLLLLDMK.',
      '.KDDDDDDMK..',
      '..KKKKKKK...',
    ],
  },
  mid_boss: {
    id: 'enemy_mid_boss',
    size: 12,
    palette: { K: '#0f172a', D: '#1e293b', O: '#ea580c', Y: '#facc15', W: '#fff7ed' },
    rows: [
      '.KKKKKKKKKK.',
      'KDDDOOOODDDK',
      'KDDOYYYYODDK',
      'KDOYWWWWYODK',
      'KDOYWDDWYODK',
      'KOOYWWWWYOOK',
      'KOOYWWWWYOOK',
      'KDOYWDDWYODK',
      'KDOYWWWWYODK',
      'KDDOYYYYODDK',
      'KDDDOOOODDDK',
      '.KKKKKKKKKK.',
    ],
  },
  boss: {
    id: 'enemy_boss',
    size: 12,
    palette: { K: '#030712', D: '#1f2937', R: '#dc2626', Y: '#facc15', W: '#fef2f2' },
    rows: [
      'KKKKKKKKKKKK',
      'KRRRRDDRRRRK',
      'KRYWWYYWWYRK',
      'KRWDDDDDDWRK',
      'KRDYWWWWYDRK',
      'KDYWWYYWWYDK',
      'KDYWWYYWWYDK',
      'KRDYWWWWYDRK',
      'KRWDDDDDDWRK',
      'KRYWWYYWWYRK',
      'KRRRRDDRRRRK',
      'KKKKKKKKKKKK',
    ],
  },
};

/** 16x16 Famicom-style operator dialogue portraits (indexed colors, crisp nearest-neighbor). */
export const OPERATOR_PORTRAITS: Record<OperatorSpeaker, Record<OperatorMood, PixelSpriteDef>> = {
  human: {
    normal: {
      id: 'op_human_normal',
      size: 16,
      palette: {
        K: '#1e293b',
        H: '#451a03',
        S: '#fed7aa',
        B: '#d97706',
        C: '#334155',
        T: '#f59e0b',
        E: '#0f172a',
        M: '#b45309',
      },
      rows: [
        '....KKKKKKKK....',
        '...KHHHHHHHHK...',
        '..KHHHHHHHHHHK..',
        '.KHHSSSSSSSSHHK.',
        '.KHSSSEEEESSHHK.',
        '.KHSSESSSESSSHK.',
        '.KHSSSSSSSSSSHK.',
        '.KTTSSMMMMSSHHK.',
        '..KTSSTTTTSSTTK.',
        '...KSSSSSSSSK...',
        '..KKCCCCCCCCKK..',
        '.KCCCTTTTTTCCCK.',
        '.KCCCCCCCCCCCCK.',
        'KCCCCCCCCCCCCCCK',
        'KCCCCCCCCCCCCCCK',
        'KKKKKKKKKKKKKKKK',
      ],
    },
    alert: {
      id: 'op_human_alert',
      size: 16,
      palette: {
        K: '#1e293b',
        H: '#451a03',
        S: '#fed7aa',
        C: '#7f1d1d',
        T: '#ef4444',
        E: '#0f172a',
        M: '#dc2626',
        W: '#fef2f2',
      },
      rows: [
        '....KKKKKKKK....',
        '...KHHHHHHHHK...',
        '..KHHHHHHHHHHK..',
        '.KHHSSSSSSSSHHK.',
        '.KHSEESSSSEESHK.',
        '.KHSEESSSSEESHK.',
        '.KHSSSSSSSSSSHK.',
        '.KTTSSMMMMSSHHK.',
        '..KTSSMWWMSSK...',
        '...KSSMMMMSSK...',
        '..KKCCCCCCCCKK..',
        '.KCCCTTTTTTCCCK.',
        '.KCCCCCCCCCCCCK.',
        'KCCCCCCCCCCCCCCK',
        'KCCCCCCCCCCCCCCK',
        'KKKKKKKKKKKKKKKK',
      ],
    },
    happy: {
      id: 'op_human_happy',
      size: 16,
      palette: {
        K: '#1e293b',
        H: '#451a03',
        S: '#fed7aa',
        P: '#fb7185',
        C: '#334155',
        T: '#10b981',
        E: '#0f172a',
        W: '#ffffff',
      },
      rows: [
        '....KKKKKKKK....',
        '...KHHHHHHHHK...',
        '..KHHHHHHHHHHK..',
        '.KHHSSSSSSSSHHK.',
        '.KHSSESSSSESHHK.',
        '.KHSSEESSSESSHK.',
        '.KHPSSSSSSSSPHK.',
        '.KTTSWWWWWWSST K'.replace(/ /g, ''),
        '..KTSSSWWWSSK...',
        '...KSSSSSSSSK...',
        '..KKCCCCCCCCKK..',
        '.KCCCTTTTTTCCCK.',
        '.KCCCCCCCCCCCCK.',
        'KCCCCCCCCCCCCCCK',
        'KCCCCCCCCCCCCCCK',
        'KKKKKKKKKKKKKKKK',
      ],
    },
    calm: {
      id: 'op_human_calm',
      size: 16,
      palette: {
        K: '#1e293b',
        H: '#451a03',
        S: '#fed7aa',
        C: '#334155',
        T: '#f59e0b',
        E: '#0f172a',
        M: '#92400e',
      },
      rows: [
        '....KKKKKKKK....',
        '...KHHHHHHHHK...',
        '..KHHHHHHHHHHK..',
        '.KHHSSSSSSSSHHK.',
        '.KHSSESSSSESHHK.',
        '.KHSSESSSSESHHK.',
        '.KHSSSSSSSSSSHK.',
        '.KTTSSMMMMSSHHK.',
        '..KTSSSSSSSSK...',
        '...KSSSSSSSSK...',
        '..KKCCCCCCCCKK..',
        '.KCCCTTTTTTCCCK.',
        '.KCCCCCCCCCCCCK.',
        'KCCCCCCCCCCCCCCK',
        'KCCCCCCCCCCCCCCK',
        'KKKKKKKKKKKKKKKK',
      ],
    },
  },
  os_ai: {
    normal: {
      id: 'op_ai_normal',
      size: 16,
      palette: {
        K: '#0f172a',
        B: '#1e293b',
        C: '#38bdf8',
        L: '#bae6fd',
        W: '#f0f9ff',
        G: '#0284c7',
      },
      rows: [
        '....KKKKKKKK....',
        '..KKGGGGGGGGKK..',
        '.KGBBBBBBBBBBGK.',
        '.KBBCCCCCCCCBBK.',
        '.KBCLLWWWWLLCBK.',
        '.KBCLWCCCCWLCBK.',
        '.KBCLLLLLLLLCBK.',
        '.KBBCCCCCCCCBBK.',
        '.KBBBBGGGGGGGGK.',
        '..KBBCCCCCCBBK..',
        '...KKKKKKKKKK...',
        '..KBBBBBBBBBBK..',
        '.KBBCCGGGGCCBBK.',
        '.KBBBBBBBBBBBBK.',
        'KBBBBGGGGGGGBBBK',
        'KKKKKKKKKKKKKKKK',
      ],
    },
    alert: {
      id: 'op_ai_alert',
      size: 16,
      palette: {
        K: '#0f172a',
        B: '#1e293b',
        C: '#ef4444',
        L: '#fca5a5',
        W: '#fef2f2',
        G: '#991b1b',
      },
      rows: [
        '....KKKKKKKK....',
        '..KKGGGGGGGGKK..',
        '.KGBBBBBBBBBBGK.',
        '.KBBCCCCCCCCBBK.',
        '.KBCLLWWWWLLCBK.',
        '.KBCLWCCCCWLCBK.',
        '.KBCLLLLLLLLCBK.',
        '.KBBCCCCCCCCBBK.',
        '.KBBBBGGGGGGGGK.',
        '..KBBCCCCCCBBK..',
        '...KKKKKKKKKK...',
        '..KBBBBBBBBBBK..',
        '.KBBCCGGGGCCBBK.',
        '.KBBBBBBBBBBBBK.',
        'KBBBBGGGGGGGBBBK',
        'KKKKKKKKKKKKKKKK',
      ],
    },
    happy: {
      id: 'op_ai_happy',
      size: 16,
      palette: {
        K: '#0f172a',
        B: '#1e293b',
        C: '#34d399',
        L: '#a7f3d0',
        W: '#ecfdf5',
        G: '#059669',
      },
      rows: [
        '....KKKKKKKK....',
        '..KKGGGGGGGGKK..',
        '.KGBBBBBBBBBBGK.',
        '.KBBCCCCCCCCBBK.',
        '.KBCCWCCCCWCCBK.',
        '.KBCWCWWWWCWCBK.',
        '.KBCLLLLLLLLCBK.',
        '.KBBCCCCCCCCBBK.',
        '.KBBBBGGGGGGGGK.',
        '..KBBCCCCCCBBK..',
        '...KKKKKKKKKK...',
        '..KBBBBBBBBBBK..',
        '.KBBCCGGGGCCBBK.',
        '.KBBBBBBBBBBBBK.',
        'KBBBBGGGGGGGBBBK',
        'KKKKKKKKKKKKKKKK',
      ],
    },
    calm: {
      id: 'op_ai_calm',
      size: 16,
      palette: {
        K: '#0f172a',
        B: '#1e293b',
        C: '#818cf8',
        L: '#c7d2fe',
        W: '#eef2ff',
        G: '#4f46e5',
      },
      rows: [
        '....KKKKKKKK....',
        '..KKGGGGGGGGKK..',
        '.KGBBBBBBBBBBGK.',
        '.KBBCCCCCCCCBBK.',
        '.KBCLLLLLLLLCBK.',
        '.KBCLLWWWWLLCBK.',
        '.KBCLLLLLLLLCBK.',
        '.KBBCCCCCCCCBBK.',
        '.KBBBBGGGGGGGGK.',
        '..KBBCCCCCCBBK..',
        '...KKKKKKKKKK...',
        '..KBBBBBBBBBBK..',
        '.KBBCCGGGGCCBBK.',
        '.KBBBBBBBBBBBBK.',
        'KBBBBGGGGGGGBBBK',
        'KKKKKKKKKKKKKKKK',
      ],
    },
  },
};

export function inferOperatorMood(tag?: string): OperatorMood {
  if (tag === 'warn' || tag === 'boss_taunt' || tag === 'boss_equip_react') return 'alert';
  if (tag === 'victory') return 'happy';
  if (tag === 'layer') return 'calm';
  return 'normal';
}

export function getPixelSpriteBudgetStats(): {
  playerSprites: number;
  enemySprites: number;
  operatorPortraits: number;
  estimatedBytes: number;
} {
  const playerSprites = Object.keys(PLAYER_PIXEL_SPRITES).length;
  const enemySprites = Object.keys(ENEMY_PIXEL_SPRITES).length;
  const operatorPortraits =
    Object.keys(OPERATOR_PORTRAITS.human).length + Object.keys(OPERATOR_PORTRAITS.os_ai).length;
  const estimatedBytes =
    JSON.stringify(PLAYER_PIXEL_SPRITES).length +
    JSON.stringify(ENEMY_PIXEL_SPRITES).length +
    JSON.stringify(OPERATOR_PORTRAITS).length;
  return { playerSprites, enemySprites, operatorPortraits, estimatedBytes };
}
