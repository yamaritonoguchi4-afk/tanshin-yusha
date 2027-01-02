import {
  ArmorDef,
  DroppedEquipment,
  WeaponDef,
  WEAPON_CATALOG,
} from './catalog';

export type AmmoElement = 'blue' | 'black' | 'yellow';
export type BodyClass = 'knight' | 'witch' | 'tank' | 'thief';
export type EnemyTier = 'normal' | 'mid_boss' | 'boss';
export type WeaponCategory = 'ground' | 'air' | 'underground' | 'melee' | 'ranged' | 'explosive' | 'magic' | 'support';

export type { ArmorDef, DroppedEquipment, WeaponDef };
export { WEAPON_CATALOG };

export type WeaponArchetypeId =
  | 'sword'
  | 'grenade'
  | 'greatsword'
  | 'spear'
  | 'bow'
  | 'handgun'
  | 'assault_rifle'
  | 'shotgun'
  | 'sniper'
  | 'mine'
  | 'flamethrower'
  | 'shield'
  | 'knife'
  | 'throwing_knife'
  | 'launcher'
  | 'drone'
  | 'homing_missile'
  | 'shuriken'
  | 'wire'
  | 'wire_orange'
  | 'hammer'
  | 'laser'
  | 'magic_wings';

export type WeaponIconType = WeaponArchetypeId;

export type ChargeEffectType =
  | 'none'
  | 'throw_distance'
  | 'magic_power_area'
  | 'power_range'
  | 'slam_blast'
  | 'beam_power';

export type HitElement = AmmoElement | 'none';

export type CreatorWorkspaceTab = 'game' | 'weapons' | 'enemies' | 'map' | 'audio' | 'handoff';

export interface EnemyRoleStats {
  baseHp: number;
  baseDamage: number;
  speed: number;
  weight: number; // 重さ: knockback impulse = knockback / max(0.2, weight)
  radius: number;
  coneRange: number;
  coneHalfAngle: number;
  attackInterval: number;
}

export interface CustomMapEntity {
  id: number;
  role: EnemyRole;
  homeLayer: Layer;
  x: number;
  y: number;
  angle?: number;
}

export interface CustomMapData {
  stageId: number;
  name: string;
  startX: number;
  startY: number;
  /** Flat indices (y * MAP_SIZE + x) for black low wall units */
  walls: number[];
  /** Flat indices (y * MAP_SIZE + x) for blue high wall units */
  highWalls?: number[];
  entities: CustomMapEntity[];
  updatedAt: string;
}

export interface DropDifficultyLevel {
  level: number; // 1..100
  label: string;
  enemyMultiplier: number; // smooth curve from 1x up to 32x+
  tierIndex: number; // 0..5 mapping to VeryEasy..Lunatic
  tierName: string;
  rarityCap: number; // 1..6
  bonusDropChance: number; // 0..1
  researchBonusChance: number; // chance of double drop/research bonus
}

export const MAP_SIZE = 120; // 120x120 cells (1 cell = 1 meter)
export const START_CELL = { x: 6, y: 6 };
export const MID_BOSS_CELL = { x: 54, y: 48 };
export const BOSS_CELL = { x: 112, y: 112 };

// All movement & projectile speeds are 1/3 of legacy values
export const SPEEDS = {
  PLAYER: 3.833, // ~3.83 cells/s
  ENEMY_NORMAL: 1.6, // ~1.6 cells/s
  ENEMY_FAST: 1.85,
  ENEMY_SLOW: 1.15,
  ENEMY_BOSS: 1.25,
  HANDGUN_BULLET: 12.667, // ~12.67 cells/s
  ENEMY_BULLET: 4.5, // ~4.5 cells/s
  BOSS_BULLET: 3.5, // ~3.5 cells/s
} as const;

export const HANDGUN_RANGE = 3.0; // 3 cells = 3m
export const HANDGUN_DAMAGE = 25; // Fixed damage, no crit, no falloff

export const AMBUSH_WARNING_SECONDS = 2.2; // >= 2.0s mandatory warning
export const IDLE_TURN_MIN_SEC = 2.3;
export const IDLE_TURN_MAX_SEC = 3.8;
export const TURN_SMOOTH_DURATION = 0.38; // Smooth 90° turn duration in seconds

export type GamePhase =
  | 'TITLE'
  | 'HUB'
  | 'PLAYING'
  | 'PAUSED'
  | 'VICTORY'
  | 'RETREAT'
  | 'GAME_OVER';

export type Layer = 'ground' | 'air' | 'underground';
export type PlayerLayer = 'ground' | 'underground';

export type EnemyRole = 'normal' | 'wall' | 'gun' | 'sword' | 'shield' | 'mid_boss' | 'boss';

export type DifficultyKey =
  | 'VeryEasy'
  | 'Easy'
  | 'Normal'
  | 'Hard'
  | 'VeryHard'
  | 'Lunatic'
  | 'Shura';

export interface DifficultyPreset {
  key: DifficultyKey;
  label: string;
  multiplier: number;
}

export const DIFFICULTY_PRESETS: DifficultyPreset[] = [
  { key: 'VeryEasy', label: 'VeryEasy', multiplier: 1 },
  { key: 'Easy', label: 'Easy', multiplier: 2 },
  { key: 'Normal', label: 'Normal', multiplier: 4 },
  { key: 'Hard', label: 'Hard', multiplier: 8 },
  { key: 'VeryHard', label: 'VeryHard', multiplier: 16 },
  { key: 'Lunatic', label: 'Lunatic', multiplier: 32 },
  { key: 'Shura', label: '修羅モード', multiplier: 64 },
];

export type EnemyState =
  | 'idle'
  | 'turn_to_attacker'
  | 'ambush_warning'
  | 'chase'
  | 'return';

export type BurrowState = 'burrowed' | 'telegraphing' | 'surfaced';

export type StagePhaseKind =
  | 'intel'
  | 'defense'
  | 'approach'
  | 'assault_kill_wave'
  | 'assault_timed_wave'
  | 'boss_duel';

export type NpcPersona = 'female' | 'male' | 'child' | 'elder';

export interface NpcUnit {
  id: number;
  x: number;
  y: number;
  homeX?: number;
  homeY?: number;
  wanderAngle?: number;
  wanderTimer?: number;
  walkPhase?: number;
  label: string;
  emotion: string;
  line: string;
  deathLine?: string;
  persona?: NpcPersona;
  spoken: boolean;
  bonusPoints?: number;
  collected?: boolean;
  alive?: boolean;
  deathFlash?: number;
}

export interface DataServerObjective {
  x: number;
  y: number;
  radius: number;
  progress: number; // 0..targetTime
  targetTime: number;
  mode: 'collect' | 'defend';
  completed: boolean;
  label: string;
  lockPercent?: number; // 0..100 (defense defeat at >= 100)
  touchingEnemies?: number;
  playerTooFar?: boolean;
}

export interface WaveConfig {
  mode: 'none' | 'kill' | 'timed';
  maxWaves: number;
  enemiesPerWave: number;
  intervalSec: number; // Used for timed wave mode
  targetDefeats: number; // Total enemies to defeat to clear assault stages
}

export type ScoreRank = 'S' | 'A' | 'B' | 'C';

export interface ScoreBreakdown {
  stageId: number;
  phaseKind: StagePhaseKind;
  totalScore: number;
  rank: ScoreRank;
  clearTimeSec: number;
  kills: number;
  stealthBonus: number;
  timeBonus: number;
  shotsFired: number;
  ammoPenalty: number;
  damageTaken: number;
  damagePenalty: number;
  mpUsed: number;
  mpPenalty: number;
  alertsTriggered: number;
  alertPenalty: number;
  dialogueBonus?: number;
  dialoguesCollected?: number;
  dialogueTotal?: number;
  residentsSpoken?: number;
  residentsTotal?: number;
  baseScore?: number;
  missionBonusTotal?: number;
  missionBonuses?: Array<{ label: string; points: number; highlight?: boolean }>;
  hitCount?: number;
  npcKills?: number;
  npcKillPenalty?: number;
  achievedAt: string;
}

export interface StageScoreRecord {
  bestScore: number;
  bestRank: ScoreRank;
  bestTimeSec: number;
  minKills: number;
  plays: number;
  history: ScoreBreakdown[];
}

export interface OperatorCallout {
  id: number;
  speaker: 'human' | 'okinawa_ai';
  speakerLabel: string;
  tag?: 'nav' | 'warn' | 'boss_taunt' | 'boss_equip_react' | 'layer';
  text: string;
  life: number;
  maxLife: number;
}

export interface OperatorLogEntry {
  at: string;
  stageId: number;
  event: string;
  detail: string;
}

export interface EnemyPart {
  id: string;
  label: string;
  offsetX: number; // local offset relative to enemy center (rotated by enemy angle)
  offsetY: number;
  radius: number;
  hp: number;
  maxHp: number;
  isWeakPoint: boolean;
  broken: boolean;
}

export interface Enemy {
  id: number;
  role: EnemyRole;
  tier: EnemyTier; // normal (80% atten) / mid_boss (30% atten) / boss (0% atten, 2 drops)
  homeLayer: Layer;
  currentLayer: Layer;
  x: number;
  y: number;
  spawnX: number;
  spawnY: number;
  angle: number;
  targetAngle: number;
  turnTimer: number;
  turnSpeed: number;
  isTurning: boolean;
  hp: number;
  maxHp: number;
  baseHp: number;
  baseDamage: number;
  speed: number;
  weight: number; // 重さ (爆風ノックバック耐性)
  knockbackVx: number;
  knockbackVy: number;
  radius: number;
  coneRange: number;
  coneHalfAngle: number;
  state: EnemyState;
  attackCooldown: number;
  attackInterval: number;
  hitFlash: number;
  discovered: boolean;
  ambushTimer: number;
  ambushCellX: number;
  ambushCellY: number;
  lastTunnelKey: number;
  outOfSightTimer: number;
  wallGridX: number;
  wallGridY: number;
  wallHeight?: 'low' | 'high'; // low = black (fly/blue pass unless adjacent), high = blue (blocks all)
  // Underground burrow mechanics (trap stationary vs roaming ambush)
  isStationary?: boolean;
  burrowState?: BurrowState;
  detectRadius?: number;
  moveSpeed?: number;
  surfaceTelegraphDuration?: number;
  exposedDuration?: number;
  burrowTimer?: number;
  undergroundVulnerableTag?: boolean;
  alive: boolean;
  variant: number;
  parts?: EnemyPart[];
  // Special defense/district enemy traits
  isFast?: boolean;
  isSniper?: boolean;
  knockbackResist?: boolean;
  unitLabel?: string;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  element: HitElement;
  layer: Layer;
  x: number;
  y: number;
  vx: number;
  vy: number;
  startX: number;
  startY: number;
  maxRange: number;
  damage: number;
  radius: number;
  aoeRadius?: number;
  knockback?: number;
  kind?: 'bullet' | 'grenade' | 'mine' | 'missile' | 'flame' | 'wire' | 'drone_shot' | 'laser_zone';
  life?: number;
  maxLife?: number;
  homing?: boolean;
  armed?: boolean;
  pierce?: boolean;
  hitIds?: number[];
  selfDamage?: boolean;
  isBoss: boolean;
  alive: boolean;
}

export interface DropItem {
  id: number;
  type: 'max_hp' | 'heal' | 'equipment' | 'ammo';
  healPercent?: 2 | 5 | 10;
  equipment?: DroppedEquipment;
  layer: PlayerLayer;
  x: number;
  y: number;
  ttl: number;
  collected: boolean;
}

export interface MissionLootEntry {
  uid: number;
  item: DroppedEquipment;
  recovered?: boolean;
  isNew?: boolean;
  newCount?: number;
}

export interface MissionResult {
  outcome: 'VICTORY' | 'RETREAT' | 'GAME_OVER';
  stageId: number;
  recoveryRatePct: number;
  entries: MissionLootEntry[];
  score?: ScoreBreakdown;
  isNewBest?: boolean;
  maxHpBonusEarned?: number;
  maxHpBonusFromDrop?: number;
  maxHpBonusFromScore?: number;
  maxHpBonusDiscarded?: number;
}

export interface AmmoPickerState {
  dropId: number;
  candidates: Array<{
    slotIndex: number;
    weaponId: string;
    name: string;
    usesLeft: number;
    maxUses: number;
  }>;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  range: number;
  element: HitElement;
  layer: PlayerLayer;
  life: number;
  maxLife: number;
  kind?: 'slash' | 'sector' | 'laser' | 'blast' | 'wire' | 'shield_wave';
  width?: number;
  halfAngle?: number;
  followPlayer?: boolean;
  swingDir?: 1 | -1;
}

export interface HitMarker {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface KeyBindings {
  moveUp: string;
  moveDown: string;
  moveLeft: string;
  moveRight: string;
  attack: string;
  switchWeapon: string;
  special: string;
  actionMove: string; // Witch flight / Thief dash
  reload: string;
  ammoBlue: string;
  ammoBlack: string;
  ammoYellow: string;
  toggleLayer: string;
  snipeMode?: string;
  menu: string;
}

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  moveUp: 'KeyW',
  moveDown: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  attack: 'Space',
  switchWeapon: 'KeyQ',
  special: 'KeyE',
  actionMove: 'ShiftLeft',
  reload: 'KeyR',
  ammoBlue: 'Digit1',
  ammoBlack: 'Digit2',
  ammoYellow: 'Digit3',
  toggleLayer: 'KeyF',
  snipeMode: 'KeyV',
  menu: 'Escape',
};

export type TouchMode = 'auto' | 'on' | 'off';
export type TouchLayoutPreset = 'standard' | 'compact' | 'left_handed';

export interface TouchControlConfig {
  enabled: TouchMode;
  leftZoneWidthPct: number; // 25..60
  rightZoneWidthPct: number; // 25..60
  buttonScale: number; // 0.7..1.6
  opacity: number; // 0.3..1.0
  preset: TouchLayoutPreset;
  joystickOffsetX: number;
  joystickOffsetY: number;
  attackOffsetX: number;
  attackOffsetY: number;
  subBtnOffsetX: number;
  subBtnOffsetY: number;
}

export const DEFAULT_TOUCH_CONFIG: TouchControlConfig = {
  enabled: 'auto',
  leftZoneWidthPct: 42,
  rightZoneWidthPct: 42,
  buttonScale: 1.0,
  opacity: 0.76,
  preset: 'standard',
  joystickOffsetX: 0,
  joystickOffsetY: 0,
  attackOffsetX: 0,
  attackOffsetY: 0,
  subBtnOffsetX: 0,
  subBtnOffsetY: 0,
};

export interface ClassLoadout {
  equippedArmorId: string;
  equippedWeaponIds: string[];
  equippedSpecialId: string | null;
}

export interface PlayerProfile {
  bodyClass: BodyClass;
  equippedArmorId: string;
  equippedWeaponIds: string[]; // up to 3 slots (unlimited weight-based)
  equippedSpecialId: string | null;
  /** Remembered loadout per class so switching bodyClass restores that class's valid gear. */
  classLoadouts?: Partial<Record<BodyClass, ClassLoadout>>;
  ownedWeapons: Record<string, number>; // itemId -> total collected count (1 = unlocked, 100 = +1%)
  ownedArmors: Record<string, number>;
  ownedSpecials: Record<string, number>;
  clearedStageIds: number[];
  selectedStageId: number;
  permanentMaxHpBonus: number;
  keyBindings: KeyBindings;
  operatorLogs?: OperatorLogEntry[];
  hiddenBalanceBias?: number; // Secretly tuned by Okinawa AI operator from collected logs
  touchControls?: TouchControlConfig;
  stageScores?: Record<number, StageScoreRecord>;
  /** Enemy keys (`role:homeLayer`) defeated at least once, unlocked for player DPS test room. */
  defeatedEnemyKeys?: string[];
}

export interface GameConfig {
  difficultyKey: DifficultyKey;
  shuraMultiplier: number; // >= 32
  soundEnabled: boolean;
  bgmVolume?: number; // 0..1
  bgmMuted?: boolean;
  zoom: number; // 0.75 | 1.0 | 1.25
  allWeaponsUnlocked: boolean;
  showGridHeaders: boolean;
  showAirLayer: boolean;
  showGroundLayer: boolean;
  showUndergroundLayer: boolean;
  debugRevealStealth: boolean; // Test-only toggle (default false!)
  previewOperators?: boolean; // Creator-only preview before Stage 10 clear
  previewAllStages?: boolean; // Creator-only sequential lock bypass
  visualStyle?: 'shape' | 'pixel'; // 'shape' (default triangle/dot) or 'pixel' (Famicom sprite overlay)
  touchControls?: TouchControlConfig;
}

export interface VerificationStats {
  totalSpawnedEnemies: number;
  aliveEnemies: number;
  wallCount: number;
  renderedEnemiesLastFrame: number;
  fps: number;
  spatialHashChecks: number;
  tunnelCellCount: number;
  holeCount: number;
  ambushWarningsTriggered: number;
  blindSpotTurnsTriggered: number;
  hitsBlueOnAir: number;
  hitsBlueOnGround: number;
  hitsBlackOnGround: number;
  blockedBlackOnAir: number;
  hitsYellowOnUnderground: number;
  blockedYellowOnGround: number;
  playerEnteredUndergroundCount: number;
  groundEnemyEnteredUndergroundCount: number;
  airEnemyBlockedUndergroundCount: number;
  bossDefeated: boolean;
  maxHpPickups: number;
  healPickups: number;
}

export interface WeaponSlotRuntimeHud {
  weaponId: string;
  name: string;
  iconType?: WeaponIconType;
  active: boolean;
  magLeft: number;
  magSize: number;
  reloadLeft: number;
  reloadTime: number;
  usesLeft: number | null;
  maxUses: number | null;
  mpCost: number;
  chargeTime?: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  stageId: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  stamina: number;
  maxStamina: number;
  isFlying: boolean;
  isDashing: boolean;
  mpExhausted?: boolean;
  staminaExhausted?: boolean;
  onLowWallPerch?: boolean;
  flightPhase?: 'ground' | 'takeoff' | 'airborne' | 'landing';
  bodyClass: BodyClass;
  totalWeight: number;
  weightLimit: number;
  overweightRatio: number; // 0 = not overweight, 0.2 = 20% over
  playerX: number;
  playerY: number;
  cellLabel: string;
  playerLayer: PlayerLayer;
  ammoElement: AmmoElement;
  activeWeaponId: string;
  activeWeaponName: string;
  activeWeaponIcon?: WeaponIconType;
  isCharging?: boolean;
  chargeRatio?: number;
  chargeLabel?: string;
  weaponSlots: WeaponSlotRuntimeHud[];
  specialName: string | null;
  specialUsesLeft: number;
  specialMaxUses: number;
  specialCooldownLeft: number;
  unlockedWeaponIds: string[];
  canToggleHole: boolean;
  onTunnelCell: boolean;
  difficultyKey: DifficultyKey;
  effectiveMultiplier: number;
  aliveEnemies: number;
  totalEnemies: number;
  wallRemaining: number;
  tunnelCells: number;
  holeCells: number;
  midBossAlive: boolean;
  bossAlive: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossDistance: number;
  activeAmbushCount: number;
  missionLoot: MissionLootEntry[];
  ammoPicker: AmmoPickerState | null;
  statusNote: string;
  regionName?: string;
  stagePhaseLabel?: string;
  operatorsUnlocked?: boolean;
  operatorCallout?: OperatorCallout | null;
  bgmTrackLabel?: string;
  snipeMode?: boolean;
  isSniperEquipped?: boolean;
  phaseKind?: StagePhaseKind;
  objectiveLabel?: string;
  objectiveProgress?: number; // 0..1
  waveLabel?: string;
  defenseLockPercent?: number; // 0..100
  defenseRemainingSec?: number;
  defensePlayerTooFar?: boolean;
  defenseTouchingCount?: number;
  activeNpcLine?: { label: string; text: string; bonusPoints?: number; justCollected?: boolean; isDeath?: boolean } | null;
  dialoguesCollected?: number;
  dialogueTotal?: number;
  missionElapsedSec?: number;
  shotsFired?: number;
  damageTaken?: number;
  mpUsed?: number;
  alertsTriggered?: number;
  kills?: number;
  isTestRange?: boolean;
  testRangeTargetLabel?: string;
  testRangeTotalDmg?: number;
  testRangeElapsedSec?: number;
  testRangeDps?: number;
  testRangeKills?: number;
  testRangeTargetMove?: boolean;
  verification: VerificationStats;
}

export interface TestRangeConfig {
  bodyClass: BodyClass;
  armorId: string;
  weaponIds: string[];
  specialId: string | null;
  targetKey: string;
  enemyMultiplier: number;
  targetMove: boolean;
  sourceTab?: 'creator_weapons' | 'player_hub';
}

export interface SavePayload {
  version: number;
  savedAt: string;
  seed: number;
  difficultyKey: DifficultyKey;
  shuraMultiplier: number;
  hp: number;
  maxHp: number;
  playerX: number;
  playerY: number;
  playerLayer: PlayerLayer;
  ammoElement: AmmoElement;
  activeWeaponId: string;
  allWeaponsUnlocked: boolean;
  kills: number;
  tunnelCount: number;
  maxHpPickups: number;
  healPickups: number;
  defeatedWallCount: number;
  tunnelCells?: number[];
  holeCells?: number[];
  deadWallKeys?: number[];
  profile?: PlayerProfile;
}

export interface EncryptedEnvelope {
  algo: 'AES-GCM-256';
  hashAlgo: 'SHA-256';
  iv: string; // base64
  ciphertext: string; // base64
  sha256: string; // hex of original JSON payload
  ciphertextSha256: string; // hex of ciphertext bytes for instant tamper audit
  savedAt: string;
}

export interface SaveAuditLog {
  id: number;
  timestamp: string;
  action: 'SAVE' | 'DECRYPT_OK' | 'TAMPER_INJECT' | 'VERIFY_FAIL' | 'CLEAR' | 'INFO';
  message: string;
  detail?: string;
}

export function columnIndexToLabel(index: number): string {
  let n = index;
  let label = '';
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
}

export function formatCellCoord(x: number, y: number): string {
  const cx = Math.max(0, Math.min(MAP_SIZE - 1, Math.floor(x)));
  const cy = Math.max(0, Math.min(MAP_SIZE - 1, Math.floor(y)));
  return `${columnIndexToLabel(cx)}${cy + 1}`;
}

export function getEffectiveMultiplier(key: DifficultyKey, shuraMultiplier: number): number {
  if (key === 'Shura') {
    return Math.max(32, Math.round(shuraMultiplier || 32));
  }
  const preset = DIFFICULTY_PRESETS.find((p) => p.key === key);
  return preset ? preset.multiplier : 1;
}

export function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function angleDiff(from: number, to: number): number {
  return normalizeAngle(to - from);
}

export function elementLabel(el: HitElement): string {
  if (el === 'none') return '無属性 (全層)';
  if (el === 'blue') return '青 (空+地上)';
  if (el === 'black') return '黒 (地上)';
  return '黄 (地中)';
}
