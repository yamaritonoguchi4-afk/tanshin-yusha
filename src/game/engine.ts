import { soundFX } from './audio';
import { bgmFX } from './bgm';
import {
  canClassEquipWeapon,
  getAllEffectiveWeapons,
  getArmorById,
  getResearchBonusPct,
  getSpecialById,
  getWeaponById,
  rollEquipmentDrop,
  STAGE_CATALOG,
  TIER_DEFS,
} from './catalog';
import { getCustomMap } from './editorStore';
import { createEnemyParts, generateAntNestWorld, generateWorldFromCustomMap, getEffectiveRoleStats } from './mapGen';
import { inferNpcPersona } from './npcLore/persona';
import {
  areOperatorsUnlocked,
  createOperatorCallout,
  createSecretAiLog,
  getRegionForStage,
  getStagePhaseInfo,
} from './regions';
import { drawWeaponIcon } from './weaponIcons';
import { getShieldVariantSpec } from './weaponGenerator';
import {
  getThiefDashProfile,
  getWitchWeaponWarningColor,
  isMagicArchetype,
  THIEF_DASH_CONFIG,
  WITCH_FLIGHT_CONFIG,
} from './classRules';
import { computeMissionScoreBreakdown } from './engineCombat';
import { cellKey, getElementColor, getEnemyVisualColor } from './engineUtils';
import {
  drawPixelSprite,
  ENEMY_PIXEL_SPRITES,
  PLAYER_PIXEL_SPRITES,
} from './pixelSprites';
import {
  computeMaxHpFromProfile,
  computeWeightStats,
  createDefaultProfile,
  normalizeProfile,
} from './profile';
import { SpatialHash } from './spatialHash';
import { ALL_ENEMY_TEST_TARGETS, getEnemyDefeatKey, IMMORTAL_DUMMY_TARGET } from './weaponStats';
import {
  AMBUSH_WARNING_SECONDS,
  AmmoElement,
  AmmoPickerState,
  angleDiff,
  BOSS_CELL,
  columnIndexToLabel,
  DataServerObjective,
  DropItem,
  Enemy,
  EnemyRole,
  formatCellCoord,
  GameConfig,
  GamePhase,
  getEffectiveMultiplier,
  HitElement,
  HitMarker,
  HudSnapshot,
  IDLE_TURN_MAX_SEC,
  IDLE_TURN_MIN_SEC,
  Layer,
  MAP_SIZE,
  MID_BOSS_CELL,
  MissionLootEntry,
  MissionResult,
  NpcUnit,
  OperatorCallout,
  Particle,
  PlayerLayer,
  PlayerProfile,
  Projectile,
  SavePayload,
  ScoreBreakdown,
  ScoreRank,
  SlashEffect,
  SPEEDS,
  StagePhaseKind,
  START_CELL,
  TestRangeConfig,
  TURN_SMOOTH_DURATION,
  VerificationStats,
  WaveConfig,
  WEAPON_CATALOG,
  WeaponDef,
  WeaponSlotRuntimeHud,
} from './types';

interface WireTrap {
  id: number;
  damage: number;
  element: HitElement;
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
  hitEnemyIds: Set<number>;
  playerInside: boolean;
  knockback: number;
  selfDamage: boolean;
  colorScheme: 'gray' | 'orange';
}

const isWireArchetype = (archetype: string): boolean =>
  archetype === 'wire' || archetype === 'wire_orange';

const WIRE_TRAP_DURATION_SEC = 20.0;
const WIRE_POINT_SPACING = 0.36;
const WIRE_HIT_RADIUS = 0.24;
const KNIFE_DASH_DIST = 2.0;
const KNIFE_DASH_DURATION = 0.11;
const SHIELD_BASH_DURATION = 0.09;
const SHIELD_AGGRO_RANGE = 18.0;
const SHIELD_MAX_CHARGE_HOLD_SEC = 10.0;
const SHIELD_LONG_CHARGE_THRESHOLD_SEC = 3.0;
const SHIELD_LONG_CHARGE_COOLDOWN_SEC = 1.0;

function distPointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-8) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * vx + (py - ay) * vy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

export class GameEngine {
  private mainCanvas: HTMLCanvasElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onAutoSave: (payload: SavePayload, reason: string) => void;
  private onMissionEnd?: (result: MissionResult) => void;
  private onEnemyDefeated?: (key: string) => void;

  public config: GameConfig;
  private phase: GamePhase = 'TITLE';
  private profile: PlayerProfile = createDefaultProfile();
  private currentStageId = 1;

  // World & entities
  private enemies: Enemy[] = [];
  private wallLookup: Int32Array = new Int32Array(MAP_SIZE * MAP_SIZE).fill(-1);
  private spatialHash = new SpatialHash(MAP_SIZE, 4);
  private projectiles: Projectile[] = [];
  private drops: DropItem[] = [];
  private slashes: SlashEffect[] = [];
  private hitMarkers: HitMarker[] = [];
  private particles: Particle[] = [];

  // Underground tunnels (starts strictly at 0!)
  private tunnelCells: Set<number> = new Set();
  private holeCells: Set<number> = new Set();

  // Player state
  private player = {
    x: START_CELL.x + 0.5,
    y: START_CELL.y + 0.5,
    angle: 0,
    hp: 100,
    maxHp: 100,
    mp: 0,
    maxMp: 0,
    stamina: 0,
    maxStamina: 0,
    isFlying: false,
    isDashing: false,
    layer: 'ground' as PlayerLayer,
    ammoElement: 'blue' as AmmoElement,
    activeWeaponId: 'handgun',
    fireCooldown: 0,
    invulnTimer: 0,
    radius: 0.28,
    hitDotRadius: 0.09,
    kills: 0,
    defeatedWallCount: 0,
  };

  // Multi-weapon slot runtime (reloads tick even when switched out!)
  private weaponSlots: Array<{
    weaponId: string;
    magLeft: number;
    reloadLeft: number;
    usesLeft: number | null;
    fireCooldown: number;
  }> = [];
  private activeSlotIndex = 0;
  private specialUsesLeft = 0;
  private specialCooldownLeft = 0;
  private overchargeTimer = 0;
  private missionLoot: MissionLootEntry[] = [];
  private nextLootUid = 1;
  private ammoPicker: AmmoPickerState | null = null;
  private ammoPickerCooldown = 0;

  // Input state
  private keys = new Set<string>();
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseDownLeft = false;
  private rightMouseDown = false;
  private rightMouseHoldElapsed = 0;
  private rightMouseReloadTriggered = false;
  private hasMouseMoved = false;
  private lastAimInput: 'mouse' | 'keyboard' = 'keyboard';
  private lastMouseClientX = -1;
  private lastMouseClientY = -1;
  private isCharging = false;
  private chargeElapsed = 0;
  private chargeWeaponId = '';
  private attackWasHeld = false;
  private snipeMode = false;
  private lockFacingFromMove = false;
  private virtualInput = {
    moveX: 0,
    moveY: 0,
    aimActive: false,
    aimX: 0,
    aimY: 0,
    attackHeld: false,
    actionHeld: false,
  };

  // Camera (center in world cell coords)
  private camX = START_CELL.x + 2.5;
  private camY = START_CELL.y + 1.5;

  // Timing & loop
  private rafId: number | null = null;
  private lastTime = 0;
  private hudTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private nextEntityId = 10000;
  private statusNote = '準備完了 — ハンドガン装備（射程3m）';
  private statusNoteTimer = 0;
  private seed = 20261227;
  private midBossRef: Enemy | null = null;
  private bossRef: Enemy | null = null;
  private deadWallKeys: Set<number> = new Set();

  // Operator callouts (2-operator system unlocked after Region 1 Stage 10 clear)
  private operatorQueue: OperatorCallout[] = [];
  private activeCallout: OperatorCallout | null = null;
  private nextCalloutId = 1;
  private seenMidBossCallout = false;
  private seenBossCallout = false;
  private seenBurrowWarnCallout = false;
  private grainPatternCache: Map<number, CanvasPattern | null> = new Map();

  // Mission objectives, NPCs, assault waves & scoring telemetry
  private phaseKind: StagePhaseKind = 'intel';
  private npcs: NpcUnit[] = [];
  private dataServer: DataServerObjective | null = null;
  private waveConfig: WaveConfig = {
    mode: 'none',
    maxWaves: 0,
    enemiesPerWave: 0,
    intervalSec: 0,
    targetDefeats: 0,
  };
  private currentWave = 1;
  private waveSpawnTimer = 0;
  private activeNpcLine: {
    label: string;
    text: string;
    bonusPoints?: number;
    justCollected?: boolean;
    isDeath?: boolean;
  } | null = null;
  private activeNpcLineTimer = 0;
  private dialogueBonusEarned = 0;
  private dialoguesCollected = 0;
  private dialogueTotal = 0;
  private npcKills = 0;
  private missionMaxHpPickups = 0;
  private missionElapsedSec = 0;
  private shotsFired = 0;
  private damageTaken = 0;
  private hitCount = 0;
  private usedNonMeleeWeapon = false;
  private mpUsed = 0;
  private alertsTriggered = 0;
  private bossVolleyCount = 0;

  // Live playable multi-weapon test range state (does not mutate real player save)
  private testRangeConfig: TestRangeConfig | null = null;
  private savedRealProfile: PlayerProfile | null = null;
  private testRangeElapsed = 0;
  private testRangeTotalDmg = 0;
  private testRangeKills = 0;
  private testRangeRespawnTimer = 0;

  // Deployed steel wire traps (Thief hold-and-move trap trails)
  private wireTraps: WireTrap[] = [];
  private activeWireTrap: WireTrap | null = null;
  private activeWireSlotIndex = -1;
  private nextWireTrapId = 1;
  private wireLastStaminaDrained = false;

  // Knife 2-tile invincible dash state (no knockback; vulnerable immediately after dash ends)
  private knifeDashTimer = 0;
  private knifeDashDirX = 0;
  private knifeDashDirY = 0;
  private knifeDashSpeed = KNIFE_DASH_DIST / KNIFE_DASH_DURATION;
  private knifeDashHitIds = new Set<number>();
  private knifeDashDamage = 0;
  private knifeDashElement: HitElement = 'black';
  private knifeDashRange = 1.65;
  private swordSwingDir: 1 | -1 = 1;

  // Shield bash forward lunge state (max 1 tile based on charge ratio)
  private shieldBashTimer = 0;
  private shieldBashDirX = 0;
  private shieldBashDirY = 0;
  private shieldBashSpeed = 0;
  private shieldBashHitIds = new Set<number>();
  private shieldBashDamage = 0;
  private shieldBashElement: HitElement = 'black';
  private shieldBashWidth = 2.4;
  private shieldBashDepth = 0.8;
  private shieldBashKnockback = 18;
  private shieldBashAngle = 0;
  private shieldChargeHoldSec = 0;

  // Witch charge-driven flight & low-wall perch state
  private witchFlightPhase: 'ground' | 'takeoff' | 'airborne' | 'landing' = 'ground';
  private witchFlightElapsed = 0;
  private witchLandingTimer = 0;
  private mpExhausted = false;
  private onLowWallPerch = false;

  // Thief charge-driven dash & stamina exhaustion state
  private staminaExhausted = false;
  private thiefDashHoldSec = 0;
  private thiefDashMaxSec: number = THIEF_DASH_CONFIG.defaultNonExclusiveDashSec;

  // Verification stats
  private verification: VerificationStats = this.createEmptyVerification();

  // Reusable scratch arrays
  private queryBuf: Enemy[] = [];
  private renderBuf: Enemy[] = [];

  // Header layout constants (px)
  private readonly HEADER_COL_HEIGHT = 24;
  private readonly HEADER_ROW_WIDTH = 38;

  constructor(
    mainCanvas: HTMLCanvasElement,
    initialConfig: GameConfig,
    onHudUpdate: (snap: HudSnapshot) => void,
    onAutoSave: (payload: SavePayload, reason: string) => void,
    onMissionEnd?: (result: MissionResult) => void
  ) {
    this.mainCanvas = mainCanvas;
    const ctx = mainCanvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.config = { ...initialConfig };
    this.onHudUpdate = onHudUpdate;
    this.onAutoSave = onAutoSave;
    this.onMissionEnd = onMissionEnd;
    soundFX.enabled = this.config.soundEnabled;
    bgmFX.setSettings(
      true,
      this.config.bgmVolume ?? 0.7,
      Boolean(this.config.bgmMuted)
    );

    this.initLoadoutRuntime();
    this.resetWorld(this.seed);
  }

  public setOnEnemyDefeated(cb: (key: string) => void): void {
    this.onEnemyDefeated = cb;
  }

  public getProfile(): PlayerProfile {
    return this.profile;
  }

  public setProfile(next: PlayerProfile): void {
    this.profile = normalizeProfile(next);
    this.initLoadoutRuntime();
    this.player.maxHp = computeMaxHpFromProfile(this.profile);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp || this.player.maxHp);
    if (this.phase === 'HUB' || this.phase === 'TITLE') {
      this.player.hp = this.player.maxHp;
    }
    this.emitHud();
  }

  private initLoadoutRuntime(): void {
    const equipped = this.profile.equippedWeaponIds.length > 0
      ? this.profile.equippedWeaponIds
      : ['handgun'];
    this.weaponSlots = equipped.map((id) => {
      const def = getWeaponById(id);
      return {
        weaponId: def.id,
        magLeft: def.magSize,
        reloadLeft: 0,
        usesLeft: def.maxUses,
        fireCooldown: 0,
      };
    });
    this.activeSlotIndex = Math.min(this.activeSlotIndex, Math.max(0, this.weaponSlots.length - 1));
    const activeDef = getWeaponById(this.weaponSlots[this.activeSlotIndex].weaponId);
    this.player.activeWeaponId = activeDef.id;
    this.player.ammoElement = activeDef.defaultElement;

    const sp = this.profile.equippedSpecialId ? getSpecialById(this.profile.equippedSpecialId) : null;
    this.specialUsesLeft = sp ? sp.maxUses : 0;
    this.specialCooldownLeft = 0;
    this.overchargeTimer = 0;

    if (this.profile.bodyClass === 'witch') {
      this.player.maxMp = WITCH_FLIGHT_CONFIG.maxMp;
      this.player.mp = WITCH_FLIGHT_CONFIG.maxMp;
      this.player.maxStamina = 0;
      this.player.stamina = 0;
    } else if (this.profile.bodyClass === 'thief') {
      this.player.maxStamina = THIEF_DASH_CONFIG.maxStamina;
      this.player.stamina = THIEF_DASH_CONFIG.maxStamina;
      this.player.maxMp = 0;
      this.player.mp = 0;
    } else {
      this.player.maxMp = 0;
      this.player.mp = 0;
      this.player.maxStamina = 0;
      this.player.stamina = 0;
    }
    this.player.isFlying = false;
    this.player.isDashing = false;
    this.witchFlightPhase = 'ground';
    this.witchFlightElapsed = 0;
    this.witchLandingTimer = 0;
    this.mpExhausted = false;
    this.onLowWallPerch = false;
    this.staminaExhausted = false;
    this.thiefDashHoldSec = 0;
  }

  private createEmptyVerification(): VerificationStats {
    return {
      totalSpawnedEnemies: 0,
      aliveEnemies: 0,
      wallCount: 0,
      renderedEnemiesLastFrame: 0,
      fps: 60,
      spatialHashChecks: 0,
      tunnelCellCount: 0,
      holeCount: 0,
      ambushWarningsTriggered: 0,
      blindSpotTurnsTriggered: 0,
      hitsBlueOnAir: 0,
      hitsBlueOnGround: 0,
      hitsBlackOnGround: 0,
      blockedBlackOnAir: 0,
      hitsYellowOnUnderground: 0,
      blockedYellowOnGround: 0,
      playerEnteredUndergroundCount: 0,
      groundEnemyEnteredUndergroundCount: 0,
      airEnemyBlockedUndergroundCount: 0,
      bossDefeated: false,
      maxHpPickups: 0,
      healPickups: 0,
    };
  }

  setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  private getCellPx(): number {
    const base = 44 * this.config.zoom;
    return Math.round(this.snipeMode ? base * 0.68 : base);
  }

  public toggleSnipeMode(): void {
    // Snipe mode is now triggered automatically while holding attack (charging) with a sniper weapon.
    if (this.phase !== 'PLAYING') return;
    const activeWeapon = this.getActiveWeapon();
    if (activeWeapon.archetype !== 'sniper') {
      this.snipeMode = false;
      this.setNote('スナイパーライフル装備中に攻撃ボタンを長押しするとスナイプモードになります');
      this.emitHud();
      return;
    }
    this.setNote('スナイパーライフルは攻撃ボタン長押し（溜め）中にスナイプモードになります');
    this.emitHud();
  }

  public setTouchMode(active: boolean): void {
    this.lockFacingFromMove = active;
  }

  public setVirtualMove(dx: number, dy: number): void {
    this.virtualInput.moveX = Math.max(-1, Math.min(1, dx));
    this.virtualInput.moveY = Math.max(-1, Math.min(1, dy));
  }

  public setVirtualAim(active: boolean, dx: number, dy: number): void {
    this.virtualInput.aimActive = active;
    if (active && Math.hypot(dx, dy) > 0.08) {
      this.virtualInput.aimX = dx;
      this.virtualInput.aimY = dy;
      this.lastAimInput = 'keyboard';
    }
  }

  public setVirtualAttack(held: boolean): void {
    if (held) {
      soundFX.unlock();
      bgmFX.unlock();
    }
    this.virtualInput.attackHeld = held;
  }

  public setVirtualAction(held: boolean): void {
    this.virtualInput.actionHeld = held;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.resetRightMouse();
    if (next !== 'PLAYING') {
      this.isCharging = false;
      this.chargeElapsed = 0;
      this.shieldChargeHoldSec = 0;
      this.snipeMode = false;
      this.attackWasHeld = false;
    }
    if (next === 'TITLE' || next === 'HUB') {
      bgmFX.stop();
      this.operatorQueue = [];
      this.activeCallout = null;
    }
    this.emitHud();
  }

  public startGame(): void {
    this.startMission(this.profile.selectedStageId || 1);
  }

  public startMission(stageId = 1): void {
    if (this.testRangeConfig && this.savedRealProfile) {
      this.profile = this.savedRealProfile;
      this.savedRealProfile = null;
      this.testRangeConfig = null;
    }
    soundFX.unlock();
    bgmFX.unlock();
    const custom = getCustomMap(stageId);
    const stage = STAGE_CATALOG.find((s) => s.id === stageId && (s.implemented || Boolean(custom))) || STAGE_CATALOG[0];
    this.currentStageId = custom ? stageId : stage.id;
    this.seed = stage.seed;
    this.ammoPicker = null;
    this.ammoPickerCooldown = 0;
    this.missionLoot = [];
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.shieldChargeHoldSec = 0;
    this.snipeMode = false;
    this.attackWasHeld = false;
    this.operatorQueue = [];
    this.activeCallout = null;
    this.seenMidBossCallout = false;
    this.seenBossCallout = false;
    this.seenBurrowWarnCallout = false;
    this.initLoadoutRuntime();
    this.resetWorld(this.seed);
    this.phase = 'PLAYING';
    bgmFX.playStage(this.currentStageId);
    bgmFX.setUnderground(false);

    const region = getRegionForStage(this.currentStageId);
    const phaseInfo = getStagePhaseInfo(this.currentStageId);
    this.setNote(
      custom
        ? `カスタムマップ「${custom.name}」(Stage ${stageId}) 出撃！`
        : `${region.themeLabel} #${stage.id}（${phaseInfo.label}）出撃！`
    );
    this.enqueueOperator(
      'human',
      phaseInfo.phase === 'boss_duel'
        ? `エリアボス確認。無理はせず、弾幕の隙間を見て確実にいきましょう！`
        : phaseInfo.phase === 'intel'
        ? `情報収集任務です。住民の声に耳を傾けつつ、隠れてサーバーへ近づいてください。`
        : phaseInfo.phase === 'defense'
        ? `防衛戦開始！サーバーから半径8マス以内を維持して90秒間守り抜いてください！（爆発物の巻き込み注意）`
        : phaseInfo.phase === 'assault_kill_wave' || phaseInfo.phase === 'assault_timed_wave'
        ? `強襲警戒！全敵がこちらへ向かってきます。四方からの増援に注意して！`
        : `${region.themeLabel}エリアへ突入しました。市民の安全と装備バランス、大丈夫ですか？`,
      'nav',
      4.5
    );
    this.enqueueOperator(
      'okinawa_ai',
      phaseInfo.phase === 'intel'
        ? `【戦術情報】情報収集フェーズ。撃破数が少ないほど高評価（潜入ボーナス）。`
        : phaseInfo.phase === 'defense'
        ? `【戦術情報】防衛戦。半径8マス以内・敵接触と爆発物の爆風を防ぎつつ90秒耐久でクリア（ロック100%で敗北）。`
        : phaseInfo.phase === 'assault_kill_wave'
        ? `【戦術情報】強襲（撃破補充）。全滅のたび四方から新手が出現。目標撃破数でクリア。`
        : phaseInfo.phase === 'assault_timed_wave'
        ? `【戦術情報】強襲（時間制補充）。一定時間ごとに増援出現。弾幕回避を優先。`
        : `【戦術情報】${phaseInfo.label}。${region.hasAirThreat ? '航空脅威あり（青/無属性推奨）。' : '閉所環境（自傷注意）。'}`,
      'nav',
      5.0
    );
    this.recordAiLog('stage_start', `${region.themeLabel} S${this.currentStageId} ${phaseInfo.phase}`, 0);
    this.emitHud();
  }

  public startCustomMapPreview(stageId: number): void {
    this.profile.selectedStageId = stageId;
    this.startMission(stageId);
  }

  public returnToHub(): void {
    if (this.testRangeConfig && this.savedRealProfile) {
      this.profile = this.savedRealProfile;
      this.savedRealProfile = null;
      this.testRangeConfig = null;
      this.initLoadoutRuntime();
    }
    this.ammoPicker = null;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.resetRightMouse();
    this.operatorQueue = [];
    this.activeCallout = null;
    bgmFX.stop();
    this.phase = 'HUB';
    this.emitHud();
  }

  public isTestRangeActive(): boolean {
    return this.testRangeConfig !== null;
  }

  public startTestRange(cfg: TestRangeConfig): void {
    soundFX.unlock();
    bgmFX.unlock();
    if (!this.savedRealProfile) {
      this.savedRealProfile = {
        ...this.profile,
        ownedWeapons: { ...this.profile.ownedWeapons },
        ownedArmors: { ...this.profile.ownedArmors },
        ownedSpecials: { ...this.profile.ownedSpecials },
        equippedWeaponIds: [...this.profile.equippedWeaponIds],
        clearedStageIds: [...this.profile.clearedStageIds],
        defeatedEnemyKeys: [...(this.profile.defeatedEnemyKeys || [])],
      };
    }

    const base = this.savedRealProfile;
    const validWeaponIds = cfg.weaponIds.filter((id) =>
      canClassEquipWeapon(getWeaponById(id), cfg.bodyClass)
    );
    const loadoutWeapons =
      validWeaponIds.length > 0
        ? validWeaponIds
        : [cfg.bodyClass === 'witch' ? 'handgun' : 'handgun'];

    const tempOwnedWeapons: Record<string, number> = { ...base.ownedWeapons };
    for (const id of loadoutWeapons) {
      tempOwnedWeapons[id] = Math.max(1, tempOwnedWeapons[id] || 0);
    }
    const tempOwnedArmors: Record<string, number> = { ...base.ownedArmors };
    tempOwnedArmors[cfg.armorId] = Math.max(1, tempOwnedArmors[cfg.armorId] || 0);
    const tempOwnedSpecials: Record<string, number> = { ...base.ownedSpecials };
    if (cfg.specialId) {
      tempOwnedSpecials[cfg.specialId] = Math.max(1, tempOwnedSpecials[cfg.specialId] || 0);
    }

    this.profile = {
      ...base,
      bodyClass: cfg.bodyClass,
      equippedArmorId: cfg.armorId,
      equippedWeaponIds: [...loadoutWeapons],
      equippedSpecialId: cfg.specialId || null,
      ownedWeapons: tempOwnedWeapons,
      ownedArmors: tempOwnedArmors,
      ownedSpecials: tempOwnedSpecials,
    };

    this.testRangeConfig = { ...cfg, weaponIds: [...loadoutWeapons] };
    this.testRangeElapsed = 0;
    this.testRangeTotalDmg = 0;
    this.testRangeKills = 0;
    this.testRangeRespawnTimer = 0;
    this.activeSlotIndex = 0;
    this.ammoPicker = null;
    this.ammoPickerCooldown = 0;
    this.missionLoot = [];
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.shieldChargeHoldSec = 0;
    this.snipeMode = false;
    this.attackWasHeld = false;
    this.operatorQueue = [];
    this.activeCallout = null;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.resetRightMouse();

    this.initLoadoutRuntime();
    this.buildTestRangeWorld();
    this.phase = 'PLAYING';
    bgmFX.stop();
    const targetDef =
      cfg.targetKey === 'dummy'
        ? IMMORTAL_DUMMY_TARGET
        : ALL_ENEMY_TEST_TARGETS.find((t) => t.key === cfg.targetKey) || IMMORTAL_DUMMY_TARGET;
    this.setNote(
      `実戦テスト出撃（武器${loadoutWeapons.length}本 / 対象: ${targetDef.label}）— Q/右クリック/数字キーで切替`
    );
    this.emitHud();
  }

  public resetTestRangeStats(): void {
    if (!this.testRangeConfig) return;
    this.testRangeElapsed = 0;
    this.testRangeTotalDmg = 0;
    this.testRangeKills = 0;
    this.testRangeRespawnTimer = 0;
    this.projectiles = [];
    this.drops = [];
    this.slashes = [];
    this.hitMarkers = [];
    this.particles = [];
    this.wireTraps = [];
    this.activeWireTrap = null;
    this.activeWireSlotIndex = -1;
    this.knifeDashTimer = 0;
    this.knifeDashHitIds.clear();
    this.shieldBashTimer = 0;
    this.shieldBashHitIds.clear();
    this.missionMaxHpPickups = 0;
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.shieldChargeHoldSec = 0;
    this.initLoadoutRuntime();
    const maxHp = computeMaxHpFromProfile(this.profile);
    this.player.maxHp = maxHp;
    this.player.hp = maxHp;
    this.player.layer = 'ground';
    this.player.x = 60.5;
    this.player.y = 60.5;
    this.camX = 62.5;
    this.camY = 60.5;
    this.enemies = this.enemies.filter((e) => e.role === 'wall');
    this.wallLookup.fill(-1);
    for (let i = 0; i < this.enemies.length; i++) {
      const w = this.enemies[i];
      if (w.alive && w.wallGridX >= 0 && w.wallGridY >= 0) {
        this.wallLookup[cellKey(w.wallGridX, w.wallGridY)] = i;
      }
    }
    this.spawnTestRangeTarget();
    this.rebuildSpatialHash();
    this.setNote('計測・弾薬・HP・対象をリセットしました');
    this.emitHud();
  }

  public exitTestRange(): void {
    if (this.savedRealProfile) {
      this.profile = this.savedRealProfile;
      this.savedRealProfile = null;
    }
    this.testRangeConfig = null;
    this.testRangeElapsed = 0;
    this.testRangeTotalDmg = 0;
    this.testRangeKills = 0;
    this.testRangeRespawnTimer = 0;
    this.activeSlotIndex = 0;
    this.initLoadoutRuntime();
    this.ammoPicker = null;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.resetRightMouse();
    this.operatorQueue = [];
    this.activeCallout = null;
    bgmFX.stop();
    this.phase = 'HUB';
    this.emitHud();
  }

  private buildTestRangeWorld(): void {
    this.enemies = [];
    this.wallLookup = new Int32Array(MAP_SIZE * MAP_SIZE).fill(-1);
    this.nextEntityId = 20000;
    this.midBossRef = null;
    this.bossRef = null;
    this.projectiles = [];
    this.drops = [];
    this.slashes = [];
    this.hitMarkers = [];
    this.particles = [];
    this.wireTraps = [];
    this.activeWireTrap = null;
    this.activeWireSlotIndex = -1;
    this.knifeDashTimer = 0;
    this.knifeDashHitIds.clear();
    this.shieldBashTimer = 0;
    this.shieldBashHitIds.clear();
    this.missionMaxHpPickups = 0;
    this.tunnelCells.clear();
    this.holeCells.clear();
    this.deadWallKeys.clear();
    this.npcs = [];
    this.dataServer = null;
    this.waveConfig = { mode: 'none', maxWaves: 0, enemiesPerWave: 0, intervalSec: 0, targetDefeats: 0 };
    this.phaseKind = 'assault_kill_wave';
    this.activeNpcLine = null;
    this.activeNpcLineTimer = 0;
    this.missionElapsedSec = 0;
    this.shotsFired = 0;
    this.damageTaken = 0;
    this.hitCount = 0;
    this.usedNonMeleeWeapon = false;
    this.mpUsed = 0;
    this.alertsTriggered = 0;

    // Sample cover walls for testing blast destruction & Witch flying over low walls
    const lowWallCoords: Array<[number, number]> = [
      [57, 55], [57, 56],
      [69, 55], [69, 56], [69, 57],
    ];
    const highWallCoords: Array<[number, number]> = [
      [57, 64], [57, 65],
      [69, 63], [69, 64], [69, 65],
    ];
    const addTestWall = (gx: number, gy: number, height: 'low' | 'high') => {
      const idx = this.enemies.length;
      const wallHp = height === 'high' ? 180 : 90;
      this.enemies.push({
        id: this.nextEntityId++,
        role: 'wall',
        tier: 'normal',
        homeLayer: 'ground',
        currentLayer: 'ground',
        x: gx + 0.5,
        y: gy + 0.5,
        spawnX: gx + 0.5,
        spawnY: gy + 0.5,
        angle: 0,
        targetAngle: 0,
        turnTimer: 999,
        turnSpeed: 0,
        isTurning: false,
        hp: wallHp,
        maxHp: wallHp,
        baseHp: wallHp,
        baseDamage: 0,
        speed: 0,
        weight: 9999,
        knockbackVx: 0,
        knockbackVy: 0,
        radius: 0.5,
        coneRange: 0,
        coneHalfAngle: 0,
        state: 'idle',
        attackCooldown: 999,
        attackInterval: 999,
        hitFlash: 0,
        discovered: true,
        ambushTimer: 0,
        ambushCellX: gx,
        ambushCellY: gy,
        lastTunnelKey: -1,
        outOfSightTimer: 0,
        wallGridX: gx,
        wallGridY: gy,
        wallHeight: height,
        alive: true,
        variant: 0,
      });
      this.wallLookup[cellKey(gx, gy)] = idx;
    };
    for (const [gx, gy] of lowWallCoords) addTestWall(gx, gy, 'low');
    for (const [gx, gy] of highWallCoords) addTestWall(gx, gy, 'high');

    // One underground hole + short tunnel strip for testing yellow weapons / underground movement
    const holeKey = cellKey(60, 63);
    this.holeCells.add(holeKey);
    const tunnelCoords: Array<[number, number]> = [
      [60, 63], [60, 64], [60, 65], [61, 65], [62, 65],
    ];
    for (const [gx, gy] of tunnelCoords) {
      this.tunnelCells.add(cellKey(gx, gy));
    }

    const maxHp = computeMaxHpFromProfile(this.profile);
    this.player = {
      x: 60.5,
      y: 60.5,
      angle: 0,
      hp: maxHp,
      maxHp,
      mp: this.profile.bodyClass === 'witch' ? WITCH_FLIGHT_CONFIG.maxMp : 0,
      maxMp: this.profile.bodyClass === 'witch' ? WITCH_FLIGHT_CONFIG.maxMp : 0,
      stamina: this.profile.bodyClass === 'thief' ? THIEF_DASH_CONFIG.maxStamina : 0,
      maxStamina: this.profile.bodyClass === 'thief' ? THIEF_DASH_CONFIG.maxStamina : 0,
      isFlying: false,
      isDashing: false,
      layer: 'ground',
      ammoElement: this.player.ammoElement || 'blue',
      activeWeaponId: this.weaponSlots[this.activeSlotIndex]?.weaponId || 'handgun',
      fireCooldown: 0,
      invulnTimer: 0,
      radius: 0.28,
      hitDotRadius: 0.09,
      kills: 0,
      defeatedWallCount: 0,
    };
    this.camX = 63.0;
    this.camY = 60.5;

    this.verification = this.createEmptyVerification();
    this.spawnTestRangeTarget();
    this.rebuildSpatialHash();
    this.verification.totalSpawnedEnemies = this.enemies.length;
    this.verification.aliveEnemies = this.enemies.length;
  }

  private spawnTestRangeTarget(): void {
    const cfg = this.testRangeConfig;
    if (!cfg) return;
    const isDummy = cfg.targetKey === 'dummy';
    const targetDef = isDummy
      ? IMMORTAL_DUMMY_TARGET
      : ALL_ENEMY_TEST_TARGETS.find((t) => t.key === cfg.targetKey) || IMMORTAL_DUMMY_TARGET;

    const tx = 65.5;
    const ty = 60.5;
    if (isDummy || targetDef.role === 'dummy') {
      const dummy: Enemy = {
        id: this.nextEntityId++,
        role: 'normal',
        tier: 'normal',
        homeLayer: 'ground',
        currentLayer: 'ground',
        x: tx,
        y: ty,
        spawnX: tx,
        spawnY: ty,
        angle: Math.PI,
        targetAngle: Math.PI,
        turnTimer: 999,
        turnSpeed: 0,
        isTurning: false,
        hp: 9999999,
        maxHp: 9999999,
        baseHp: 9999999,
        baseDamage: 0,
        speed: 0,
        weight: 9999,
        knockbackVx: 0,
        knockbackVy: 0,
        radius: 0.44,
        coneRange: 0,
        coneHalfAngle: 0,
        state: 'idle',
        attackCooldown: 999,
        attackInterval: 999,
        hitFlash: 0,
        discovered: true,
        ambushTimer: 0,
        ambushCellX: Math.floor(tx),
        ambushCellY: Math.floor(ty),
        lastTunnelKey: -1,
        outOfSightTimer: 0,
        wallGridX: -1,
        wallGridY: -1,
        alive: true,
        variant: 0,
        knockbackResist: true,
        unitLabel: 'サンドバッグ ∞',
      };
      this.enemies.push(dummy);
      this.midBossRef = null;
      this.bossRef = null;
      return;
    }

    const role = targetDef.role;
    const mult = Math.max(1, cfg.enemyMultiplier || 1);
    const stats = getEffectiveRoleStats(role);
    const hp = Math.max(1, Math.round(stats.baseHp * mult));
    const parts = createEnemyParts(role, mult);
    const radius =
      role === 'boss' ? 1.1 : role === 'mid_boss' ? 0.78 : role === 'shield' ? 0.42 : 0.34;
    const enemy: Enemy = {
      id: this.nextEntityId++,
      role,
      tier: role === 'boss' ? 'boss' : role === 'mid_boss' ? 'mid_boss' : 'normal',
      homeLayer: targetDef.layer,
      currentLayer: targetDef.layer,
      x: tx,
      y: ty,
      spawnX: tx,
      spawnY: ty,
      angle: Math.PI,
      targetAngle: Math.PI,
      turnTimer: 1.5,
      turnSpeed: Math.PI / 1.4,
      isTurning: false,
      hp,
      maxHp: hp,
      baseHp: stats.baseHp,
      baseDamage: stats.baseDamage,
      speed: stats.speed,
      weight: stats.weight,
      knockbackVx: 0,
      knockbackVy: 0,
      radius,
      coneRange: cfg.targetMove ? stats.coneRange : 0,
      coneHalfAngle: Math.PI / 2.2,
      state: cfg.targetMove ? 'chase' : 'idle',
      attackCooldown: 0.9,
      attackInterval: stats.attackInterval,
      hitFlash: 0,
      discovered: true,
      ambushTimer: 0,
      ambushCellX: Math.floor(tx),
      ambushCellY: Math.floor(ty),
      lastTunnelKey: -1,
      outOfSightTimer: 0,
      wallGridX: -1,
      wallGridY: -1,
      alive: true,
      variant: 0,
      parts,
      unitLabel: `${targetDef.label}${mult > 1 ? ` ×${mult}` : ''}`,
    };
    this.enemies.push(enemy);
    this.midBossRef = role === 'mid_boss' ? enemy : null;
    this.bossRef = role === 'boss' ? enemy : null;
  }

  public retreatMission(): void {
    if (this.testRangeConfig) {
      this.exitTestRange();
      return;
    }
    if (this.phase !== 'PLAYING' && this.phase !== 'PAUSED') return;
    this.ammoPicker = null;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.resetRightMouse();
    bgmFX.stop();
    this.recordAiLog('retreat', `S${this.currentStageId} hp=${Math.round(this.player.hp)}`, -0.008);
    // Retreat recovery: 20% individual roll for EVERY collected equipment drop!
    const entries: MissionLootEntry[] = this.missionLoot.map((entry) => ({
      ...entry,
      recovered: Math.random() < 0.2,
    }));
    const discardedHp = this.missionMaxHpPickups;
    this.missionMaxHpPickups = 0;
    this.phase = 'RETREAT';
    this.onMissionEnd?.({
      outcome: 'RETREAT',
      stageId: this.currentStageId,
      recoveryRatePct: 20,
      entries,
      maxHpBonusEarned: 0,
      maxHpBonusDiscarded: discardedHp,
    });
    this.setNote(
      discardedHp > 0
        ? `撤退完了（装備回収率20% / 今回取得の体力+${discardedHp}個は破棄）`
        : '撤退完了（ドロップ回収率20%で個別抽選しました）'
    );
    this.emitHud();
  }

  public resetWorld(newSeed?: number): void {
    if (newSeed !== undefined) this.seed = newSeed;
    const mult = getEffectiveMultiplier(
      this.config.difficultyKey,
      this.config.shuraMultiplier
    );
    const custom = getCustomMap(this.currentStageId);
    const world = custom
      ? generateWorldFromCustomMap(custom, mult)
      : generateAntNestWorld(mult, this.seed, this.currentStageId);
    this.enemies =
      world.phaseKind === 'defense'
        ? world.enemies.filter((e) => e.role === 'wall' || e.coneRange <= 0 || e.coneRange >= 100)
        : world.enemies;
    this.wallLookup = world.wallLookup;
    this.nextEntityId = world.nextId + 500;
    this.midBossRef = this.enemies.find((e) => e.role === 'mid_boss') || null;
    this.bossRef = this.enemies.find((e) => e.role === 'boss') || null;

    this.projectiles = [];
    this.drops = [];
    this.slashes = [];
    this.hitMarkers = [];
    this.particles = [];
    this.wireTraps = [];
    this.activeWireTrap = null;
    this.activeWireSlotIndex = -1;
    this.knifeDashTimer = 0;
    this.knifeDashHitIds.clear();
    this.shieldBashTimer = 0;
    this.shieldBashHitIds.clear();
    this.tunnelCells.clear();
    this.holeCells.clear();
    this.missionLoot = [];
    this.ammoPicker = null;
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.shieldChargeHoldSec = 0;
    this.witchFlightPhase = 'ground';
    this.witchFlightElapsed = 0;
    this.witchLandingTimer = 0;
    this.mpExhausted = false;
    this.onLowWallPerch = false;
    this.staminaExhausted = false;
    this.thiefDashHoldSec = 0;

    this.phaseKind = world.phaseKind;
    this.npcs = world.npcs.map((n) => ({
      ...n,
      homeX: n.homeX ?? n.x,
      homeY: n.homeY ?? n.y,
      wanderAngle: n.wanderAngle ?? Math.random() * Math.PI * 2,
      wanderTimer: n.wanderTimer ?? 1 + Math.random() * 1.5,
      walkPhase: n.walkPhase ?? Math.random() * Math.PI * 2,
      spoken: false,
      collected: false,
      alive: n.alive !== false,
      deathFlash: 0,
    }));
    this.dialogueBonusEarned = 0;
    this.dialoguesCollected = 0;
    this.dialogueTotal = this.npcs.filter((n) => Boolean(n.bonusPoints)).length;
    this.npcKills = 0;
    this.missionMaxHpPickups = 0;
    this.dataServer = world.dataServer ? { ...world.dataServer } : null;
    this.waveConfig = { ...world.waveConfig };
    this.currentWave = 1;
    this.waveSpawnTimer = world.waveConfig.intervalSec > 0 ? world.waveConfig.intervalSec : 0;
    this.activeNpcLine = null;
    this.activeNpcLineTimer = 0;
    this.missionElapsedSec = 0;
    this.shotsFired = 0;
    this.damageTaken = 0;
    this.hitCount = 0;
    this.usedNonMeleeWeapon = false;
    this.mpUsed = 0;
    this.alertsTriggered = 0;
    this.bossVolleyCount = 0;

    const isDefense = world.phaseKind === 'defense';
    const startX = custom && !isDefense ? custom.startX : world.startPos.x;
    const startY = custom && !isDefense ? custom.startY : world.startPos.y;
    const maxHp = computeMaxHpFromProfile(this.profile);
    this.player = {
      x: startX + 0.5,
      y: startY + 0.5,
      angle: 0,
      hp: maxHp,
      maxHp,
      mp: this.profile.bodyClass === 'witch' ? WITCH_FLIGHT_CONFIG.maxMp : 0,
      maxMp: this.profile.bodyClass === 'witch' ? WITCH_FLIGHT_CONFIG.maxMp : 0,
      stamina: this.profile.bodyClass === 'thief' ? THIEF_DASH_CONFIG.maxStamina : 0,
      maxStamina: this.profile.bodyClass === 'thief' ? THIEF_DASH_CONFIG.maxStamina : 0,
      isFlying: false,
      isDashing: false,
      layer: 'ground',
      ammoElement: this.player.ammoElement || 'blue',
      activeWeaponId: this.weaponSlots[this.activeSlotIndex]?.weaponId || 'handgun',
      fireCooldown: 0,
      invulnTimer: 0,
      radius: 0.28,
      hitDotRadius: 0.09,
      kills: 0,
      defeatedWallCount: 0,
    };

    this.camX = this.player.x + 2.0;
    this.camY = this.player.y + 1.0;

    this.verification = this.createEmptyVerification();
    this.verification.totalSpawnedEnemies = this.enemies.length;
    this.verification.aliveEnemies = this.enemies.length;
    this.verification.wallCount = world.totalWallCount;

    this.deadWallKeys.clear();
    this.rebuildSpatialHash();
    if (this.phaseKind === 'defense' && this.dataServer && this.dataServer.mode === 'defend') {
      const defTier = this.getDefenseDistrictTier();
      this.waveSpawnTimer = defTier === 0 ? 4.0 : 5.0;
      this.currentWave = 1;
      this.spawnDefenseWave(1);
      this.setNote(`防衛戦開始！サーバーから半径8マス以内を維持して90秒耐え抜こう`);
    } else {
      this.setNote(`マップ生成完了（敵 ${this.enemies.length}体 / 初期通路 0マス）`);
    }
    this.emitHud();
  }

  public updateConfig(partial: Partial<GameConfig>): void {
    const prevMult = getEffectiveMultiplier(
      this.config.difficultyKey,
      this.config.shuraMultiplier
    );
    this.config = { ...this.config, ...partial };
    soundFX.enabled = this.config.soundEnabled;
    bgmFX.setSettings(
      true,
      this.config.bgmVolume ?? 0.7,
      Boolean(this.config.bgmMuted)
    );

    const nextMult = getEffectiveMultiplier(
      this.config.difficultyKey,
      this.config.shuraMultiplier
    );
    if (prevMult !== nextMult) {
      // Scale existing enemy HP proportionally while keeping ratio
      const ratio = nextMult / Math.max(1, prevMult);
      for (const e of this.enemies) {
        if (!e.alive) continue;
        e.maxHp = Math.max(1, Math.round(e.baseHp * nextMult));
        e.hp = Math.min(e.maxHp, Math.max(1, Math.round(e.hp * ratio)));
      }
      this.setNote(`難易度倍率を ${nextMult}倍 に変更しました`);
    }

    if (partial.allWeaponsUnlocked === false) {
      this.player.activeWeaponId = 'handgun';
    }

    this.emitHud();
  }

  public setAmmoElement(el: AmmoElement): void {
    this.player.ammoElement = el;
    const label = el === 'blue' ? '青（空+地上）' : el === 'black' ? '黒（地上のみ）' : '黄（地中のみ）';
    this.setNote(`弾属性を ${label} に切替`);
    this.emitHud();
  }

  public getUnlockedWeapons(): WeaponDef[] {
    if (this.config.allWeaponsUnlocked) {
      return WEAPON_CATALOG.filter((w) => canClassEquipWeapon(getWeaponById(w.id), this.profile.bodyClass));
    }
    return this.weaponSlots
      .map((s) => getWeaponById(s.weaponId))
      .filter((w) => canClassEquipWeapon(w, this.profile.bodyClass));
  }

  public cycleWeapon(): void {
    const list = this.config.allWeaponsUnlocked
      ? WEAPON_CATALOG.filter((w) => canClassEquipWeapon(getWeaponById(w.id), this.profile.bodyClass))
      : this.weaponSlots.map((s) => getWeaponById(s.weaponId));
    if (list.length <= 1) {
      this.setNote('装備中の武器は1つだけです（拠点の「装備」で追加可能）');
      this.emitHud();
      return;
    }
    if (this.config.allWeaponsUnlocked) {
      const idx = list.findIndex((w) => w.id === this.player.activeWeaponId);
      const next = list[(idx + 1) % list.length];
      this.selectWeapon(next.id);
      return;
    }
    const prevSlot = this.weaponSlots[this.activeSlotIndex];
    if (
      prevSlot &&
      getWeaponById(prevSlot.weaponId).archetype === 'shield' &&
      this.shieldChargeHoldSec >= SHIELD_LONG_CHARGE_THRESHOLD_SEC
    ) {
      prevSlot.fireCooldown = Math.max(prevSlot.fireCooldown, SHIELD_LONG_CHARGE_COOLDOWN_SEC);
      this.hitMarkers.push({
        x: this.player.x,
        y: this.player.y - 0.72,
        text: '再発動 1.0s',
        color: '#f59e0b',
        life: 0.75,
        maxLife: 0.75,
      });
    }
    this.activeSlotIndex = (this.activeSlotIndex + 1) % this.weaponSlots.length;
    const slot = this.weaponSlots[this.activeSlotIndex];
    const next = getWeaponById(slot.weaponId);
    this.player.activeWeaponId = next.id;
    this.player.ammoElement = next.defaultElement;
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.shieldChargeHoldSec = 0;
    this.snipeMode = false;
    this.setNote(`武器切替: ${next.name}${slot.reloadLeft > 0 ? ' (リロード中)' : ''}`);
    this.emitHud();
  }

  public selectWeaponSlot(slotIdx: number): void {
    if (slotIdx < 0 || slotIdx >= this.weaponSlots.length) return;
    if (slotIdx !== this.activeSlotIndex) {
      const prevSlot = this.weaponSlots[this.activeSlotIndex];
      if (
        prevSlot &&
        getWeaponById(prevSlot.weaponId).archetype === 'shield' &&
        this.shieldChargeHoldSec >= SHIELD_LONG_CHARGE_THRESHOLD_SEC
      ) {
        prevSlot.fireCooldown = Math.max(prevSlot.fireCooldown, SHIELD_LONG_CHARGE_COOLDOWN_SEC);
        this.hitMarkers.push({
          x: this.player.x,
          y: this.player.y - 0.72,
          text: '再発動 1.0s',
          color: '#f59e0b',
          life: 0.75,
          maxLife: 0.75,
        });
      }
    }
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.shieldChargeHoldSec = 0;
    this.snipeMode = false;
    this.activeSlotIndex = slotIdx;
    const slot = this.weaponSlots[slotIdx];
    const w = getWeaponById(slot.weaponId);
    this.player.activeWeaponId = w.id;
    this.player.ammoElement = w.defaultElement;
    this.setNote(`枠${slotIdx + 1}: ${w.name}${slot.reloadLeft > 0 ? ` (リロード ${slot.reloadLeft.toFixed(1)}s)` : ''}`);
    this.emitHud();
  }

  public selectWeapon(id: string): void {
    const def = getWeaponById(id);
    if (!canClassEquipWeapon(def, this.profile.bodyClass)) {
      this.setNote('MPを使用する武器はウィッチ専用です');
      this.emitHud();
      return;
    }
    const prevSlot = this.weaponSlots[this.activeSlotIndex];
    if (
      prevSlot &&
      prevSlot.weaponId !== id &&
      getWeaponById(prevSlot.weaponId).archetype === 'shield' &&
      this.shieldChargeHoldSec >= SHIELD_LONG_CHARGE_THRESHOLD_SEC
    ) {
      prevSlot.fireCooldown = Math.max(prevSlot.fireCooldown, SHIELD_LONG_CHARGE_COOLDOWN_SEC);
      this.hitMarkers.push({
        x: this.player.x,
        y: this.player.y - 0.72,
        text: '再発動 1.0s',
        color: '#f59e0b',
        life: 0.75,
        maxLife: 0.75,
      });
    }
    const slotIdx = this.weaponSlots.findIndex((s) => s.weaponId === id);
    if (slotIdx >= 0) {
      this.activeSlotIndex = slotIdx;
    } else if (this.config.allWeaponsUnlocked) {
      this.weaponSlots.push({
        weaponId: def.id,
        magLeft: def.magSize,
        reloadLeft: 0,
        usesLeft: def.maxUses,
        fireCooldown: 0,
      });
      this.activeSlotIndex = this.weaponSlots.length - 1;
    } else {
      return;
    }
    const w = def;
    this.player.activeWeaponId = w.id;
    this.player.ammoElement = w.defaultElement;
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.shieldChargeHoldSec = 0;
    this.snipeMode = false;
    this.setNote(`武器装備: ${w.name}`);
    this.emitHud();
  }

  public triggerManualReload(): void {
    const slot = this.weaponSlots[this.activeSlotIndex];
    if (!slot) return;
    const def = getWeaponById(slot.weaponId);
    if (def.magSize <= 0 || def.reloadTime <= 0) return;
    if (slot.reloadLeft > 0 || slot.magLeft >= def.magSize) return;
    if (slot.usesLeft !== null && slot.usesLeft <= 0) return;
    this.isCharging = false;
    this.chargeElapsed = 0;
    this.shieldChargeHoldSec = 0;
    this.snipeMode = false;
    slot.reloadLeft = def.reloadTime;
    this.setNote(`${def.name} リロード中 (${def.reloadTime.toFixed(1)}s)`);
    this.emitHud();
  }

  public activateSpecialGear(): void {
    if (this.phase !== 'PLAYING') return;
    if (!this.profile.equippedSpecialId) return;
    const sp = getSpecialById(this.profile.equippedSpecialId);
    if (!sp) return;
    if (this.specialUsesLeft <= 0) {
      this.setNote(`${sp.name} の使用回数が残っていません（弾ドロップ対象外）`);
      this.emitHud();
      return;
    }
    if (this.specialCooldownLeft > 0) {
      this.setNote(`${sp.name} クールダウン中 (${this.specialCooldownLeft.toFixed(1)}s)`);
      this.emitHud();
      return;
    }
    this.specialUsesLeft--;
    this.specialCooldownLeft = sp.cooldown;
    soundFX.pickup(true);

    if (sp.effectType === 'medkit') {
      const heal = Math.max(1, Math.round((this.player.maxHp * sp.power) / 100));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.hitMarkers.push({ x: this.player.x, y: this.player.y - 0.5, text: `+${heal}`, color: '#15803d', life: 0.9, maxLife: 0.9 });
      this.setNote(`${sp.name}: HP+${heal}`);
    } else if (sp.effectType === 'barrier') {
      this.player.invulnTimer = Math.max(this.player.invulnTimer, sp.power);
      this.spawnParticles(this.player.x, this.player.y, '#38bdf8', 16);
      this.setNote(`${sp.name}: ${sp.power}秒間無敵バリア`);
    } else if (sp.effectType === 'overcharge') {
      if (this.profile.bodyClass === 'witch' && sp.id === 'sp_mana_burst') {
        this.player.mp = this.player.maxMp;
        this.overchargeTimer = 5.0;
        this.setNote(`${sp.name}: MP全回復＆5秒強化`);
      } else {
        this.overchargeTimer = sp.power;
        this.setNote(`${sp.name}: ${sp.power}秒間攻撃強化`);
      }
      this.spawnParticles(this.player.x, this.player.y, '#eab308', 14);
    } else if (sp.effectType === 'blink') {
      const tx = this.player.x + Math.cos(this.player.angle) * sp.power;
      const ty = this.player.y + Math.sin(this.player.angle) * sp.power;
      if (this.canPlayerStand(tx, ty)) {
        this.spawnParticles(this.player.x, this.player.y, '#0f172a', 10);
        this.player.x = tx;
        this.player.y = ty;
        this.spawnParticles(tx, ty, '#38bdf8', 12);
      }
      this.setNote(`${sp.name}: 瞬間回避！`);
    } else if (sp.effectType === 'nova' || sp.effectType === 'airstrike') {
      const radius = sp.effectType === 'airstrike' ? 6.5 : 4.5;
      const el: AmmoElement = sp.effectType === 'airstrike' ? 'blue' : this.player.ammoElement;
      const near = this.spatialHash.queryRadius(this.player.x, this.player.y, radius + 1.5, this.queryBuf);
      for (const e of near) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= radius + e.radius) {
          this.applyPlayerHitToEnemy(e, sp.power, el, this.player.x, this.player.y, e.x, e.y);
        }
      }
      for (const npc of this.npcs) {
        if (npc.alive === false) continue;
        if (Math.hypot(npc.x - this.player.x, npc.y - this.player.y) <= radius + 0.42) {
          this.killNpc(npc);
        }
      }
      this.slashes.push({ x: this.player.x, y: this.player.y, angle: 0, range: radius, element: el, layer: this.player.layer, life: 0.25, maxLife: 0.25 });
      this.spawnParticles(this.player.x, this.player.y, sp.effectType === 'airstrike' ? '#2563eb' : '#f59e0b', 22);
      this.setNote(`${sp.name} 発動！`);
    }
    this.emitHud();
  }

  public resolveAmmoPicker(slotIndex: number | null): void {
    const picker = this.ammoPicker;
    if (!picker) return;
    const dropIdx = this.drops.findIndex((d) => d.id === picker.dropId);
    if (slotIndex !== null) {
      const slot = this.weaponSlots[slotIndex];
      if (slot) {
        const def = getWeaponById(slot.weaponId);
        if (def.maxUses !== null) {
          slot.usesLeft = def.maxUses;
          slot.magLeft = def.magSize;
          slot.reloadLeft = 0;
          soundFX.pickup(true);
          this.setNote(`弾ドロップ: ${def.name} の使用回数を全回復！`);
        }
      }
      if (dropIdx >= 0) this.drops.splice(dropIdx, 1);
    } else {
      // Leave drop on map with a brief grace cooldown so it doesn't immediately re-prompt
      this.ammoPickerCooldown = 2.0;
      this.setNote('弾ドロップをマップに残しました');
    }
    this.ammoPicker = null;
    if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
    }
    this.emitHud();
  }

  public tryToggleLayer(): void {
    const px = Math.floor(this.player.x);
    const py = Math.floor(this.player.y);
    const hole = this.findNearestHole(px, py);

    if (this.player.layer === 'ground') {
      if (!hole) {
        this.setNote('地中への穴の上でのみ Fキー で潜入できます');
        this.emitHud();
        return;
      }
      this.player.x = hole.x;
      this.player.y = hole.y;
      this.player.layer = 'underground';
      this.verification.playerEnteredUndergroundCount++;
      soundFX.layerSwitch(true);
      bgmFX.setUnderground(true);
      this.setNote('地中へ潜入 — 掘削済み通路セルのみ移動可能');
      this.enqueueOperator('okinawa_ai', '地下層へ移行。音響減衰により索敵範囲と反響が変わります。', 'layer', 3.8);
      this.spawnParticles(this.player.x, this.player.y, '#78350f', 10);
    } else {
      if (!hole) {
        this.setNote('地上への出入口（穴）の上でのみ Fキー で脱出できます');
        this.emitHud();
        return;
      }
      this.player.x = hole.x;
      this.player.y = hole.y;
      this.player.layer = 'ground';
      soundFX.layerSwitch(false);
      bgmFX.setUnderground(false);
      this.setNote('地上へ帰還しました');
      this.enqueueOperator('human', '地上へ出ましたね。周囲の視線と空からの脅威に気を付けて！', 'layer', 3.6);
      this.spawnParticles(this.player.x, this.player.y, '#111827', 8);
    }
    this.emitHud();
  }

  private findNearestHole(gx: number, gy: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestDist = 1.25;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || ny < 0 || nx >= MAP_SIZE || ny >= MAP_SIZE) continue;
        if (this.holeCells.has(cellKey(nx, ny))) {
          const cx = nx + 0.5;
          const cy = ny + 0.5;
          const d = Math.hypot(this.player.x - cx, this.player.y - cy);
          if (d <= bestDist) {
            bestDist = d;
            best = { x: cx, y: cy };
          }
        }
      }
    }
    return best;
  }

  private isNearHole(gx: number, gy: number): boolean {
    return this.findNearestHole(gx, gy) !== null;
  }

  private setNote(msg: string): void {
    this.statusNote = msg;
    this.statusNoteTimer = 3.2;
  }

  private enqueueOperator(
    speaker: 'human' | 'okinawa_ai',
    text: string,
    tag: OperatorCallout['tag'] = 'nav',
    durationSec = 4.6
  ): void {
    if (!areOperatorsUnlocked(this.profile.clearedStageIds, this.config.previewOperators)) {
      return;
    }
    if (this.operatorQueue.length >= 4) return;
    this.operatorQueue.push(
      createOperatorCallout(this.nextCalloutId++, speaker, text, tag, durationSec)
    );
  }

  private updateOperatorCallouts(dt: number): void {
    if (this.activeCallout) {
      this.activeCallout.life -= dt;
      if (this.activeCallout.life <= 0) {
        this.activeCallout = null;
      }
    }
    if (!this.activeCallout && this.operatorQueue.length > 0) {
      this.activeCallout = this.operatorQueue.shift() || null;
    }
  }

  private recordAiLog(event: string, detail: string, biasDelta = 0): void {
    const logs = [...(this.profile.operatorLogs || []), createSecretAiLog(this.currentStageId, event, detail)];
    this.profile.operatorLogs = logs.slice(-80);
    if (biasDelta !== 0) {
      const next = (this.profile.hiddenBalanceBias || 0) + biasDelta;
      this.profile.hiddenBalanceBias = Math.max(-0.12, Math.min(0.12, Number(next.toFixed(4))));
    }
  }

  // Test helpers accessible from Verification Menu
  public spawnTestAmbushNearPlayer(): void {
    const mult = getEffectiveMultiplier(
      this.config.difficultyKey,
      this.config.shuraMultiplier
    );
    const tx = Math.min(MAP_SIZE - 3, Math.max(2, Math.floor(this.player.x + 2.5)));
    const ty = Math.min(MAP_SIZE - 3, Math.max(2, Math.floor(this.player.y)));
    const e: Enemy = {
      id: this.nextEntityId++,
      role: 'normal',
      tier: 'normal',
      homeLayer: 'underground',
      currentLayer: 'underground',
      x: tx + 0.5,
      y: ty + 0.5,
      spawnX: tx + 0.5,
      spawnY: ty + 0.5,
      angle: Math.atan2(this.player.y - (ty + 0.5), this.player.x - (tx + 0.5)),
      targetAngle: 0,
      turnTimer: 3.0,
      turnSpeed: (Math.PI / 2) / TURN_SMOOTH_DURATION,
      isTurning: false,
      hp: 50 * mult,
      maxHp: 50 * mult,
      baseHp: 50,
      baseDamage: 8,
      speed: SPEEDS.ENEMY_NORMAL,
      weight: 1.0,
      knockbackVx: 0,
      knockbackVy: 0,
      radius: 0.36,
      coneRange: 6.0,
      coneHalfAngle: Math.PI / 3,
      state: 'ambush_warning',
      attackCooldown: 0.5,
      attackInterval: 1.2,
      hitFlash: 0,
      discovered: true,
      ambushTimer: AMBUSH_WARNING_SECONDS,
      ambushCellX: tx,
      ambushCellY: ty,
      lastTunnelKey: -1,
      outOfSightTimer: 0,
      wallGridX: -1,
      wallGridY: -1,
      alive: true,
      variant: 0,
    };
    e.targetAngle = e.angle;
    this.enemies.push(e);
    this.verification.totalSpawnedEnemies++;
    this.verification.ambushWarningsTriggered++;
    this.holeCells.add(cellKey(tx, ty));
    this.tunnelCells.add(cellKey(tx, ty));
    soundFX.ambushWarning();
    this.setNote(`地中不意打ちテスト: ${formatCellCoord(tx, ty)} に2.2秒警告を点灯`);
    this.rebuildSpatialHash();
    this.emitHud();
  }

  public spawnTestDropsNearPlayer(): void {
    const base = [
      { type: 'max_hp' as const, dx: 1.4, dy: -0.8 },
      { type: 'heal' as const, healPercent: 2 as const, dx: 1.8, dy: 0.0 },
      { type: 'heal' as const, healPercent: 5 as const, dx: 1.4, dy: 0.8 },
      { type: 'heal' as const, healPercent: 10 as const, dx: 0.8, dy: 1.2 },
    ];
    for (const d of base) {
      this.drops.push({
        id: this.nextEntityId++,
        type: d.type,
        healPercent: d.healPercent,
        layer: this.player.layer,
        x: Math.min(MAP_SIZE - 2, Math.max(1.5, this.player.x + d.dx)),
        y: Math.min(MAP_SIZE - 2, Math.max(1.5, this.player.y + d.dy)),
        ttl: 45,
        collected: false,
      });
    }
    this.setNote('テストドロップ4種（最大HP+1 / 回復2%・5%・10%）を周囲に配置');
    this.emitHud();
  }

  public damagePlayerForTest(amount = 25): void {
    this.player.hp = Math.max(1, this.player.hp - amount);
    this.hitMarkers.push({
      x: this.player.x,
      y: this.player.y - 0.5,
      text: `-${amount}`,
      color: '#dc2626',
      life: 0.8,
      maxLife: 0.8,
    });
    soundFX.playerHurt();
    this.setNote(`回復テスト用ダメージ -${amount}`);
    this.emitHud();
  }

  public teleportNearBoss(): void {
    this.player.layer = 'ground';
    const bx = this.bossRef ? this.bossRef.spawnX : BOSS_CELL.x + 0.5;
    const by = this.bossRef ? this.bossRef.spawnY : BOSS_CELL.y + 0.5;
    this.player.x = bx - 6;
    this.player.y = by;
    this.camX = this.player.x + 2;
    this.camY = this.player.y;
    this.setNote('ボス室前へテスト移動しました');
    this.emitHud();
  }

  public teleportNearMidBoss(): void {
    this.player.layer = 'ground';
    const mx = this.midBossRef ? this.midBossRef.spawnX : MID_BOSS_CELL.x + 0.5;
    const my = this.midBossRef ? this.midBossRef.spawnY : MID_BOSS_CELL.y + 0.5;
    this.player.x = mx - 5;
    this.player.y = my;
    this.camX = this.player.x + 2;
    this.camY = this.player.y;
    this.setNote('中ボス前（弱点・部位破壊テスト）へ移動しました');
    this.emitHud();
  }

  public spawnTestEquipmentAndAmmoDrops(): void {
    const mult = getEffectiveMultiplier(this.config.difficultyKey, this.config.shuraMultiplier);
    const eq = rollEquipmentDrop('boss', mult, 0, false, this.currentStageId, this.profile.bodyClass);
    this.drops.push({
      id: this.nextEntityId++,
      type: 'equipment',
      equipment: eq,
      layer: this.player.layer,
      x: Math.min(MAP_SIZE - 2, this.player.x + 1.2),
      y: this.player.y - 0.6,
      ttl: 90,
      collected: false,
    });
    this.drops.push({
      id: this.nextEntityId++,
      type: 'ammo',
      layer: this.player.layer,
      x: Math.min(MAP_SIZE - 2, this.player.x + 1.5),
      y: this.player.y + 0.6,
      ttl: 90,
      collected: false,
    });
    this.setNote(`装備ドロップ(${eq.name})と弾ドロップを配置しました`);
    this.emitHud();
  }

  public spawnBurrowedTunnelDemo(): void {
    const mult = getEffectiveMultiplier(
      this.config.difficultyKey,
      this.config.shuraMultiplier
    );
    const sx = Math.floor(this.player.x) + 1;
    const sy = Math.floor(this.player.y);
    for (let i = 0; i < 6; i++) {
      const cx = Math.min(MAP_SIZE - 2, sx + i);
      this.tunnelCells.add(cellKey(cx, sy));
    }
    this.holeCells.add(cellKey(sx, sy));
    const tx = Math.min(MAP_SIZE - 2, sx + 4);
    const e: Enemy = {
      id: this.nextEntityId++,
      role: 'normal',
      tier: 'normal',
      homeLayer: 'underground',
      currentLayer: 'underground',
      x: tx + 0.5,
      y: sy + 0.5,
      spawnX: tx + 0.5,
      spawnY: sy + 0.5,
      angle: Math.PI,
      targetAngle: Math.PI,
      turnTimer: 3.2,
      turnSpeed: (Math.PI / 2) / TURN_SMOOTH_DURATION,
      isTurning: false,
      hp: 60 * mult,
      maxHp: 60 * mult,
      baseHp: 60,
      baseDamage: 8,
      speed: SPEEDS.ENEMY_NORMAL,
      weight: 1.0,
      knockbackVx: 0,
      knockbackVy: 0,
      radius: 0.36,
      coneRange: 5.5,
      coneHalfAngle: Math.PI / 5,
      state: 'return',
      attackCooldown: 1.0,
      attackInterval: 1.25,
      hitFlash: 0,
      discovered: true,
      ambushTimer: 0,
      ambushCellX: tx,
      ambushCellY: sy,
      lastTunnelKey: cellKey(tx, sy),
      outOfSightTimer: 0,
      wallGridX: -1,
      wallGridY: -1,
      alive: true,
      variant: 1,
    };
    this.enemies.push(e);
    this.verification.totalSpawnedEnemies++;
    this.rebuildSpatialHash();
    this.setNote('出入口の穴と地中通路をテスト生成 — 穴の上で Fキー を押して地下へ');
    this.emitHud();
  }

  public getSavePayload(): SavePayload {
    return {
      version: 2,
      savedAt: new Date().toISOString(),
      seed: this.seed,
      difficultyKey: this.config.difficultyKey,
      shuraMultiplier: this.config.shuraMultiplier,
      hp: Math.round(this.player.hp),
      maxHp: Math.round(this.player.maxHp),
      playerX: Number(this.player.x.toFixed(2)),
      playerY: Number(this.player.y.toFixed(2)),
      playerLayer: this.player.layer,
      ammoElement: this.player.ammoElement,
      activeWeaponId: this.player.activeWeaponId,
      allWeaponsUnlocked: this.config.allWeaponsUnlocked,
      kills: this.player.kills,
      tunnelCount: this.tunnelCells.size,
      maxHpPickups: this.verification.maxHpPickups,
      healPickups: this.verification.healPickups,
      defeatedWallCount: this.player.defeatedWallCount,
      tunnelCells: Array.from(this.tunnelCells).slice(0, 600),
      holeCells: Array.from(this.holeCells).slice(0, 200),
      deadWallKeys: Array.from(this.deadWallKeys).slice(0, 600),
      profile: this.profile,
    };
  }

  public applySavePayload(payload: SavePayload): void {
    this.config.difficultyKey = payload.difficultyKey;
    this.config.shuraMultiplier = Math.max(32, payload.shuraMultiplier || 64);
    this.config.allWeaponsUnlocked = Boolean(payload.allWeaponsUnlocked);

    if (payload.profile) {
      this.profile = normalizeProfile(payload.profile);
    }
    this.initLoadoutRuntime();
    this.resetWorld(typeof payload.seed === 'number' ? payload.seed : this.seed);

    // Restore broken wall units
    this.deadWallKeys.clear();
    if (Array.isArray(payload.deadWallKeys)) {
      for (const k of payload.deadWallKeys) {
        if (k < 0 || k >= MAP_SIZE * MAP_SIZE) continue;
        const idx = this.wallLookup[k];
        if (idx !== -1 && this.enemies[idx]) {
          this.enemies[idx].alive = false;
          this.wallLookup[k] = -1;
          this.deadWallKeys.add(k);
        }
      }
    }

    // Restore carved tunnels & holes
    this.tunnelCells.clear();
    if (Array.isArray(payload.tunnelCells)) {
      for (const k of payload.tunnelCells) {
        if (k >= 0 && k < MAP_SIZE * MAP_SIZE) this.tunnelCells.add(k);
      }
    }
    this.holeCells.clear();
    if (Array.isArray(payload.holeCells)) {
      for (const k of payload.holeCells) {
        if (k >= 0 && k < MAP_SIZE * MAP_SIZE) this.holeCells.add(k);
      }
    }

    // Restore player state
    this.player.maxHp = Math.max(1, Math.round(payload.maxHp || 100));
    this.player.hp = Math.max(1, Math.min(this.player.maxHp, Math.round(payload.hp || this.player.maxHp)));
    this.player.x = Math.max(1.2, Math.min(MAP_SIZE - 1.2, Number(payload.playerX) || START_CELL.x + 0.5));
    this.player.y = Math.max(1.2, Math.min(MAP_SIZE - 1.2, Number(payload.playerY) || START_CELL.y + 0.5));
    this.player.layer = payload.playerLayer === 'underground' && this.isWalkableUnderground(this.player.x, this.player.y)
      ? 'underground'
      : 'ground';
    this.player.ammoElement =
      payload.ammoElement === 'black' || payload.ammoElement === 'yellow' ? payload.ammoElement : 'blue';
    const validWeapon = WEAPON_CATALOG.some(
      (w) =>
        w.id === payload.activeWeaponId &&
        canClassEquipWeapon(getWeaponById(w.id), this.profile.bodyClass) &&
        (w.unlockedByDefault || this.config.allWeaponsUnlocked)
    );
    this.player.activeWeaponId = validWeapon ? payload.activeWeaponId : 'handgun';
    this.player.kills = payload.kills || 0;
    this.player.defeatedWallCount = payload.defeatedWallCount || 0;
    this.verification.maxHpPickups = payload.maxHpPickups || 0;
    this.verification.healPickups = payload.healPickups || 0;
    this.verification.tunnelCellCount = this.tunnelCells.size;
    this.verification.holeCount = this.holeCells.size;

    this.camX = this.player.x;
    this.camY = this.player.y;
    this.rebuildSpatialHash();
    this.phase = 'HUB';
    this.setNote('セーブデータを復元しました（拠点画面）');
    this.emitHud();
  }

  public triggerAutoSave(reason: string): void {
    this.onAutoSave(this.getSavePayload(), reason);
  }

  // Input handlers (respecting customizable KeyBindings!)
  public handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    const kb = this.profile.keyBindings;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === kb.attack
    ) {
      e.preventDefault();
    }

    if (code === kb.menu || code === 'Escape') {
      return; // handled by React shell for menu toggle
    }

    if (this.phase !== 'PLAYING') return;

    soundFX.unlock();
    bgmFX.unlock();
    this.keys.add(code);

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      this.lastAimInput = 'keyboard';
    }
    if (code === kb.ammoBlue) this.setAmmoElement('blue');
    else if (code === kb.ammoBlack) this.setAmmoElement('black');
    else if (code === kb.ammoYellow) this.setAmmoElement('yellow');
    else if (code === kb.toggleLayer) this.tryToggleLayer();
    else if (code === kb.switchWeapon) this.cycleWeapon();
    else if (code === kb.special) this.activateSpecialGear();
    else if (code === kb.reload) this.triggerManualReload();
  };

  public handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public handleMouseMove = (e: MouseEvent): void => {
    const rect = this.mainCanvas.getBoundingClientRect();
    if (
      this.lastMouseClientX >= 0 &&
      Math.hypot(e.clientX - this.lastMouseClientX, e.clientY - this.lastMouseClientY) >= 3
    ) {
      this.lastAimInput = 'mouse';
      this.hasMouseMoved = true;
    }
    this.lastMouseClientX = e.clientX;
    this.lastMouseClientY = e.clientY;
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
  };

  private resetRightMouse(): void {
    this.rightMouseDown = false;
    this.rightMouseHoldElapsed = 0;
    this.rightMouseReloadTriggered = false;
  }

  public clearPointerState(): void {
    this.mouseDownLeft = false;
    this.resetRightMouse();
  }

  public handleMouseDown = (e: MouseEvent): void => {
    soundFX.unlock();
    bgmFX.unlock();
    if (this.phase !== 'PLAYING') return;
    if (e.button === 0) {
      this.mouseDownLeft = true;
    } else if (e.button === 2) {
      this.rightMouseDown = true;
      this.rightMouseHoldElapsed = 0;
      this.rightMouseReloadTriggered = false;
    }
  };

  public handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
    } else if (e.button === 2) {
      const shouldSwitch =
        this.rightMouseDown && !this.rightMouseReloadTriggered && this.phase === 'PLAYING';
      this.resetRightMouse();
      if (shouldSwitch) {
        this.cycleWeapon();
      }
    }
  };

  public handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.fpsAccum += rawDt;
      this.fpsFrames++;
      if (this.fpsAccum >= 0.4) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.verification.fps = this.currentFps;
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }

      if (this.phase === 'PLAYING') {
        this.update(dt);
      }
      if (this.phase !== 'HUB') {
        this.render();
        this.renderMinimap();
        this.hudTimer += dt;
        if (this.hudTimer >= 0.12) {
          this.hudTimer = 0;
          this.emitHud();
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    bgmFX.stop();
  }

  private rebuildSpatialHash(): void {
    this.spatialHash.clear();
    let alive = 0;
    let walls = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      alive++;
      if (e.role === 'wall') walls++;
      this.spatialHash.insert(e);
    }
    this.verification.aliveEnemies = alive;
    this.verification.wallCount = walls;
  }

  private update(dt: number): void {
    if (this.rightMouseDown && !this.rightMouseReloadTriggered) {
      this.rightMouseHoldElapsed += dt;
      if (this.rightMouseHoldElapsed >= 0.30) {
        this.rightMouseReloadTriggered = true;
        this.isCharging = false;
        this.chargeElapsed = 0;
        this.shieldChargeHoldSec = 0;
        this.snipeMode = false;
        this.triggerManualReload();
      }
    }
    if (this.statusNoteTimer > 0) {
      this.statusNoteTimer -= dt;
    }
    this.updateOperatorCallouts(dt);

    this.missionElapsedSec += dt;
    if (this.testRangeConfig) {
      this.testRangeElapsed += dt;
      if (this.testRangeRespawnTimer > 0) {
        this.testRangeRespawnTimer -= dt;
        if (this.testRangeRespawnTimer <= 0) {
          this.spawnTestRangeTarget();
          this.setNote('テスト対象が再出現しました');
        }
      }
    }
    this.rebuildSpatialHash();
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateWireTraps(dt);
    this.updateDrops(dt);
    this.updateEffects(dt);
    if (!this.testRangeConfig) {
      this.updateMissionObjectives(dt);
    }

    // Boss & Mid-Boss encounter operator callouts
    if (
      !this.testRangeConfig &&
      !this.seenMidBossCallout &&
      this.midBossRef &&
      this.midBossRef.alive &&
      Math.hypot(this.midBossRef.x - this.player.x, this.midBossRef.y - this.player.y) <= 13
    ) {
      this.seenMidBossCallout = true;
      this.enqueueOperator('okinawa_ai', '高出力個体（中ボス）を捕捉。副砲破壊で弾幕を減衰可能。', 'boss_taunt', 4.6);
    }
    if (
      !this.testRangeConfig &&
      !this.seenBossCallout &&
      this.bossRef &&
      this.bossRef.alive &&
      Math.hypot(this.bossRef.x - this.player.x, this.bossRef.y - this.player.y) <= 15
    ) {
      this.seenBossCallout = true;
      const eq = getWeaponById(this.player.activeWeaponId);
      this.enqueueOperator(
        'okinawa_ai',
        `エリアボス交戦開始。現在装備「${eq.name}」の射程(${eq.range.toFixed(1)}m)に合わせ間合いを調整。`,
        'boss_equip_react',
        5.0
      );
      this.enqueueOperator('human', 'いよいよボスです……！焦らず、背後の弱点コアを狙いましょう！', 'boss_taunt', 4.6);
    }

    // Smooth camera follow (with aim look-ahead when in Sniper Snipe Mode!)
    const lookAhead = this.snipeMode ? 6.2 : 0;
    const targetCamX = this.player.x + Math.cos(this.player.angle) * lookAhead;
    const targetCamY = this.player.y + Math.sin(this.player.angle) * lookAhead;
    const lerp = 1 - Math.exp(-8.5 * dt);
    this.camX += (targetCamX - this.camX) * lerp;
    this.camY += (targetCamY - this.camY) * lerp;

    this.verification.tunnelCellCount = this.tunnelCells.size;
    this.verification.holeCount = this.holeCells.size;
  }

  private getWallHeightAt(gx: number, gy: number): 'low' | 'high' | null {
    if (gx < 0 || gy < 0 || gx >= MAP_SIZE || gy >= MAP_SIZE) return 'high';
    const idx = this.wallLookup[gy * MAP_SIZE + gx];
    if (idx === -1) return null;
    const e = this.enemies[idx];
    if (!e || !e.alive) return null;
    return e.wallHeight === 'high' ? 'high' : 'low';
  }

  private isWallAt(gx: number, gy: number): boolean {
    return this.getWallHeightAt(gx, gy) !== null;
  }

  private isWalkableUnderground(x: number, y: number): boolean {
    const gx = Math.floor(x);
    const gy = Math.floor(y);
    if (gx < 0 || gy < 0 || gx >= MAP_SIZE || gy >= MAP_SIZE) return false;
    const k = cellKey(gx, gy);
    return this.tunnelCells.has(k) || this.holeCells.has(k);
  }

  private updatePlayer(dt: number): void {
    const kb = this.profile.keyBindings;
    const armor = getArmorById(this.profile.equippedArmorId);
    const weightStats = computeWeightStats(this.profile);

    // Background cooldown/reload ticks on ALL equipped weapon slots!
    for (const slot of this.weaponSlots) {
      if (slot.fireCooldown > 0) slot.fireCooldown = Math.max(0, slot.fireCooldown - dt);
      if (slot.reloadLeft > 0) {
        slot.reloadLeft = Math.max(0, slot.reloadLeft - dt);
        if (slot.reloadLeft === 0) {
          const w = getWeaponById(slot.weaponId);
          slot.magLeft = w.magSize;
        }
      }
    }
    if (this.specialCooldownLeft > 0) this.specialCooldownLeft = Math.max(0, this.specialCooldownLeft - dt);
    if (this.overchargeTimer > 0) this.overchargeTimer = Math.max(0, this.overchargeTimer - dt);
    if (this.ammoPickerCooldown > 0) this.ammoPickerCooldown = Math.max(0, this.ammoPickerCooldown - dt);

    // Charge-driven class movement resources (Shift activation removed!)
    const preSlot = this.weaponSlots[this.activeSlotIndex];
    const preWeapon = preSlot ? getWeaponById(preSlot.weaponId) : null;
    const preAttackHeld =
      this.mouseDownLeft || this.keys.has(kb.attack) || this.virtualInput.attackHeld;
    const preIsMagic = Boolean(preWeapon && isMagicArchetype(preWeapon.archetype));
    const preIsWire = Boolean(preWeapon && isWireArchetype(preWeapon.archetype));
    const preSlotReady = Boolean(
      preSlot &&
        preWeapon &&
        preSlot.fireCooldown <= 0 &&
        preSlot.reloadLeft <= 0 &&
        (preSlot.usesLeft === null || preSlot.usesLeft > 0)
    );

    let actionSpeedMult = 1.0;
    this.player.isDashing = false;

    if (this.profile.bodyClass === 'witch') {
      const flightEfficiency = 1 + armor.flightDurationPct / 100;
      const drainPerSec = WITCH_FLIGHT_CONFIG.drainPerSec / flightEfficiency;
      const canFlyNow =
        preIsMagic &&
        preSlotReady &&
        preAttackHeld &&
        !this.mpExhausted &&
        this.player.mp > 0 &&
        this.player.layer === 'ground';

      if (canFlyNow) {
        if (this.witchFlightPhase === 'ground' || this.witchFlightPhase === 'landing') {
          // Stepping off a black/low wall bypasses the initial 0.5s wait immediately
          this.witchFlightPhase = this.onLowWallPerch ? 'airborne' : 'takeoff';
          this.witchFlightElapsed = this.onLowWallPerch ? WITCH_FLIGHT_CONFIG.takeoffSec : 0;
          this.witchLandingTimer = 0;
        }
        this.witchFlightElapsed += dt;
        this.player.mp = Math.max(0, this.player.mp - drainPerSec * dt);
        this.mpUsed += drainPerSec * dt;

        if (this.witchFlightElapsed >= WITCH_FLIGHT_CONFIG.takeoffSec) {
          this.witchFlightPhase = 'airborne';
          actionSpeedMult = WITCH_FLIGHT_CONFIG.maxSpeedMult;
        } else {
          this.witchFlightPhase = 'takeoff';
          const ramp = this.witchFlightElapsed / WITCH_FLIGHT_CONFIG.takeoffSec;
          actionSpeedMult = 1.0 + (WITCH_FLIGHT_CONFIG.maxSpeedMult - 1.0) * ramp;
        }

        if (this.player.mp <= 0) {
          this.player.mp = 0;
          this.mpExhausted = true;
          this.witchFlightPhase = 'landing';
          this.witchLandingTimer = WITCH_FLIGHT_CONFIG.landingSec;
          this.setNote('MP使い切り — 全快するまで魔法・飛翔不可');
        }
      } else {
        if (this.witchFlightPhase === 'airborne' || this.witchFlightPhase === 'takeoff') {
          this.witchFlightPhase = 'landing';
          this.witchLandingTimer = WITCH_FLIGHT_CONFIG.landingSec;
        }
        if (this.witchFlightPhase === 'landing') {
          this.witchLandingTimer = Math.max(0, this.witchLandingTimer - dt);
          const ramp = this.witchLandingTimer / WITCH_FLIGHT_CONFIG.landingSec;
          actionSpeedMult = 1.0 + (WITCH_FLIGHT_CONFIG.maxSpeedMult - 1.0) * ramp;
          if (this.witchLandingTimer <= 0) {
            this.witchFlightPhase = 'ground';
          }
        }
        if (this.player.mp < this.player.maxMp) {
          this.player.mp = Math.min(
            this.player.maxMp,
            this.player.mp + WITCH_FLIGHT_CONFIG.regenPerSec * dt
          );
          if (this.player.mp >= this.player.maxMp && this.mpExhausted) {
            this.mpExhausted = false;
            this.setNote('MP全快 — 魔法・飛翔が再使用可能');
          }
        }
      }

      this.onLowWallPerch = this.isFootprintOnLowWall(this.player.x, this.player.y);
      this.player.isFlying = this.witchFlightPhase === 'airborne' || this.onLowWallPerch;
    } else if (this.profile.bodyClass === 'thief') {
      this.witchFlightPhase = 'ground';
      this.onLowWallPerch = false;
      this.player.isFlying = false;

      const dashBonus = 1 + armor.dashBonusPct / 100;
      const profile = preWeapon ? getThiefDashProfile(preWeapon) : null;
      this.thiefDashMaxSec = profile ? profile.maxDurationSec : THIEF_DASH_CONFIG.defaultNonExclusiveDashSec;
      const canDashCharge =
        preSlotReady &&
        preAttackHeld &&
        !preIsWire &&
        !this.staminaExhausted &&
        this.player.stamina > 0 &&
        !this.activeWireTrap &&
        Boolean(profile);

      if (canDashCharge && profile) {
        this.player.isDashing = true;
        actionSpeedMult = THIEF_DASH_CONFIG.dashSpeedMult * dashBonus;
        this.thiefDashHoldSec += dt;
        this.player.stamina = Math.max(0, this.player.stamina - profile.staminaPerSec * dt);
        if (this.player.stamina <= 0) {
          this.player.stamina = 0;
          this.staminaExhausted = true;
          this.setNote(`スタミナ切れ — ${profile.exhaustLabel}`);
        }
      } else if (!this.wireLastStaminaDrained && !this.activeWireTrap) {
        this.thiefDashHoldSec = 0;
        if (this.player.stamina < this.player.maxStamina) {
          this.player.stamina = Math.min(
            this.player.maxStamina,
            this.player.stamina + THIEF_DASH_CONFIG.regenPerSec * dt
          );
          if (this.player.stamina >= this.player.maxStamina && this.staminaExhausted) {
            this.staminaExhausted = false;
            this.setNote('スタミナ全快 — 溜めダッシュ再使用可能');
          }
        }
      }
    } else {
      this.witchFlightPhase = 'ground';
      this.onLowWallPerch = false;
      this.player.isFlying = false;
    }
    this.wireLastStaminaDrained = false;

    const baseClassSpeed = this.profile.bodyClass === 'tank' ? 0.78 : this.profile.bodyClass === 'thief' ? 1.08 : 1.0;
    const snipeMoveMult = this.snipeMode ? 0.4 : 1.0;
    const finalSpeed =
      SPEEDS.PLAYER *
      baseClassSpeed *
      armor.speedMult *
      weightStats.speedMultiplierFromWeight *
      actionSpeedMult *
      snipeMoveMult;

    let dx = this.virtualInput.moveX;
    let dy = this.virtualInput.moveY;
    if (this.keys.has(kb.moveUp) || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has(kb.moveDown) || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has(kb.moveLeft) || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has(kb.moveRight) || this.keys.has('ArrowRight')) dx += 1;

    if (this.knifeDashTimer > 0) {
      const dashStepDt = Math.min(dt, this.knifeDashTimer);
      const totalStep = this.knifeDashSpeed * dashStepDt;
      const subSteps = Math.max(1, Math.ceil(totalStep / 0.18));
      const subDist = totalStep / subSteps;
      for (let s = 0; s < subSteps; s++) {
        const nx = this.player.x + this.knifeDashDirX * subDist;
        const ny = this.player.y + this.knifeDashDirY * subDist;
        let moved = false;
        if (this.canPlayerStand(nx, this.player.y)) {
          this.player.x = nx;
          moved = true;
        }
        if (this.canPlayerStand(this.player.x, ny)) {
          this.player.y = ny;
          moved = true;
        }
        // Hit enemies crossed during the dash (NO knockback, once per enemy per dash)
        const near = this.spatialHash.queryRadius(
          this.player.x,
          this.player.y,
          Math.max(1.2, this.knifeDashRange * 0.75) + 0.8,
          this.queryBuf
        );
        for (let i = 0; i < near.length; i++) {
          const e = near[i];
          if (!e.alive || this.knifeDashHitIds.has(e.id)) continue;
          const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          if (dist <= e.radius + this.player.radius + 0.55) {
            this.knifeDashHitIds.add(e.id);
            this.applyPlayerHitToEnemy(
              e,
              this.knifeDashDamage,
              this.knifeDashElement,
              this.player.x,
              this.player.y,
              e.x,
              e.y,
              0
            );
          }
        }
        // Knife dash kills crossed NPCs in 1 hit
        for (let ni = 0; ni < this.npcs.length; ni++) {
          const npc = this.npcs[ni];
          if (npc.alive === false) continue;
          if (Math.hypot(npc.x - this.player.x, npc.y - this.player.y) <= this.player.radius + 0.48) {
            this.killNpc(npc);
          }
        }
        if (!moved) break;
      }
      this.spawnParticles(this.player.x, this.player.y, '#e2e8f0', 2);
      this.knifeDashTimer = Math.max(0, this.knifeDashTimer - dt);
    } else if (this.shieldBashTimer > 0) {
      const bashStepDt = Math.min(dt, this.shieldBashTimer);
      const totalStep = this.shieldBashSpeed * bashStepDt;
      const subSteps = Math.max(1, Math.ceil(totalStep / 0.14));
      const subDist = totalStep / subSteps;
      for (let s = 0; s < subSteps; s++) {
        const nx = this.player.x + this.shieldBashDirX * subDist;
        const ny = this.player.y + this.shieldBashDirY * subDist;
        let moved = false;
        if (this.canPlayerStand(nx, this.player.y)) {
          this.player.x = nx;
          moved = true;
        }
        if (this.canPlayerStand(this.player.x, ny)) {
          this.player.y = ny;
          moved = true;
        }
        this.applyShieldRectHit(
          this.shieldBashWidth,
          this.shieldBashDepth,
          this.shieldBashAngle,
          this.shieldBashDamage,
          this.shieldBashElement,
          this.shieldBashKnockback,
          this.shieldBashHitIds
        );
        if (!moved) break;
      }
      this.spawnParticles(
        this.player.x + this.shieldBashDirX * 0.45,
        this.player.y + this.shieldBashDirY * 0.45,
        '#38bdf8',
        2
      );
      this.shieldBashTimer = Math.max(0, this.shieldBashTimer - dt);
    } else if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      const moveX = dx * finalSpeed * dt;
      const moveY = dy * finalSpeed * dt;

      const tryX = this.player.x + moveX;
      if (this.canPlayerStand(tryX, this.player.y)) {
        this.player.x = tryX;
      }
      const tryY = this.player.y + moveY;
      if (this.canPlayerStand(this.player.x, tryY)) {
        this.player.y = tryY;
      }

      if (
        !this.lockFacingFromMove &&
        this.lastAimInput === 'keyboard' &&
        !this.hasMouseMoved &&
        !this.virtualInput.aimActive
      ) {
        this.player.angle = Math.atan2(dy, dx);
      }
    }

    // Virtual analog attack stick / Arrow key (non-touch only) / Mouse aiming
    let aimX = 0;
    let aimY = 0;
    if (!this.lockFacingFromMove) {
      if (this.keys.has('ArrowLeft')) aimX -= 1;
      if (this.keys.has('ArrowRight')) aimX += 1;
      if (this.keys.has('ArrowUp')) aimY -= 1;
      if (this.keys.has('ArrowDown')) aimY += 1;
    }
    if (this.virtualInput.aimActive && Math.hypot(this.virtualInput.aimX, this.virtualInput.aimY) > 0.08) {
      this.player.angle = Math.atan2(this.virtualInput.aimY, this.virtualInput.aimX);
    } else if (aimX !== 0 || aimY !== 0) {
      this.lastAimInput = 'keyboard';
      this.player.angle = Math.atan2(aimY, aimX);
    } else if (this.hasMouseMoved && this.lastAimInput === 'mouse') {
      const w = this.mainCanvas.clientWidth;
      const h = this.mainCanvas.clientHeight;
      const cellPx = this.getCellPx();
      const hr = this.config.showGridHeaders ? this.HEADER_ROW_WIDTH : 0;
      const hc = this.config.showGridHeaders ? this.HEADER_COL_HEIGHT : 0;
      const viewX = w - hr;
      const viewY = h - hc;
      const worldMouseX = this.camX + (this.mouseScreenX - hr - viewX / 2) / cellPx;
      const worldMouseY = this.camY + (this.mouseScreenY - hc - viewY / 2) / cellPx;
      this.player.angle = Math.atan2(worldMouseY - this.player.y, worldMouseX - this.player.x);
    }

    if (this.player.fireCooldown > 0) this.player.fireCooldown -= dt;
    if (this.player.invulnTimer > 0) this.player.invulnTimer -= dt;

    const attackHeld = this.mouseDownLeft || this.keys.has(kb.attack) || this.virtualInput.attackHeld;
    const activeSlot = this.weaponSlots[this.activeSlotIndex];
    const activeWeapon = activeSlot ? getWeaponById(activeSlot.weaponId) : null;
    const isWireEquipped = Boolean(activeWeapon && isWireArchetype(activeWeapon.archetype));

    if (isWireEquipped && activeWeapon && activeSlot) {
      this.isCharging = false;
      this.chargeElapsed = 0;
      this.shieldChargeHoldSec = 0;
      this.snipeMode = false;
      this.chargeWeaponId = activeWeapon.id;
      this.updateWireDeployment(dt, activeWeapon, activeSlot, attackHeld);
      this.attackWasHeld = attackHeld;
      return;
    } else if (this.activeWireTrap) {
      this.finalizeActiveWireTrap();
    }

    const isThief = this.profile.bodyClass === 'thief';
    const isWitchMagic = Boolean(activeWeapon && this.profile.bodyClass === 'witch' && isMagicArchetype(activeWeapon.archetype));
    const effectiveChargeTime = activeWeapon
      ? isThief
        ? this.thiefDashMaxSec
        : isWitchMagic
        ? WITCH_FLIGHT_CONFIG.maxFlightSec
        : activeWeapon.chargeTime
      : 0;

    const blockedByExhaustion =
      (isWitchMagic && this.mpExhausted) ||
      (isThief && this.staminaExhausted);

    const canCharge = Boolean(
      activeSlot &&
        activeWeapon &&
        effectiveChargeTime > 0 &&
        !blockedByExhaustion &&
        activeSlot.fireCooldown <= 0 &&
        activeSlot.reloadLeft <= 0 &&
        (activeSlot.usesLeft === null || activeSlot.usesLeft > 0)
    );

    if (activeWeapon && this.chargeWeaponId !== activeWeapon.id) {
      this.isCharging = false;
      this.chargeElapsed = 0;
      this.shieldChargeHoldSec = 0;
      this.snipeMode = false;
      this.thiefDashHoldSec = 0;
      this.chargeWeaponId = activeWeapon.id;
    }

    if (isWitchMagic && this.mpExhausted && this.isCharging && activeWeapon) {
      // Auto-release magic attack when MP exhausts mid-flight
      const ratio = Math.min(1, this.chargeElapsed / Math.max(0.05, effectiveChargeTime));
      this.isCharging = false;
      this.chargeElapsed = 0;
      this.snipeMode = false;
      this.tryPlayerAttack(ratio, false);
    } else if (isThief && this.staminaExhausted && this.isCharging && activeWeapon) {
      // Auto-release attack when Thief stamina exhausts mid-charge-dash
      const ratio = Math.min(1, this.chargeElapsed / Math.max(0.05, effectiveChargeTime));
      const wasSniping = this.snipeMode && activeWeapon.archetype === 'sniper';
      this.isCharging = false;
      this.chargeElapsed = 0;
      this.thiefDashHoldSec = 0;
      this.snipeMode = false;
      this.tryPlayerAttack(ratio, wasSniping);
    } else if (canCharge && activeWeapon && activeSlot) {
      if (attackHeld) {
        this.isCharging = true;
        this.chargeElapsed = Math.min(effectiveChargeTime, this.chargeElapsed + dt);
        this.snipeMode = activeWeapon.archetype === 'sniper';
        if (activeWeapon.archetype === 'shield') {
          this.shieldChargeHoldSec += dt;
          if (this.shieldChargeHoldSec >= SHIELD_MAX_CHARGE_HOLD_SEC) {
            const ratio = Math.min(1, this.chargeElapsed / Math.max(0.05, effectiveChargeTime));
            this.isCharging = false;
            this.chargeElapsed = 0;
            this.shieldChargeHoldSec = 0;
            this.snipeMode = false;
            this.tryPlayerAttack(ratio, false);
            activeSlot.fireCooldown = Math.max(activeSlot.fireCooldown, SHIELD_LONG_CHARGE_COOLDOWN_SEC);
            this.player.fireCooldown = activeSlot.fireCooldown;
            this.hitMarkers.push({
              x: this.player.x,
              y: this.player.y - 0.72,
              text: '限界! 1.0s',
              color: '#dc2626',
              life: 0.85,
              maxLife: 0.85,
            });
          }
        } else {
          this.shieldChargeHoldSec = 0;
        }
      } else if (this.isCharging && this.attackWasHeld) {
        const ratio = Math.min(1, this.chargeElapsed / Math.max(0.05, effectiveChargeTime));
        const wasSniping = this.snipeMode && activeWeapon.archetype === 'sniper';
        const shieldHeldSec = activeWeapon.archetype === 'shield' ? this.shieldChargeHoldSec : 0;
        this.isCharging = false;
        this.chargeElapsed = 0;
        this.shieldChargeHoldSec = 0;
        this.thiefDashHoldSec = 0;
        this.snipeMode = false;
        this.tryPlayerAttack(ratio, wasSniping);
        if (activeWeapon.archetype === 'shield' && shieldHeldSec >= SHIELD_LONG_CHARGE_THRESHOLD_SEC) {
          activeSlot.fireCooldown = Math.max(activeSlot.fireCooldown, SHIELD_LONG_CHARGE_COOLDOWN_SEC);
          this.player.fireCooldown = activeSlot.fireCooldown;
          this.hitMarkers.push({
            x: this.player.x,
            y: this.player.y - 0.72,
            text: '再発動 1.0s',
            color: '#f59e0b',
            life: 0.75,
            maxLife: 0.75,
          });
        }
      } else {
        this.shieldChargeHoldSec = 0;
        this.snipeMode = false;
      }
    } else {
      this.isCharging = false;
      this.chargeElapsed = 0;
      this.shieldChargeHoldSec = 0;
      this.snipeMode = false;
      if (attackHeld) {
        // When Thief is exhausted, uncharged tap attacks still work (except MP magic when Witch is exhausted)
        if (isWitchMagic && this.mpExhausted) {
          if (!this.attackWasHeld) {
            this.setNote('MP全快待ち — 回復するまで魔法は発動不可');
          }
        } else {
          this.tryPlayerAttack(0, false);
        }
      }
    }
    this.attackWasHeld = attackHeld;
  }

  private getWireStaminaPerSec(weapon: WeaponDef): number {
    const wireWeapons = getAllEffectiveWeapons().filter((w) => w.archetype === weapon.archetype);
    let avgNormDmg = weapon.archetype === 'wire' ? 92 : 46;
    if (wireWeapons.length > 0) {
      let sum = 0;
      for (const w of wireWeapons) {
        const tMult = TIER_DEFS[w.tierIndex]?.dmgMult || 1;
        sum += w.damage / Math.max(0.01, tMult);
      }
      avgNormDmg = sum / wireWeapons.length;
    }
    const thisTMult = TIER_DEFS[weapon.tierIndex]?.dmgMult || 1;
    const thisNormDmg = weapon.damage / Math.max(0.01, thisTMult);
    const ratio = thisNormDmg / Math.max(1, avgNormDmg);
    // Average wire drains ~50 stamina/s (~2.0s on 100 stamina); stronger drains more, weaker less
    return Math.max(25, Math.min(85, 50 * ratio));
  }

  private updateWireDeployment(
    dt: number,
    weapon: WeaponDef,
    slot: {
      weaponId: string;
      magLeft: number;
      reloadLeft: number;
      usesLeft: number | null;
      fireCooldown: number;
    },
    attackHeld: boolean
  ): void {
    const canDeployHere = this.player.layer === 'ground' && !this.player.isFlying;
    const drainPerSec = this.getWireStaminaPerSec(weapon);

    if (!attackHeld || !canDeployHere || this.player.stamina <= 0.5 || this.staminaExhausted) {
      if (this.activeWireTrap) {
        this.finalizeActiveWireTrap();
        if (attackHeld && this.player.stamina <= 0.5) {
          this.staminaExhausted = true;
          this.setNote('スタミナ切れ — ST全快まで鋼線設置不可');
        }
      }
      return;
    }

    // Start a fresh wire stroke when holding attack (only if NOT reloading / on cooldown / empty)
    if (!this.activeWireTrap) {
      if (slot.reloadLeft > 0 || slot.fireCooldown > 0) return;
      if (weapon.magSize > 0 && slot.magLeft <= 0) return;
      if (slot.usesLeft !== null && slot.usesLeft <= 0) return;

      const armor = getArmorById(this.profile.equippedArmorId);
      const researchPct = getResearchBonusPct(this.profile.ownedWeapons[weapon.id] || 0);
      const finalDamage = Math.max(
        1,
        Math.round(
          weapon.damage *
            (1 + armor.damageBonusPct / 100) *
            (1 + researchPct / 100)
        )
      );
      const isSafeOrange = weapon.archetype === 'wire_orange';
      const trap: WireTrap = {
        id: this.nextWireTrapId++,
        damage: finalDamage,
        element: weapon.elementless ? 'none' : weapon.defaultElement,
        points: [{ x: this.player.x, y: this.player.y }],
        life: WIRE_TRAP_DURATION_SEC,
        maxLife: WIRE_TRAP_DURATION_SEC,
        hitEnemyIds: new Set(),
        playerInside: true, // Never self-hits while laying!
        knockback: weapon.knockback,
        selfDamage: !isSafeOrange,
        colorScheme: isSafeOrange ? 'orange' : 'gray',
      };
      this.activeWireTrap = trap;
      this.activeWireSlotIndex = this.activeSlotIndex;
      this.wireTraps.push(trap);
      this.wireLastStaminaDrained = true;
      this.setNote(
        isSafeOrange
          ? `オレンジ鋼線を設置中（敵専用・自傷なし / 威力${finalDamage} / 離すかスタミナ切れでリロード）`
          : `灰色鋼線を設置中（自傷あり・高威力 / 威力${finalDamage} / 離すかスタミナ切れでリロード）`
      );
      return;
    }

    const trap = this.activeWireTrap;
    const last = trap.points[trap.points.length - 1];
    const moved = Math.hypot(this.player.x - last.x, this.player.y - last.y);

    // Continuously drain stamina while holding deployment so a single wire can never be held forever
    this.wireLastStaminaDrained = true;
    this.player.stamina = Math.max(0, this.player.stamina - drainPerSec * dt);
    if (moved >= WIRE_POINT_SPACING && trap.points.length < 32) {
      trap.points.push({ x: this.player.x, y: this.player.y });
      trap.life = WIRE_TRAP_DURATION_SEC;
      this.spawnParticles(
        this.player.x,
        this.player.y,
        trap.colorScheme === 'orange' ? '#fb923c' : '#cbd5e1',
        2
      );
    }
    if (this.player.stamina <= 0.5) {
      this.player.stamina = 0;
      this.staminaExhausted = true;
      this.finalizeActiveWireTrap();
      this.setNote('スタミナ切れ — ST全快まで鋼線設置不可');
    }
  }

  private finalizeActiveWireTrap(): void {
    const trap = this.activeWireTrap;
    const slotIdx = this.activeWireSlotIndex;
    this.activeWireTrap = null;
    this.activeWireSlotIndex = -1;
    if (!trap) return;
    // If tapped/barely moved, lay a short perpendicular tripwire across current facing angle
    if (trap.points.length === 1) {
      const cx = trap.points[0].x;
      const cy = trap.points[0].y;
      const perp = this.player.angle + Math.PI / 2;
      const half = 0.55;
      trap.points = [
        { x: cx - Math.cos(perp) * half, y: cy - Math.sin(perp) * half },
        { x: cx + Math.cos(perp) * half, y: cy + Math.sin(perp) * half },
      ];
    }
    trap.life = WIRE_TRAP_DURATION_SEC;
    trap.maxLife = WIRE_TRAP_DURATION_SEC;
    trap.playerInside = true; // Remains safe until player steps off once!

    // Always consume 1 round and start per-use reload on the deploying wire slot!
    const slot = slotIdx >= 0 ? this.weaponSlots[slotIdx] : this.weaponSlots[this.activeSlotIndex];
    if (slot) {
      const w = getWeaponById(slot.weaponId);
      if (isWireArchetype(w.archetype)) {
        slot.magLeft = 0;
        slot.fireCooldown = Math.max(0.15, w.fireCooldown);
        slot.reloadLeft = Math.max(0.5, w.reloadTime > 0 ? w.reloadTime : 2.25);
        if (slot.usesLeft !== null && slot.usesLeft < 9000) {
          slot.usesLeft = Math.max(0, slot.usesLeft - 1);
        }
        this.shotsFired++;
        this.usedNonMeleeWeapon = true;
        this.setNote(`鋼線設置完了 — リロード ${slot.reloadLeft.toFixed(1)}s`);
      }
    }
    soundFX.hit();
  }

  private isEntityTouchingWireTrap(
    trap: WireTrap,
    ex: number,
    ey: number,
    hitDist: number
  ): boolean {
    const pts = trap.points;
    if (pts.length === 0) return false;
    if (pts.length === 1) {
      return Math.hypot(ex - pts[0].x, ey - pts[0].y) <= hitDist;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      if (distPointToSegment(ex, ey, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= hitDist) {
        return true;
      }
    }
    return false;
  }

  private updateWireTraps(dt: number): void {
    for (let i = this.wireTraps.length - 1; i >= 0; i--) {
      const trap = this.wireTraps[i];
      const isActive = trap === this.activeWireTrap;
      if (!isActive) {
        trap.life -= dt;
        if (trap.life <= 0) {
          this.wireTraps.splice(i, 1);
          continue;
        }
      }

      if (trap.points.length < 2) continue;

      // Bounding box fast rejection
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of trap.points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      const pad = WIRE_HIT_RADIUS + 1.4;

      // Enemy checks: ground-only (air enemies NEVER hit!), once per contact, re-arms on exit
      for (let ei = 0; ei < this.enemies.length; ei++) {
        const e = this.enemies[ei];
        if (!e.alive || e.role === 'wall') continue;
        if (e.currentLayer === 'air') {
          trap.hitEnemyIds.delete(e.id);
          continue;
        }
        if (
          e.x < minX - pad ||
          e.x > maxX + pad ||
          e.y < minY - pad ||
          e.y > maxY + pad
        ) {
          trap.hitEnemyIds.delete(e.id);
          continue;
        }
        const touching = this.isEntityTouchingWireTrap(trap, e.x, e.y, e.radius + WIRE_HIT_RADIUS);
        if (touching) {
          if (!trap.hitEnemyIds.has(e.id)) {
            trap.hitEnemyIds.add(e.id);
            this.applyPlayerHitToEnemy(
              e,
              trap.damage,
              trap.element,
              e.x,
              e.y,
              e.x,
              e.y,
              trap.knockback,
              false
            );
            this.spawnParticles(
              e.x,
              e.y,
              trap.colorScheme === 'orange' ? '#fb923c' : '#e2e8f0',
              6
            );
          }
        } else {
          trap.hitEnemyIds.delete(e.id);
        }
      }

      // Ground NPC check: steel wire kills residents in 1 hit
      for (let ni = 0; ni < this.npcs.length; ni++) {
        const npc = this.npcs[ni];
        if (npc.alive === false) continue;
        if (
          npc.x < minX - pad ||
          npc.x > maxX + pad ||
          npc.y < minY - pad ||
          npc.y > maxY + pad
        ) {
          continue;
        }
        if (this.isEntityTouchingWireTrap(trap, npc.x, npc.y, 0.36 + WIRE_HIT_RADIUS)) {
          this.killNpc(npc);
        }
      }

      // Player self-damage check (only gray wire damages player; orange wire is enemy-only)
      if (!isActive && trap.selfDamage) {
        const onGround = this.player.layer === 'ground' && !this.player.isFlying;
        const pHitDist = this.player.radius * 0.85 + WIRE_HIT_RADIUS;
        const inBbox =
          onGround &&
          this.player.x >= minX - pHitDist &&
          this.player.x <= maxX + pHitDist &&
          this.player.y >= minY - pHitDist &&
          this.player.y <= maxY + pHitDist;
        const pTouching =
          inBbox && this.isEntityTouchingWireTrap(trap, this.player.x, this.player.y, pHitDist);
        if (pTouching) {
          if (!trap.playerInside) {
            trap.playerInside = true;
            this.damagePlayer(trap.damage, this.player.x, this.player.y, false, '鋼線');
            this.spawnParticles(this.player.x, this.player.y, '#f87171', 5);
          }
        } else {
          trap.playerInside = false;
        }
      }
    }
  }

  private isFootprintOnLowWall(x: number, y: number): boolean {
    if (this.player.layer !== 'ground') return false;
    const r = this.player.radius;
    const minX = Math.floor(x - r);
    const maxX = Math.floor(x + r);
    const minY = Math.floor(y - r);
    const maxY = Math.floor(y + r);
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        if (this.getWallHeightAt(gx, gy) === 'low') return true;
      }
    }
    return false;
  }

  private canPlayerStand(x: number, y: number): boolean {
    if (x < 0.4 || y < 0.4 || x >= MAP_SIZE - 0.4 || y >= MAP_SIZE - 0.4) return false;
    if (this.player.layer === 'underground') {
      return this.isWalkableUnderground(x, y);
    }
    const r = this.player.radius;
    const minX = Math.floor(x - r);
    const maxX = Math.floor(x + r);
    const minY = Math.floor(y - r);
    const maxY = Math.floor(y + r);
    let targetHasLow = false;
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const wh = this.getWallHeightAt(gx, gy);
        if (wh === 'high') return false; // Blue high wall blocks even flying witch!
        if (wh === 'low') targetHasLow = true;
      }
    }
    const activelyFlying =
      this.witchFlightPhase === 'airborne' || this.witchFlightPhase === 'takeoff';
    if (targetHasLow && !activelyFlying && !this.onLowWallPerch) {
      return false;
    }
    // Perched Witch cannot walk off a black/low wall without performing a flight action
    if (this.onLowWallPerch && !targetHasLow && !activelyFlying) {
      return false;
    }
    return true;
  }

  private getActiveWeapon(): WeaponDef {
    return getWeaponById(this.player.activeWeaponId);
  }

  private applyKnockback(enemy: Enemy, fromX: number, fromY: number, force: number): void {
    if (!enemy.alive || enemy.role === 'wall' || enemy.knockbackResist || force === 0) return;
    const w = Math.max(0.2, enemy.weight || 1);
    if (w >= 500) return;
    const dx = enemy.x - fromX;
    const dy = enemy.y - fromY;
    const len = Math.hypot(dx, dy) || 1;
    const impulse = Math.min(18, Math.max(-12, force / w));
    enemy.knockbackVx += (dx / len) * impulse;
    enemy.knockbackVy += (dy / len) * impulse;
  }

  private detonateExplosion(
    x: number,
    y: number,
    aoeRadius: number,
    damage: number,
    element: HitElement,
    knockback: number,
    excludeId = -1,
    applySelfDamage = false
  ): void {
    const color = element === 'none' ? '#e879f9' : '#f97316';
    this.spawnParticles(x, y, color, 16);
    this.slashes.push({
      x,
      y,
      angle: 0,
      range: aoeRadius,
      element,
      layer: this.player.layer,
      life: 0.22,
      maxLife: 0.22,
      kind: 'blast',
    });
    const splash = this.spatialHash.queryRadius(x, y, aoeRadius + 1.1, this.queryBuf);
    for (const se of splash) {
      if (!se.alive || se.id === excludeId) continue;
      if (Math.hypot(se.x - x, se.y - y) <= aoeRadius + se.radius) {
        const applied = this.applyPlayerHitToEnemy(
          se,
          Math.round(damage * 0.8),
          element,
          x,
          y,
          se.x,
          se.y,
          knockback,
          true
        );
        if (applied && knockback !== 0) {
          this.applyKnockback(se, x, y, knockback);
        }
      }
    }
    // NPC blast check: every explosive kills residents within blast radius in 1 hit
    for (let ni = 0; ni < this.npcs.length; ni++) {
      const npc = this.npcs[ni];
      if (npc.alive === false) continue;
      if (Math.hypot(npc.x - x, npc.y - y) <= aoeRadius + 0.42) {
        this.killNpc(npc);
      }
    }
    // Player explosive self-damage (grenade, mine, launcher, homing_missile only)
    if (applySelfDamage) {
      const distP = Math.hypot(this.player.x - x, this.player.y - y);
      if (distP <= aoeRadius + this.player.hitDotRadius) {
        const falloff = Math.max(0.45, 1 - distP / Math.max(0.5, aoeRadius * 1.4));
        const selfDmg = Math.max(1, Math.round(damage * 0.45 * falloff));
        this.damagePlayer(selfDmg, x, y, false, '自爆');
      }
    }
    // Explosive hit detection on defense server (blast advances server lock)
    if (
      this.phaseKind === 'defense' &&
      this.dataServer &&
      !this.dataServer.completed &&
      this.dataServer.mode === 'defend'
    ) {
      const ds = this.dataServer;
      const distS = Math.hypot(ds.x - x, ds.y - y);
      if (distS <= aoeRadius + 0.65) {
        const lockAdd = Math.min(25, Math.max(8, Math.round(damage * 0.15)));
        ds.lockPercent = Math.min(100, (ds.lockPercent ?? 0) + lockAdd);
        this.spawnParticles(ds.x, ds.y, '#ef4444', 12);
        this.hitMarkers.push({
          x: ds.x,
          y: ds.y - 0.6,
          text: `爆風 +${lockAdd}%`,
          color: '#dc2626',
          life: 1.0,
          maxLife: 1.0,
        });
        soundFX.playerHurt();
        if (ds.lockPercent >= 100) {
          this.triggerDefenseLockDefeat('爆風によりサーバーロックが100%に達しました — 防衛失敗');
        } else {
          this.setNote(`警告：爆発が防衛サーバーに命中！（ロック +${lockAdd}% → ${Math.round(ds.lockPercent)}%）`);
        }
      }
    }
  }

  private triggerDefenseLockDefeat(message: string): void {
    if (this.phase !== 'PLAYING') return;
    bgmFX.stop();
    this.recordAiLog('defeat', `DEFENSE_LOCK S${this.currentStageId}`, -0.01);
    const discardedHp = this.missionMaxHpPickups;
    this.missionMaxHpPickups = 0;
    this.phase = 'GAME_OVER';
    this.onMissionEnd?.({
      outcome: 'GAME_OVER',
      stageId: this.currentStageId,
      recoveryRatePct: 0,
      entries: this.missionLoot.map((m) => ({ ...m, recovered: false })),
      maxHpBonusEarned: 0,
      maxHpBonusDiscarded: discardedHp,
    });
    this.setNote(message);
    this.emitHud();
  }

  private isChargingShield(): boolean {
    if (!this.isCharging) return false;
    const slot = this.weaponSlots[this.activeSlotIndex];
    if (!slot) return false;
    return getWeaponById(slot.weaponId).archetype === 'shield';
  }

  private isInsideShieldRect(
    tx: number,
    ty: number,
    targetRadius: number,
    width: number,
    depth: number,
    angle: number
  ): boolean {
    const fx = Math.cos(angle);
    const fy = Math.sin(angle);
    const dx = tx - this.player.x;
    const dy = ty - this.player.y;
    const forward = dx * fx + dy * fy;
    const lateral = Math.abs(-dx * fy + dy * fx);
    return (
      forward >= -0.15 - targetRadius &&
      forward <= depth + targetRadius &&
      lateral <= width * 0.5 + targetRadius
    );
  }

  private applyShieldRectHit(
    width: number,
    depth: number,
    angle: number,
    damage: number,
    element: HitElement,
    knockback: number,
    hitIds: Set<number>
  ): void {
    const fx = Math.cos(angle);
    const fy = Math.sin(angle);
    const pushOriginX = this.player.x - fx * 0.5;
    const pushOriginY = this.player.y - fy * 0.5;

    // Cancel incoming enemy projectiles inside the pushing shield rectangle
    for (const proj of this.projectiles) {
      if (proj.fromPlayer || !proj.alive) continue;
      if (this.isInsideShieldRect(proj.x, proj.y, proj.radius + 0.12, width, depth, angle)) {
        proj.alive = false;
        this.spawnParticles(proj.x, proj.y, '#38bdf8', 5);
      }
    }

    // Damage & push enemies inside the pushing shield rectangle
    const queryRadius = Math.hypot(width * 0.5, depth) + 1.2;
    const near = this.spatialHash.queryRadius(
      this.player.x + fx * depth * 0.5,
      this.player.y + fy * depth * 0.5,
      queryRadius,
      this.queryBuf
    );
    this.verification.spatialHashChecks++;
    for (let i = 0; i < near.length; i++) {
      const e = near[i];
      if (!e.alive || hitIds.has(e.id)) continue;
      if (!this.isInsideShieldRect(e.x, e.y, e.radius, width, depth, angle)) continue;
      hitIds.add(e.id);
      const hit = this.applyPlayerHitToEnemy(
        e,
        damage,
        element,
        pushOriginX,
        pushOriginY,
        e.x,
        e.y,
        knockback
      );
      if (hit && knockback !== 0) {
        this.applyKnockback(e, pushOriginX, pushOriginY, knockback);
      }
    }

    // Shield bash kills NPCs caught inside the rectangle in 1 hit
    for (let ni = 0; ni < this.npcs.length; ni++) {
      const npc = this.npcs[ni];
      if (npc.alive === false) continue;
      if (this.isInsideShieldRect(npc.x, npc.y, 0.42, width, depth, angle)) {
        this.killNpc(npc);
      }
    }
  }

  private tryPlayerAttack(chargeRatio = 0, snipeShot = false): void {
    const slot = this.weaponSlots[this.activeSlotIndex];
    if (!slot) return;
    if (slot.fireCooldown > 0 || slot.reloadLeft > 0) return;
    const weapon = getWeaponById(slot.weaponId);

    // Limited uses check
    if (slot.usesLeft !== null && slot.usesLeft <= 0) {
      this.setNote(`${weapon.name} 弾切れ（「弾」ドロップで全回復）`);
      slot.fireCooldown = 0.4;
      return;
    }

    // Witch MP cost check (flight already drains MP continuously during charge; auto-release on exhaust still fires)
    const rawMpCost =
      weapon.mpCost > 0
        ? this.profile.bodyClass === 'witch' && isMagicArchetype(weapon.archetype)
          ? 0
          : Math.round(weapon.mpCost * (1 + chargeRatio * 0.5))
        : 0;
    if (rawMpCost > 0) {
      if (this.mpExhausted || this.player.mp < rawMpCost) {
        this.setNote(`MP不足 (${Math.floor(this.player.mp)}/${rawMpCost})`);
        slot.fireCooldown = 0.25;
        return;
      }
      this.player.mp = Math.max(0, this.player.mp - rawMpCost);
      this.mpUsed += rawMpCost;
      if (this.player.mp <= 0) {
        this.mpExhausted = true;
      }
    }
    this.shotsFired++;
    if (!weapon.isMelee) {
      this.usedNonMeleeWeapon = true;
    }

    // Apply charge effect bonuses per weapon
    const cr = Math.max(0, Math.min(1, chargeRatio));
    let chargeDmgMult = 1;
    let chargeRangeMult = 1;
    let chargeAoeMult = 1;
    let chargeKbMult = 1;
    let chargeSpeedMult = 1;

    switch (weapon.chargeEffect) {
      case 'throw_distance':
        chargeRangeMult = 1 + cr * 0.9;
        chargeSpeedMult = 1 + cr * 0.35;
        chargeDmgMult = 1 + cr * 0.3;
        break;
      case 'magic_power_area':
        chargeDmgMult = 1 + cr * 1.8;
        chargeAoeMult = 1 + cr * 1.4;
        chargeRangeMult = 1 + cr * 0.35;
        break;
      case 'power_range':
        chargeDmgMult = 1 + cr * 1.2;
        chargeRangeMult = 1 + cr * 0.55;
        chargeSpeedMult = 1 + cr * 0.4;
        break;
      case 'slam_blast':
        chargeDmgMult = 1 + cr * 1.1;
        chargeAoeMult = 1 + cr * 0.85;
        chargeKbMult = 1 + cr * 1.2;
        break;
      case 'beam_power':
        chargeDmgMult = 1 + cr * 1.5;
        chargeAoeMult = 1 + cr * 1.0;
        chargeRangeMult = 1 + cr * 0.45;
        break;
      default:
        break;
    }

    // Research (+1% per 100 copies) + Armor damage bonus + Overcharge + Snipe Mode (charge hold)
    const isSnipeActive = snipeShot && weapon.archetype === 'sniper';
    const armor = getArmorById(this.profile.equippedArmorId);
    const researchBonusPct = getResearchBonusPct(this.profile.ownedWeapons[weapon.id] || 0);
    const dmgMult =
      (1 + armor.damageBonusPct / 100) *
      (1 + researchBonusPct / 100) *
      (this.overchargeTimer > 0 ? 1.35 : 1.0) *
      (isSnipeActive ? 1.35 : 1.0) *
      chargeDmgMult;
    const finalDamage = Math.max(1, Math.round(weapon.damage * dmgMult));
    const finalRange = weapon.range * chargeRangeMult * (isSnipeActive ? 1.45 : 1.0);
    const finalAoe = weapon.aoeRadius > 0 ? weapon.aoeRadius * chargeAoeMult : 0;
    const finalKnockback = weapon.knockback * chargeKbMult;
    const cdMult = this.overchargeTimer > 0 ? 0.72 : 1.0;

    slot.fireCooldown = weapon.fireCooldown * cdMult;
    this.player.fireCooldown = slot.fireCooldown;
    if (slot.usesLeft !== null) slot.usesLeft = Math.max(0, slot.usesLeft - 1);
    if (weapon.magSize > 0) {
      slot.magLeft = Math.max(0, slot.magLeft - 1);
      if (slot.magLeft === 0 && weapon.reloadTime > 0 && (slot.usesLeft === null || slot.usesLeft > 0)) {
        slot.reloadLeft = weapon.reloadTime;
      }
    }

    // Elementless magic ignores player element toggle and hits all layers
    const element: HitElement = weapon.elementless ? 'none' : this.player.ammoElement;

    // Special: Shield bash uses a player-attached forward-pushing rectangle + charge-scaled dash (max 1 tile)
    if (weapon.archetype === 'shield') {
      soundFX.melee();
      const spec = getShieldVariantSpec(weapon.variantIndex);
      const shieldWidth = spec.width * (1 + cr * 0.18);
      const shieldDepth = spec.depth * (1 + cr * 0.15);
      const bashDist = Math.min(1.0, spec.maxBashDist * cr);
      const hitIds = new Set<number>();
      this.shieldBashHitIds = hitIds;

      this.slashes.push({
        x: this.player.x,
        y: this.player.y,
        angle: this.player.angle,
        range: shieldDepth,
        width: shieldWidth,
        element,
        layer: this.player.layer,
        life: 0.16,
        maxLife: 0.16,
        kind: 'shield_wave',
        followPlayer: true,
      });

      this.applyShieldRectHit(
        shieldWidth,
        shieldDepth,
        this.player.angle,
        finalDamage,
        element,
        finalKnockback,
        hitIds
      );

      if (bashDist > 0.04) {
        this.shieldBashTimer = SHIELD_BASH_DURATION;
        this.shieldBashDirX = Math.cos(this.player.angle);
        this.shieldBashDirY = Math.sin(this.player.angle);
        this.shieldBashSpeed = bashDist / SHIELD_BASH_DURATION;
        this.shieldBashDamage = finalDamage;
        this.shieldBashElement = element;
        this.shieldBashWidth = shieldWidth;
        this.shieldBashDepth = shieldDepth;
        this.shieldBashKnockback = finalKnockback;
        this.shieldBashAngle = this.player.angle;
      }
      return;
    }

    // Special: Magic Wings (elementless homing spread laser bolts!)
    if (weapon.archetype === 'magic_wings') {
      soundFX.shoot('blue');
      const count = Math.max(3, weapon.spreadCount || 5);
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * (weapon.spreadAngle / Math.max(1, count - 1));
        const ang = this.player.angle + offset;
        const muzzleX = this.player.x + Math.cos(ang) * 0.36;
        const muzzleY = this.player.y + Math.sin(ang) * 0.36;
        const speed = weapon.bulletSpeed * (1 + cr * 0.25);
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          element: 'none',
          layer: 'air',
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          startX: muzzleX,
          startY: muzzleY,
          maxRange: finalRange,
          damage: finalDamage,
          radius: 0.16,
          knockback: finalKnockback,
          kind: 'laser_zone',
          life: 2.2,
          maxLife: 2.2,
          homing: true,
          armed: false,
          pierce: false,
          isBoss: false,
          alive: true,
        });
      }
      return;
    }

    // Special: Elementless Magic Broom Laser (instant piercing beam + effect area!)
    if (weapon.archetype === 'laser' || weapon.elementless) {
      soundFX.shoot('blue');
      const beamHalfWidth = Math.max(0.32, finalAoe * 0.55);
      this.slashes.push({
        x: this.player.x,
        y: this.player.y,
        angle: this.player.angle,
        range: finalRange,
        element: 'none',
        layer: this.player.layer,
        life: 0.22 + cr * 0.14,
        maxLife: 0.22 + cr * 0.14,
        kind: 'laser',
        width: beamHalfWidth * 2,
      });
      const cosA = Math.cos(this.player.angle);
      const sinA = Math.sin(this.player.angle);
      const near = this.spatialHash.queryRadius(
        this.player.x + cosA * finalRange * 0.5,
        this.player.y + sinA * finalRange * 0.5,
        finalRange * 0.65 + beamHalfWidth + 1.0,
        this.queryBuf
      );
      this.verification.spatialHashChecks++;
      for (const e of near) {
        if (!e.alive) continue;
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        const along = dx * cosA + dy * sinA;
        if (along < -e.radius || along > finalRange + e.radius) continue;
        const perp = Math.abs(-dx * sinA + dy * cosA);
        if (perp <= beamHalfWidth + e.radius) {
          const hit = this.applyPlayerHitToEnemy(e, finalDamage, 'none', this.player.x, this.player.y, e.x, e.y, finalKnockback);
          if (hit && finalKnockback !== 0) {
            this.applyKnockback(e, this.player.x, this.player.y, finalKnockback);
          }
        }
      }
      // Laser kills any NPC in the beam corridor in 1 hit
      for (let ni = 0; ni < this.npcs.length; ni++) {
        const npc = this.npcs[ni];
        if (npc.alive === false) continue;
        const dx = npc.x - this.player.x;
        const dy = npc.y - this.player.y;
        const along = dx * cosA + dy * sinA;
        if (along < -0.42 || along > finalRange + 0.42) continue;
        const perp = Math.abs(-dx * sinA + dy * cosA);
        if (perp <= beamHalfWidth + 0.42) {
          this.killNpc(npc);
        }
      }
      return;
    }

    if (weapon.isMelee) {
      if (weapon.archetype === 'knife') {
        soundFX.melee();
        this.knifeDashTimer = KNIFE_DASH_DURATION;
        this.knifeDashDirX = Math.cos(this.player.angle);
        this.knifeDashDirY = Math.sin(this.player.angle);
        this.knifeDashSpeed = KNIFE_DASH_DIST / KNIFE_DASH_DURATION;
        this.knifeDashHitIds.clear();
        this.knifeDashDamage = finalDamage;
        this.knifeDashElement = element;
        this.knifeDashRange = finalRange;
        this.slashes.push({
          x: this.player.x,
          y: this.player.y,
          angle: this.player.angle,
          range: Math.max(finalRange, KNIFE_DASH_DIST),
          element,
          layer: this.player.layer,
          life: 0.14,
          maxLife: 0.14,
          kind: 'slash',
        });
        // Immediate close hit check at start of lunge (zero knockback)
        const nearStart = this.spatialHash.queryRadius(
          this.player.x,
          this.player.y,
          Math.max(1.2, finalRange * 0.75) + 0.8,
          this.queryBuf
        );
        for (let i = 0; i < nearStart.length; i++) {
          const e = nearStart[i];
          if (!e.alive) continue;
          const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          if (dist <= e.radius + this.player.radius + 0.55) {
            this.knifeDashHitIds.add(e.id);
            this.applyPlayerHitToEnemy(e, finalDamage, element, this.player.x, this.player.y, e.x, e.y, 0);
          }
        }
        return;
      }
      soundFX.melee();
      const isSword = weapon.archetype === 'sword';
      // Each sword variant has a distinct sector half-angle so sector area (r² * θ) varies per sword
      const swordHalfByVariant = [0.75, 0.55, 1.18, 0.48, 1.02];
      const meleeConeHalf = isSword
        ? swordHalfByVariant[weapon.variantIndex] ?? 0.75
        : weapon.archetype === 'hammer' || weapon.archetype === 'greatsword'
        ? 0.92
        : 0.72;
      if (isSword) {
        this.swordSwingDir = this.swordSwingDir === 1 ? -1 : 1;
      }
      this.slashes.push({
        x: this.player.x,
        y: this.player.y,
        angle: this.player.angle,
        range: finalRange,
        element,
        layer: this.player.layer,
        life: isSword ? 0.11 : 0.16,
        maxLife: isSword ? 0.11 : 0.16,
        kind: isSword ? 'sector' : 'slash',
        halfAngle: meleeConeHalf,
        followPlayer: isSword,
        swingDir: this.swordSwingDir,
      });
      const near = this.spatialHash.queryRadius(
        this.player.x,
        this.player.y,
        finalRange + 1.0,
        this.queryBuf
      );
      this.verification.spatialHashChecks++;
      for (let i = 0; i < near.length; i++) {
        const e = near[i];
        const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
        if (dist > finalRange + e.radius) continue;
        const ang = Math.atan2(e.y - this.player.y, e.x - this.player.x);
        if (Math.abs(angleDiff(this.player.angle, ang)) > meleeConeHalf) continue;
        const hit = this.applyPlayerHitToEnemy(e, finalDamage, element, this.player.x, this.player.y, e.x, e.y, finalKnockback);
        if (hit && finalKnockback !== 0) {
          this.applyKnockback(e, this.player.x, this.player.y, finalKnockback);
        }
      }
      // Melee attacks (sword, greatsword, dagger, hammer, spear, etc.) kill NPCs in 1 hit
      for (let ni = 0; ni < this.npcs.length; ni++) {
        const npc = this.npcs[ni];
        if (npc.alive === false) continue;
        const dist = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
        if (dist > finalRange + 0.42) continue;
        const ang = Math.atan2(npc.y - this.player.y, npc.x - this.player.x);
        if (Math.abs(angleDiff(this.player.angle, ang)) > meleeConeHalf) continue;
        this.killNpc(npc);
      }
      // Hammer / charged slam creates a bonus blast shockwave at impact center
      if (weapon.archetype === 'hammer' && finalAoe > 0) {
        const bx = this.player.x + Math.cos(this.player.angle) * (finalRange * 0.75);
        const by = this.player.y + Math.sin(this.player.angle) * (finalRange * 0.75);
        this.detonateExplosion(bx, by, finalAoe, Math.round(finalDamage * 0.65), element, finalKnockback * 0.85);
      }
      return;
    }

    soundFX.shoot(element === 'none' ? 'blue' : element);
    const count = weapon.spreadCount;
    const projKind: Projectile['kind'] =
      weapon.archetype === 'grenade'
        ? 'grenade'
        : weapon.archetype === 'mine'
        ? 'mine'
        : weapon.archetype === 'homing_missile'
        ? 'missile'
        : weapon.archetype === 'flamethrower'
        ? 'flame'
        : isWireArchetype(weapon.archetype)
        ? 'wire'
        : weapon.archetype === 'drone'
        ? 'drone_shot'
        : 'bullet';

    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i - (count - 1) / 2) * weapon.spreadAngle;
      const ang = this.player.angle + offset;
      const muzzleX = this.player.x + Math.cos(ang) * 0.34;
      const muzzleY = this.player.y + Math.sin(ang) * 0.34;
      const speed = weapon.bulletSpeed * chargeSpeedMult;
      this.projectiles.push({
        id: this.nextEntityId++,
        fromPlayer: true,
        element,
        layer: this.player.layer,
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        startX: muzzleX,
        startY: muzzleY,
        maxRange: finalRange,
        damage: finalDamage,
        radius:
          projKind === 'flame'
            ? 0.24
            : projKind === 'grenade' || projKind === 'mine'
            ? 0.22
            : finalAoe > 0
            ? 0.18
            : 0.12,
        aoeRadius: finalAoe > 0 ? finalAoe : undefined,
        knockback: finalKnockback,
        kind: projKind,
        life: projKind === 'mine' ? 18 : projKind === 'flame' ? 0.38 : projKind === 'drone_shot' ? 8 : 6,
        maxLife: projKind === 'mine' ? 18 : projKind === 'flame' ? 0.38 : projKind === 'drone_shot' ? 8 : 6,
        homing: weapon.archetype === 'homing_missile' || weapon.archetype === 'drone',
        armed: false,
        pierce:
          weapon.archetype === 'shuriken' ||
          isWireArchetype(weapon.archetype) ||
          isSnipeActive,
        hitIds:
          weapon.archetype === 'shuriken' ||
          isWireArchetype(weapon.archetype) ||
          isSnipeActive
            ? []
            : undefined,
        selfDamage:
          weapon.archetype === 'grenade' ||
          weapon.archetype === 'mine' ||
          weapon.archetype === 'launcher' ||
          weapon.archetype === 'homing_missile',
        isBoss: false,
        alive: true,
      });
    }
  }

  private checkElementHitsEnemy(el: HitElement, enemy: Enemy, isBlastOrAoe = false): boolean {
    // Elementless magic hits ALL layers cleanly!
    if (el === 'none') {
      return true;
    }
    if (enemy.currentLayer === 'air') {
      if (el === 'blue') {
        this.verification.hitsBlueOnAir++;
        return true;
      }
      if (el === 'black') {
        this.verification.blockedBlackOnAir++;
      }
      return false;
    }
    if (enemy.currentLayer === 'underground') {
      // Burrowed underground: YELLOW or AoE/blast/knockback hits vulnerable burrowed units!
      if (el === 'yellow') {
        this.verification.hitsYellowOnUnderground++;
        return true;
      }
      if (isBlastOrAoe && enemy.undergroundVulnerableTag) {
        this.verification.hitsYellowOnUnderground++;
        return true;
      }
      return false;
    }
    // Ground (including surfaced underground enemies): BLUE or BLACK hit; YELLOW misses!
    if (el === 'blue') {
      this.verification.hitsBlueOnGround++;
      return true;
    }
    if (el === 'black') {
      this.verification.hitsBlackOnGround++;
      return true;
    }
    this.verification.blockedYellowOnGround++;
    return false;
  }

  private applyPlayerHitToEnemy(
    enemy: Enemy,
    damage: number,
    element: HitElement,
    attackerX: number,
    attackerY: number,
    hitX = enemy.x,
    hitY = enemy.y,
    knockback = 0,
    isBlastOrAoe = false
  ): boolean {
    if (!enemy.alive) return false;

    // Wall destruction strictly depends on knockback (blast) power!
    if (enemy.role === 'wall') {
      if (knockback <= 0) {
        this.hitMarkers.push({
          x: enemy.x,
          y: enemy.y - 0.52,
          text: '爆風要',
          color: '#64748b',
          life: 0.35,
          maxLife: 0.35,
        });
        return true; // projectile stops on the wall without damaging it
      }
      const wallDmg = Math.max(1, Math.round(Math.abs(knockback)));
      enemy.hp -= wallDmg;
      enemy.hitFlash = 0.14;
      soundFX.hit();
      const pct = Math.min(100, Math.round((1 - Math.max(0, enemy.hp) / Math.max(1, enemy.maxHp)) * 100));
      this.hitMarkers.push({
        x: hitX + (Math.random() - 0.5) * 0.2,
        y: hitY - 0.32,
        text: `破壊 ${pct}%`,
        color: enemy.wallHeight === 'high' ? '#3b82f6' : '#f59e0b',
        life: 0.52,
        maxLife: 0.52,
      });
      this.spawnParticles(hitX, hitY, enemy.wallHeight === 'high' ? '#3b82f6' : '#64748b', 5);
      if (enemy.hp <= 0) {
        this.killEnemy(enemy);
      }
      return true;
    }

    const hits = this.checkElementHitsEnemy(element, enemy, isBlastOrAoe);
    if (!hits) {
      this.hitMarkers.push({
        x: enemy.x,
        y: enemy.y - enemy.radius - 0.15,
        text: '無効',
        color: '#64748b',
        life: 0.35,
        maxLife: 0.35,
      });
      return false;
    }

    if (enemy.homeLayer === 'underground' && !enemy.discovered) {
      enemy.discovered = true;
      // Flushed out by blast/AoE/yellow!
      if (enemy.burrowState === 'burrowed' && (isBlastOrAoe || element === 'yellow' || element === 'none')) {
        enemy.burrowState = 'surfaced';
        enemy.currentLayer = 'ground';
        enemy.burrowTimer = enemy.exposedDuration ?? 1.8;
        this.spawnParticles(enemy.x, enemy.y, '#eab308', 8);
      }
    }

    let finalDmg = damage;
    let markerText = `${finalDmg}`;
    let markerColor = getElementColor(element);

    // Check Mid-Boss / Boss breakable parts & weak points!
    if (enemy.parts && enemy.parts.length > 0) {
      const cosA = Math.cos(enemy.angle);
      const sinA = Math.sin(enemy.angle);
      for (const part of enemy.parts) {
        if (part.broken) continue;
        const px = enemy.x + part.offsetX * cosA - part.offsetY * sinA;
        const py = enemy.y + part.offsetX * sinA + part.offsetY * cosA;
        if (Math.hypot(hitX - px, hitY - py) <= part.radius + 0.32) {
          if (part.isWeakPoint) {
            finalDmg = Math.round(damage * 2.0);
            markerText = `弱点 ${finalDmg}!`;
            markerColor = '#dc2626';
          } else {
            markerText = `${part.label} ${finalDmg}`;
          }
          part.hp -= finalDmg;
          if (part.hp <= 0 && !part.broken) {
            part.hp = 0;
            part.broken = true;
            this.spawnParticles(px, py, '#f59e0b', 16);
            this.hitMarkers.push({ x: px, y: py - 0.4, text: `${part.label} 破壊!`, color: '#ea580c', life: 1.0, maxLife: 1.0 });
            this.setNote(`${enemy.role === 'boss' ? 'ボス' : '中ボス'}の「${part.label}」を部位破壊！`);
            if (!part.isWeakPoint) {
              // Bonus burst damage to main HP & extra recovery drop!
              enemy.hp -= Math.round(enemy.maxHp * 0.08);
              this.spawnRandomDrop(px, py, 'ground', enemy.tier);
            }
          }
          break;
        }
      }
    }

    enemy.hp -= finalDmg;
    if (this.testRangeConfig) {
      this.testRangeTotalDmg += finalDmg;
      if (this.testRangeConfig.targetKey === 'dummy') {
        enemy.hp = enemy.maxHp;
      }
    }
    enemy.hitFlash = 0.12;
    soundFX.hit();
    this.hitMarkers.push({
      x: hitX + (Math.random() - 0.5) * 0.25,
      y: hitY - 0.3,
      text: markerText,
      color: markerColor,
      life: 0.48,
      maxLife: 0.48,
    });
    this.spawnParticles(hitX, hitY, markerColor, 4);

    if (enemy.state === 'idle' && (!this.testRangeConfig || this.testRangeConfig.targetMove)) {
      const angToAttacker = Math.atan2(attackerY - enemy.y, attackerX - enemy.x);
      enemy.state = 'turn_to_attacker';
      enemy.targetAngle = angToAttacker;
      enemy.isTurning = true;
      enemy.turnSpeed = Math.PI / 1.4;
      this.verification.blindSpotTurnsTriggered++;
    }

    if (enemy.hp <= 0 && !(this.testRangeConfig && this.testRangeConfig.targetKey === 'dummy')) {
      this.killEnemy(enemy);
    }
    return true;
  }

  private killEnemy(enemy: Enemy): void {
    enemy.alive = false;
    const isWall = enemy.role === 'wall';
    soundFX.kill(isWall);
    this.spawnParticles(enemy.x, enemy.y, getEnemyVisualColor(enemy).fill, isWall ? 8 : 14);

    if (isWall) {
      this.player.defeatedWallCount++;
      if (enemy.wallGridX >= 0 && enemy.wallGridY >= 0) {
        const k = cellKey(enemy.wallGridX, enemy.wallGridY);
        this.wallLookup[k] = -1;
        this.deadWallKeys.add(k);
      }
      if (!this.testRangeConfig && Math.random() < 0.08) {
        this.spawnRandomDrop(enemy.x, enemy.y, 'ground', 'normal');
      }
      return;
    }

    if (this.testRangeConfig) {
      this.testRangeKills++;
      this.testRangeRespawnTimer = 1.0;
      this.setNote(`テスト対象撃破！ (計${this.testRangeKills}回) — 1秒後に再出現`);
      return;
    }

    this.player.kills++;
    const defeatKey = getEnemyDefeatKey(enemy.role, enemy.homeLayer);
    const known = this.profile.defeatedEnemyKeys || [];
    if (!known.includes(defeatKey)) {
      this.profile.defeatedEnemyKeys = [...known, defeatKey];
      this.onEnemyDefeated?.(defeatKey);
    }
    const dropLayer: PlayerLayer = enemy.currentLayer === 'underground' ? 'underground' : 'ground';
    const mult = getEffectiveMultiplier(this.config.difficultyKey, this.config.shuraMultiplier);

    if (enemy.role === 'mid_boss') {
      // Mid-boss guarantees 1 equipment drop + chance of ammo
      const eq = rollEquipmentDrop('mid_boss', mult, 0, false, this.currentStageId, this.profile.bodyClass);
      this.drops.push({ id: this.nextEntityId++, type: 'equipment', equipment: eq, layer: dropLayer, x: enemy.x - 0.5, y: enemy.y, ttl: 120, collected: false });
      this.spawnRandomDrop(enemy.x + 0.5, enemy.y, dropLayer, 'mid_boss');
      if (Math.random() < 0.4) {
        this.drops.push({ id: this.nextEntityId++, type: 'ammo', layer: dropLayer, x: enemy.x, y: enemy.y + 0.6, ttl: 120, collected: false });
      }
      this.setNote(`中ボス撃破！装備ドロップ「${eq.name}」出現`);
      return;
    }

    if (enemy.role === 'boss') {
      // Boss guarantees 2 equipment drops + auto-collects them on clear!
      const eq1 = rollEquipmentDrop('boss', mult, 0, false, this.currentStageId, this.profile.bodyClass);
      const eq2 = rollEquipmentDrop('boss', mult, 0, false, this.currentStageId, this.profile.bodyClass);
      this.missionLoot.push({ uid: this.nextLootUid++, item: eq1, recovered: true });
      this.missionLoot.push({ uid: this.nextLootUid++, item: eq2, recovered: true });
      this.verification.bossDefeated = true;
      this.completeMissionVictory(`ボス撃破！クリア報酬「${eq1.name}」「${eq2.name}」獲得`);
      return;
    }

    if (Math.random() < 0.45) {
      this.spawnRandomDrop(enemy.x, enemy.y, dropLayer, enemy.tier);
    }
  }

  private killNpc(npc: NpcUnit): void {
    if (npc.alive === false) return;
    npc.alive = false;
    npc.deathFlash = 0.95;
    this.npcKills++;
    soundFX.playerHurt();
    this.spawnParticles(npc.x, npc.y, '#dc2626', 14);
    this.hitMarkers.push({
      x: npc.x,
      y: npc.y - 0.9,
      text: '-600pt',
      color: '#dc2626',
      life: 1.4,
      maxLife: 1.4,
    });
    const lastWords = npc.deathLine || '……';
    this.activeNpcLine = {
      label: npc.label,
      text: lastWords,
      isDeath: true,
    };
    this.activeNpcLineTimer = 5.2;
    this.setNote(`「${npc.label}」が死亡（-600pt）: ${lastWords}`);
  }

  private computeScoreBreakdown(): ScoreBreakdown {
    return computeMissionScoreBreakdown({
      stageId: this.currentStageId,
      phaseKind: this.phaseKind,
      missionElapsedSec: this.missionElapsedSec,
      kills: this.player.kills,
      npcs: this.npcs,
      hitCount: this.hitCount,
      alertsTriggered: this.alertsTriggered,
      shotsFired: this.shotsFired,
      usedNonMeleeWeapon: this.usedNonMeleeWeapon,
      dialogueBonusEarned: this.dialogueBonusEarned,
      dialoguesCollected: this.dialoguesCollected,
      dialogueTotal: this.dialogueTotal,
      damageTaken: this.damageTaken,
      mpUsed: this.mpUsed,
      npcKills: this.npcKills,
    });
  }

  private completeMissionVictory(message: string): void {
    if (this.phase === 'VICTORY') return;
    soundFX.victory();
    bgmFX.stop();
    const score = this.computeScoreBreakdown();
    this.recordAiLog(
      'victory',
      `S${this.currentStageId} score=${score.totalScore} rank=${score.rank} kills=${this.player.kills}`,
      0.01
    );
    const dropHp = this.testRangeConfig ? 0 : this.missionMaxHpPickups;
    const scoreHp = this.testRangeConfig
      ? 0
      : score.totalScore > 0
      ? Math.floor(score.totalScore / 1000)
      : 0;
    const earnedHp = dropHp + scoreHp;
    this.missionMaxHpPickups = 0;
    this.phase = 'VICTORY';
    this.onMissionEnd?.({
      outcome: 'VICTORY',
      stageId: this.currentStageId,
      recoveryRatePct: 100,
      entries: this.missionLoot.map((m) => ({ ...m, recovered: true })),
      score,
      maxHpBonusEarned: earnedHp,
      maxHpBonusFromDrop: dropHp,
      maxHpBonusFromScore: scoreHp,
    });
    this.setNote(
      `${message}（ランク ${score.rank} / ${score.totalScore}pt${
        scoreHp > 0 ? ` / スコア報酬 HP+${scoreHp}` : ''
      }）`
    );
    this.emitHud();
  }

  private spawnWaveReinforcements(count: number, rushImmediately = true): void {
    const mult = getEffectiveMultiplier(this.config.difficultyKey, this.config.shuraMultiplier);
    const region = getRegionForStage(this.currentStageId);
    const roles: EnemyRole[] = ['normal', 'gun', 'gun', 'sword', 'shield'];
    const sides = [
      { dx: 0, dy: -1 }, // top
      { dx: 0, dy: 1 }, // bottom
      { dx: -1, dy: 0 }, // left
      { dx: 1, dy: 0 }, // right
    ];
    for (let i = 0; i < count; i++) {
      const side = sides[i % 4];
      const spread = (Math.random() - 0.5) * 14;
      const dist = 14 + Math.random() * 6;
      const ex = Math.max(3.5, Math.min(MAP_SIZE - 3.5, this.player.x + side.dx * dist + (side.dy !== 0 ? spread : 0)));
      const ey = Math.max(3.5, Math.min(MAP_SIZE - 3.5, this.player.y + side.dy * dist + (side.dx !== 0 ? spread : 0)));
      const role = roles[Math.floor(Math.random() * roles.length)];
      const layer: Layer = region.hasAirThreat && Math.random() < 0.25 ? 'air' : 'ground';
      const stats = getEffectiveRoleStats(role);
      const hp = Math.max(1, Math.round(stats.baseHp * mult));
      const ang = Math.atan2(this.player.y - ey, this.player.x - ex);
      const e: Enemy = {
        id: this.nextEntityId++,
        role,
        tier: 'normal',
        homeLayer: layer,
        currentLayer: layer,
        x: ex,
        y: ey,
        spawnX: ex,
        spawnY: ey,
        angle: ang,
        targetAngle: ang,
        turnTimer: 2,
        turnSpeed: (Math.PI / 2) / 0.38,
        isTurning: false,
        hp,
        maxHp: hp,
        baseHp: stats.baseHp,
        baseDamage: stats.baseDamage,
        speed: stats.speed * (rushImmediately ? 1.08 : 1.0),
        weight: stats.weight,
        knockbackVx: 0,
        knockbackVy: 0,
        radius: stats.radius,
        coneRange: rushImmediately ? 180 : stats.coneRange,
        coneHalfAngle: rushImmediately ? Math.PI : stats.coneHalfAngle,
        state: rushImmediately ? 'chase' : 'idle',
        attackCooldown: 0.4 + Math.random() * 0.5,
        attackInterval: stats.attackInterval,
        hitFlash: 0,
        discovered: true,
        ambushTimer: 0,
        ambushCellX: Math.floor(ex),
        ambushCellY: Math.floor(ey),
        lastTunnelKey: -1,
        outOfSightTimer: 0,
        wallGridX: -1,
        wallGridY: -1,
        alive: true,
        variant: Math.floor(Math.random() * 3),
      };
      this.enemies.push(e);
    }
    this.verification.totalSpawnedEnemies = this.enemies.length;
  }

  private getDefenseDistrictTier(): number {
    return Math.max(0, Math.min(9, Math.floor((this.currentStageId - 1) / 10)));
  }

  private spawnDefenseWave(waveNum: number): void {
    if (!this.dataServer) return;
    const tier = this.getDefenseDistrictTier(); // 0 (Okinawa #3) .. 9 (Tokyo #93)
    const mult = getEffectiveMultiplier(this.config.difficultyKey, this.config.shuraMultiplier);

    type DefArchetype = 'normal' | 'sword' | 'fast' | 'shield' | 'steady';
    const poolByTier: Record<number, DefArchetype[]> = {
      0: ['normal'], // 3: 沖縄 — 歩兵のみ・飛び道具なし・飛行なし
      1: ['normal', 'sword'], // 13: 九州 — 歩兵・近接のみ
      2: ['normal', 'sword', 'fast', 'fast'], // 23: 中国 — 高速型まじり
      3: ['normal', 'fast', 'shield', 'shield'], // 33: 四国 — 盾など高耐久まじり
      4: ['normal', 'sword', 'fast', 'shield'], // 43: 近畿 — 混合強化
      5: ['normal', 'sword', 'fast', 'shield', 'shield'], // 53: 中部 — 盾強化
      6: ['sword', 'fast', 'fast', 'shield', 'shield'], // 63: 東北 — 高速+盾
      7: ['sword', 'fast', 'shield', 'steady', 'steady'], // 73: 北海道 — ノックバック耐性混じり
      8: ['fast', 'fast', 'shield', 'shield', 'steady', 'steady'], // 83: 関東 — 高難度混成
      9: ['shield', 'shield', 'fast', 'fast', 'steady', 'steady'], // 93: 東京 — フル編成最高難度
    };
    const countByTier = [1, 4, 4, 5, 5, 6, 6, 7, 8, 9];
    const pool = poolByTier[tier] || poolByTier[0];
    const baseCount = countByTier[tier] ?? 4;
    const count = tier === 0 ? 1 : baseCount + (waveNum >= 10 ? 1 : 0);

    const sides = [
      { dx: 0, dy: -1 },
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 },
    ];
    const ds = this.dataServer;
    const normalMoveSpeed = getEffectiveRoleStats('normal').speed * 1.05;

    for (let i = 0; i < count; i++) {
      const arch = pool[(waveNum + i * 2) % pool.length];
      const side = sides[(i + waveNum) % 4];
      const spread =
        tier === 0
          ? waveNum === 1
            ? 0
            : (Math.random() - 0.5) * 6
          : (Math.random() - 0.5) * 8;
      // Tier 0 (Stage 3): spawn outside the 8-tile ring so the 1st enemy enters around 3.0s
      const dist =
        tier === 0
          ? 8.0 + normalMoveSpeed * 3.0 + (waveNum === 1 ? 0 : Math.random() * 1.2)
          : 11.5 + Math.random() * 4.5;
      let ex = Math.max(3.5, Math.min(MAP_SIZE - 3.5, ds.x + side.dx * dist + (side.dy !== 0 ? spread : 0)));
      let ey = Math.max(3.5, Math.min(MAP_SIZE - 3.5, ds.y + side.dy * dist + (side.dx !== 0 ? spread : 0)));
      if (this.isWallAt(Math.floor(ex), Math.floor(ey))) {
        const fallbackDist = tier === 0 ? Math.max(10.5, 8.0 + normalMoveSpeed * 1.5) : 9.5;
        ex = Math.max(3.5, Math.min(MAP_SIZE - 3.5, ds.x + side.dx * fallbackDist));
        ey = Math.max(3.5, Math.min(MAP_SIZE - 3.5, ds.y + side.dy * fallbackDist));
      }

      const role: EnemyRole =
        arch === 'shield' || arch === 'steady'
          ? 'shield'
          : arch === 'sword'
          ? 'sword'
          : 'normal';

      // Defense stages have no flying enemies (ground only)
      const layer: Layer = 'ground';
      const stats = getEffectiveRoleStats(role);
      const hpMul =
        arch === 'steady' ? 1.55 : arch === 'shield' ? 1.25 : arch === 'fast' ? 0.85 : 1.0;
      const tierScale = 1 + tier * 0.08;
      const hp = Math.max(1, Math.round(stats.baseHp * mult * hpMul * tierScale));
      const dmg =
        arch === 'steady'
          ? stats.baseDamage * 1.25
          : stats.baseDamage;
      const speed =
        arch === 'fast'
          ? stats.speed * 1.58
          : arch === 'steady'
          ? stats.speed * 0.92
          : stats.speed * 1.05;
      const ang = Math.atan2(ds.y - ey, ds.x - ex);

      const e: Enemy = {
        id: this.nextEntityId++,
        role,
        tier: arch === 'steady' && tier >= 8 ? 'mid_boss' : 'normal',
        homeLayer: layer,
        currentLayer: layer,
        x: ex,
        y: ey,
        spawnX: ex,
        spawnY: ey,
        angle: ang,
        targetAngle: ang,
        turnTimer: 2,
        turnSpeed: (Math.PI / 2) / 0.38,
        isTurning: false,
        hp,
        maxHp: hp,
        baseHp: stats.baseHp * hpMul,
        baseDamage: dmg,
        speed,
        weight: arch === 'steady' ? 999 : stats.weight,
        knockbackVx: 0,
        knockbackVy: 0,
        radius: arch === 'steady' ? Math.max(stats.radius, 0.44) : stats.radius,
        coneRange: 180,
        coneHalfAngle: Math.PI,
        state: 'chase',
        attackCooldown: 0.45 + Math.random() * 0.45,
        attackInterval: stats.attackInterval,
        hitFlash: 0,
        discovered: true,
        ambushTimer: 0,
        ambushCellX: Math.floor(ex),
        ambushCellY: Math.floor(ey),
        lastTunnelKey: -1,
        outOfSightTimer: 0,
        wallGridX: -1,
        wallGridY: -1,
        alive: true,
        variant: Math.floor(Math.random() * 3),
        isFast: arch === 'fast',
        isSniper: false,
        knockbackResist: arch === 'steady',
        unitLabel:
          arch === 'fast'
            ? '高速'
            : arch === 'steady'
            ? '不動'
            : undefined,
      };
      this.enemies.push(e);
    }
    this.verification.totalSpawnedEnemies = this.enemies.length;
  }

  private updateMissionObjectives(dt: number): void {
    // 1) Wandering humanoid NPCs + optional bonus dialogue point collection (no emotion labels!)
    if (this.activeNpcLineTimer > 0) {
      this.activeNpcLineTimer -= dt;
      if (this.activeNpcLineTimer <= 0) {
        this.activeNpcLine = null;
      }
    }
    let closestSpeakNpc: NpcUnit | null = null;
    let closestSpeakDist = 3.0;
    for (const npc of this.npcs) {
      if (npc.alive === false) {
        if ((npc.deathFlash ?? 0) > 0) {
          npc.deathFlash = Math.max(0, (npc.deathFlash ?? 0) - dt);
        }
        continue;
      }
      const dist = Math.hypot(this.player.x - npc.x, this.player.y - npc.y);

      // Gentle wandering around home position while player isn't right next to them
      if (dist > 2.2) {
        npc.wanderTimer = (npc.wanderTimer ?? 1.2) - dt;
        const hx = npc.homeX ?? npc.x;
        const hy = npc.homeY ?? npc.y;
        const distHome = Math.hypot(npc.x - hx, npc.y - hy);
        if (npc.wanderTimer <= 0) {
          npc.wanderTimer = 1.4 + Math.random() * 2.2;
          if (distHome > 2.8) {
            npc.wanderAngle = Math.atan2(hy - npc.y, hx - npc.x) + (Math.random() - 0.5) * 0.6;
          } else {
            npc.wanderAngle = Math.random() * Math.PI * 2;
          }
        }
        const ang = npc.wanderAngle ?? 0;
        const speed = 0.72;
        const nx = npc.x + Math.cos(ang) * speed * dt;
        const ny = npc.y + Math.sin(ang) * speed * dt;
        const canX = nx > 2.5 && nx < MAP_SIZE - 2.5 && !this.isWallAt(Math.floor(nx), Math.floor(npc.y));
        const canY = ny > 2.5 && ny < MAP_SIZE - 2.5 && !this.isWallAt(Math.floor(npc.x), Math.floor(ny));
        if (canX) npc.x = nx;
        else npc.wanderAngle = Math.PI - ang;
        if (canY) npc.y = ny;
        else npc.wanderAngle = -ang;
        npc.walkPhase = (npc.walkPhase ?? 0) + dt * 5.2;
      }

      if (dist <= 3.0) {
        const isFirstBonusCollect = Boolean(npc.bonusPoints && !npc.collected);
        if (isFirstBonusCollect) {
          npc.collected = true;
          this.dialogueBonusEarned += npc.bonusPoints!;
          this.dialoguesCollected++;
          soundFX.dialogueCollect();
          this.hitMarkers.push({
            x: npc.x,
            y: npc.y - 0.9,
            text: `+${npc.bonusPoints}pt 会話回収!`,
            color: '#d97706',
            life: 1.4,
            maxLife: 1.4,
          });
          this.spawnParticles(npc.x, npc.y, '#fbbf24', 10);
          this.setNote(`会話情報回収！ボーナス +${npc.bonusPoints}pt (${this.dialoguesCollected}/${this.dialogueTotal})`);
          this.activeNpcLine = {
            label: npc.label,
            text: npc.line,
            bonusPoints: npc.bonusPoints,
            justCollected: true,
          };
          this.activeNpcLineTimer = 5.0;
        }
        npc.spoken = true;
        if (dist <= closestSpeakDist) {
          closestSpeakDist = dist;
          closestSpeakNpc = npc;
        }
      }
    }
    // Show the closest living resident's line without cutting off a freshly shown death line
    if (
      closestSpeakNpc &&
      !(this.activeNpcLine?.isDeath && this.activeNpcLineTimer > 1.2) &&
      (!closestSpeakNpc.spoken || !this.activeNpcLine || this.activeNpcLine.text !== closestSpeakNpc.line)
    ) {
      closestSpeakNpc.spoken = true;
      this.activeNpcLine = {
        label: closestSpeakNpc.label,
        text: closestSpeakNpc.line,
        bonusPoints: closestSpeakNpc.bonusPoints,
      };
      this.activeNpcLineTimer = 4.6;
    }

    // 2) Data Server / Data Center objectives (Ep 1-2 intel, Ep 3 defense)
    if (this.dataServer && !this.dataServer.completed) {
      const ds = this.dataServer;
      const dist = Math.hypot(this.player.x - ds.x, this.player.y - ds.y);
      if (ds.mode === 'collect') {
        if (dist <= ds.radius) {
          ds.progress = Math.min(ds.targetTime, ds.progress + dt);
          if (ds.progress >= ds.targetTime) {
            ds.completed = true;
            const mult = getEffectiveMultiplier(this.config.difficultyKey, this.config.shuraMultiplier);
            const eq = rollEquipmentDrop('mid_boss', mult, 0, false, this.currentStageId, this.profile.bodyClass);
            this.missionLoot.push({ uid: this.nextLootUid++, item: eq, recovered: true });
            this.completeMissionVictory(`データ取得完了！報酬「${eq.name}」獲得`);
          }
        }
      } else if (ds.mode === 'defend') {
        // Defense rules:
        // 1) Survive 90 seconds with server lock < 100%
        // 2) Player >= 8 cells away from server => lock +10% / sec
        // 3) Each enemy touching server => lock +1% / 0.1s (= +10% / sec per enemy)
        // 4) Waves arrive every 5 seconds
        const playerTooFar = dist >= 8.0;
        let touchingCount = 0;
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          if (!e.alive || e.role === 'wall') continue;
          const ed = Math.hypot(e.x - ds.x, e.y - ds.y);
          if (ed <= 0.95 + e.radius) {
            touchingCount++;
          }
        }
        ds.playerTooFar = playerTooFar;
        ds.touchingEnemies = touchingCount;
        const lockRate = (playerTooFar ? 10 : 0) + touchingCount * 10;
        ds.lockPercent = Math.min(100, (ds.lockPercent ?? 0) + lockRate * dt);
        ds.progress = Math.min(ds.targetTime, ds.progress + dt);

        if ((ds.lockPercent ?? 0) >= 100) {
          this.triggerDefenseLockDefeat('サーバーロックが100%に達しました — 防衛失敗');
          return;
        }

        this.waveSpawnTimer -= dt;
        if (this.waveSpawnTimer <= 0 && ds.progress < ds.targetTime) {
          this.waveSpawnTimer = this.getDefenseDistrictTier() === 0 ? 4.0 : 5.0;
          this.currentWave++;
          this.spawnDefenseWave(this.currentWave);
          this.setNote(`防衛ウェーブ ${this.currentWave} 出現！`);
        }

        if (ds.progress >= ds.targetTime) {
          ds.completed = true;
          const mult = getEffectiveMultiplier(this.config.difficultyKey, this.config.shuraMultiplier);
          const eq = rollEquipmentDrop('boss', mult, 0, true, this.currentStageId, this.profile.bodyClass);
          this.missionLoot.push({ uid: this.nextLootUid++, item: eq, recovered: true });
          this.completeMissionVictory(
            `防衛成功！90秒耐久完了（ロック ${Math.round(ds.lockPercent ?? 0)}%）報酬「${eq.name}」`
          );
        }
      }
    }

    // 3) Assault wave stages (Ep 6-7 kill-triggered, Ep 8-9 timed)
    if (this.waveConfig.mode === 'kill') {
      if (this.player.kills >= this.waveConfig.targetDefeats) {
        const mult = getEffectiveMultiplier(this.config.difficultyKey, this.config.shuraMultiplier);
        const eq = rollEquipmentDrop('boss', mult, 0, false, this.currentStageId, this.profile.bodyClass);
        this.missionLoot.push({ uid: this.nextLootUid++, item: eq, recovered: true });
        this.completeMissionVictory(`強襲ウェーブ全滅成功！報酬「${eq.name}」獲得`);
        return;
      }
      let aliveMobile = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.alive && e.role !== 'wall') aliveMobile++;
      }
      if (aliveMobile === 0 && this.currentWave < this.waveConfig.maxWaves) {
        this.currentWave++;
        this.spawnWaveReinforcements(this.waveConfig.enemiesPerWave, true);
        this.setNote(`WAVE ${this.currentWave}/${this.waveConfig.maxWaves} 出現！上下左右から突撃開始！`);
      }
    } else if (this.waveConfig.mode === 'timed') {
      if (this.player.kills >= this.waveConfig.targetDefeats) {
        const mult = getEffectiveMultiplier(this.config.difficultyKey, this.config.shuraMultiplier);
        const eq = rollEquipmentDrop('boss', mult, 0, false, this.currentStageId, this.profile.bodyClass);
        this.missionLoot.push({ uid: this.nextLootUid++, item: eq, recovered: true });
        this.completeMissionVictory(`時間制強襲ステージ突破！報酬「${eq.name}」獲得`);
        return;
      }
      this.waveSpawnTimer -= dt;
      if (this.waveSpawnTimer <= 0) {
        this.waveSpawnTimer = this.waveConfig.intervalSec;
        this.currentWave++;
        this.spawnWaveReinforcements(this.waveConfig.enemiesPerWave, true);
        this.setNote(`増援ウェーブ ${this.currentWave} 到着！（残り目標 ${Math.max(0, this.waveConfig.targetDefeats - this.player.kills)}体）`);
      }
    }
  }

  private spawnRandomDrop(x: number, y: number, layer: PlayerLayer, tier: Enemy['tier'] = 'normal'): void {
    const r = Math.random();
    const isDefense = this.phaseKind === 'defense';
    const defTier = isDefense ? this.getDefenseDistrictTier() : 0;
    const eqThreshold = isDefense ? 0.28 + defTier * 0.02 : 0.24;
    if (r < 0.06) {
      // Rare ammo refill drop (only refills limited-use weapons, never special gear!)
      this.drops.push({ id: this.nextEntityId++, type: 'ammo', layer, x, y, ttl: 90, collected: false });
    } else if (r < eqThreshold) {
      const mult = getEffectiveMultiplier(this.config.difficultyKey, this.config.shuraMultiplier);
      const forceWeapon = isDefense && defTier >= 6 && Math.random() < 0.8;
      const eq = rollEquipmentDrop(tier, mult, 0, forceWeapon, this.currentStageId, this.profile.bodyClass);
      this.drops.push({ id: this.nextEntityId++, type: 'equipment', equipment: eq, layer, x, y, ttl: 90, collected: false });
    } else if (r < 0.54) {
      this.drops.push({ id: this.nextEntityId++, type: 'max_hp', layer, x, y, ttl: 45, collected: false });
    } else {
      const hr = Math.random();
      const healPercent: 2 | 5 | 10 = hr < 0.45 ? 2 : hr < 0.8 ? 5 : 10;
      this.drops.push({ id: this.nextEntityId++, type: 'heal', healPercent, layer, x, y, ttl: 45, collected: false });
    }
  }

  private isPlayerInCone(enemy: Enemy): boolean {
    const dx = this.player.x - enemy.x;
    const dy = this.player.y - enemy.y;
    const dist = Math.hypot(dx, dy);
    if (dist > enemy.coneRange) return false;
    const ang = Math.atan2(dy, dx);
    if (Math.abs(angleDiff(enemy.angle, ang)) > enemy.coneHalfAngle) return false;

    // Air enemies cannot target/enter underground player
    if (enemy.homeLayer === 'air' && this.player.layer === 'underground') {
      return false;
    }
    // Ground enemies CAN detect/chase player underground if near same zone/hole
    // Underground enemies detect BOTH ground and underground!
    return true;
  }

  private updateEnemies(dt: number): void {
    const mult = getEffectiveMultiplier(
      this.config.difficultyKey,
      this.config.shuraMultiplier
    );

    // Performance optimization: cull AI updates very far from player (>24 cells) except ambush/return
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive || e.role === 'wall') continue;

      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      // Apply blast knockback velocity (scaled by enemy weight)
      if (Math.abs(e.knockbackVx) > 0.05 || Math.abs(e.knockbackVy) > 0.05) {
        const kx = e.x + e.knockbackVx * dt;
        const ky = e.y + e.knockbackVy * dt;
        if (kx > 0.6 && kx < MAP_SIZE - 0.6 && (e.currentLayer === 'air' || !this.isWallAt(Math.floor(kx), Math.floor(e.y)))) {
          e.x = kx;
        } else {
          e.knockbackVx *= -0.2;
        }
        if (ky > 0.6 && ky < MAP_SIZE - 0.6 && (e.currentLayer === 'air' || !this.isWallAt(Math.floor(e.x), Math.floor(ky)))) {
          e.y = ky;
        } else {
          e.knockbackVy *= -0.2;
        }
        const damp = Math.exp(-8.5 * dt);
        e.knockbackVx *= damp;
        e.knockbackVy *= damp;
      } else {
        e.knockbackVx = 0;
        e.knockbackVy = 0;
      }

      if (this.testRangeConfig && !this.testRangeConfig.targetMove) {
        continue;
      }

      const distToPlayer = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      if (distToPlayer > 24 && e.state === 'idle') {
        // Still rotate idle timers cheaply
        e.turnTimer -= dt;
        if (e.turnTimer <= 0) {
          e.angle = e.angle + Math.PI / 2;
          e.targetAngle = e.angle;
          e.turnTimer =
            IDLE_TURN_MIN_SEC + Math.random() * (IDLE_TURN_MAX_SEC - IDLE_TURN_MIN_SEC);
        }
        continue;
      }

      // Smooth angle interpolation when turning
      if (e.isTurning) {
        const diff = angleDiff(e.angle, e.targetAngle);
        const step = e.turnSpeed * dt;
        if (Math.abs(diff) <= step) {
          e.angle = e.targetAngle;
          e.isTurning = false;
        } else {
          e.angle += Math.sign(diff) * step;
        }
      }

      // Special rule: Air enemies (blue) NEVER enter underground!
      if (e.homeLayer === 'air' && this.player.layer === 'underground') {
        if (e.state === 'chase') {
          this.verification.airEnemyBlockedUndergroundCount++;
          e.state = 'return';
        }
      }

      // Special rule: Underground burrow state machine (trap stationary vs roaming ambush)
      if (e.homeLayer === 'underground' && e.burrowState && e.state !== 'ambush_warning') {
        const dRadius = e.detectRadius ?? (e.isStationary ? 1.7 : 3.4);
        if (e.burrowState === 'burrowed') {
          if (!e.isStationary && (e.moveSpeed || 0) > 0) {
            // Subtle roaming patrol around spawn point while carving tunnel silently
            const driftAng = e.angle + Math.sin(performance.now() * 0.001 + e.id) * 0.6 * dt;
            const px = e.x + Math.cos(driftAng) * (e.moveSpeed || 0.9) * 0.55 * dt;
            const py = e.y + Math.sin(driftAng) * (e.moveSpeed || 0.9) * 0.55 * dt;
            if (Math.hypot(px - e.spawnX, py - e.spawnY) < 4.5) {
              this.moveEnemy(e, px, py);
              e.angle = driftAng;
            } else {
              e.angle = Math.atan2(e.spawnY - e.y, e.spawnX - e.x);
            }
          }
          if (distToPlayer <= dRadius) {
            e.burrowState = 'telegraphing';
            e.burrowTimer = e.surfaceTelegraphDuration ?? 0.55;
            e.ambushCellX = Math.floor(e.x);
            e.ambushCellY = Math.floor(e.y);
            e.discovered = true;
            this.verification.ambushWarningsTriggered++;
            soundFX.ambushWarning();
            if (!this.seenBurrowWarnCallout) {
              this.seenBurrowWarnCallout = true;
              this.enqueueOperator(
                'okinawa_ai',
                e.isStationary
                  ? '地中に固定トラップ反応。範囲爆風で潜伏中に無力化可能。'
                  : '地中を移動する奇襲個体を感知。土盛りの揺れに注意。',
                'warn',
                4.2
              );
            }
          }
          continue;
        }
        if (e.burrowState === 'telegraphing') {
          e.burrowTimer = (e.burrowTimer ?? 0.5) - dt;
          if (e.burrowTimer <= 0) {
            e.burrowState = 'surfaced';
            e.currentLayer = 'ground';
            e.burrowTimer = e.exposedDuration ?? 1.8;
            e.state = 'chase';
            const k = cellKey(Math.floor(e.x), Math.floor(e.y));
            this.holeCells.add(k);
            this.tunnelCells.add(k);
            soundFX.ambushEmerge();
            this.spawnParticles(e.x, e.y, '#eab308', 10);
          }
          continue;
        }
        if (e.burrowState === 'surfaced') {
          e.burrowTimer = (e.burrowTimer ?? 1.5) - dt;
          const angToP = Math.atan2(this.player.y - e.y, this.player.x - e.x);
          e.angle = angToP;
          if (!e.isStationary && distToPlayer > 0.85) {
            const spd = e.moveSpeed || e.speed;
            this.moveEnemy(e, e.x + Math.cos(angToP) * spd * dt, e.y + Math.sin(angToP) * spd * dt);
          }
          if (e.attackCooldown <= 0 && distToPlayer <= e.coneRange) {
            const dmg = Math.max(1, Math.round(e.baseDamage * mult));
            if (e.role === 'gun') {
              this.fireEnemyBullet(e, angToP, dmg, SPEEDS.ENEMY_BULLET, false);
              e.attackCooldown = e.attackInterval;
            } else if (distToPlayer <= e.radius + this.player.radius + 0.55) {
              this.damagePlayer(dmg, e.x, e.y, false);
              e.attackCooldown = e.attackInterval;
            }
          }
          if (e.burrowTimer <= 0) {
            e.burrowState = 'burrowed';
            e.currentLayer = 'underground';
            e.discovered = false;
            e.state = 'idle';
            this.spawnParticles(e.x, e.y, '#78350f', 6);
          }
          continue;
        }
      }

      // Check cone detection (or Tank shield-charge aggro taunt pull!)
      const shieldTaunt = this.isChargingShield() && distToPlayer <= SHIELD_AGGRO_RANGE;
      const seesPlayer = this.isPlayerInCone(e);

      if (e.state === 'idle') {
        if (seesPlayer || shieldTaunt) {
          if (e.homeLayer === 'underground' && !e.discovered) {
            // First discovery MUST be an ambush with >=2.0s (2.2s) warning!
            const tx = Math.max(2, Math.min(MAP_SIZE - 3, Math.floor(e.x)));
            const ty = Math.max(2, Math.min(MAP_SIZE - 3, Math.floor(e.y)));
            e.state = 'ambush_warning';
            e.ambushTimer = AMBUSH_WARNING_SECONDS;
            e.ambushCellX = tx;
            e.ambushCellY = ty;
            e.discovered = true;
            this.verification.ambushWarningsTriggered++;
            this.alertsTriggered++;
            soundFX.ambushWarning();
            this.setNote(`警告！${formatCellCoord(tx, ty)} から地中敵が2.2秒後に出現`);
          } else {
            e.state = 'chase';
            e.outOfSightTimer = 0;
            this.alertsTriggered++;
          }
        } else if (!e.isTurning) {
          e.turnTimer -= dt;
          if (e.turnTimer <= 0) {
            e.targetAngle = e.angle + Math.PI / 2;
            e.turnSpeed = (Math.PI / 2) / TURN_SMOOTH_DURATION;
            e.isTurning = true;
            e.turnTimer =
              IDLE_TURN_MIN_SEC + Math.random() * (IDLE_TURN_MAX_SEC - IDLE_TURN_MIN_SEC);
          }
        }
        continue;
      }

      if (e.state === 'turn_to_attacker') {
        if (seesPlayer) {
          if (e.homeLayer === 'underground' && !e.discovered) {
            const tx = Math.max(2, Math.min(MAP_SIZE - 3, Math.floor(e.x)));
            const ty = Math.max(2, Math.min(MAP_SIZE - 3, Math.floor(e.y)));
            e.state = 'ambush_warning';
            e.ambushTimer = AMBUSH_WARNING_SECONDS;
            e.ambushCellX = tx;
            e.ambushCellY = ty;
            e.discovered = true;
            this.verification.ambushWarningsTriggered++;
            this.alertsTriggered++;
            soundFX.ambushWarning();
          } else {
            e.state = 'chase';
            e.outOfSightTimer = 0;
            this.alertsTriggered++;
          }
        } else if (!e.isTurning) {
          // Finished turning toward blind-spot shooter; if not in cone, go back to idle
          e.state = 'idle';
          e.turnTimer =
            IDLE_TURN_MIN_SEC + Math.random() * (IDLE_TURN_MAX_SEC - IDLE_TURN_MIN_SEC);
        }
        continue;
      }

      if (e.state === 'ambush_warning') {
        e.ambushTimer -= dt;
        if (e.ambushTimer <= 0) {
          e.ambushTimer = 0;
          e.x = e.ambushCellX + 0.5;
          e.y = e.ambushCellY + 0.5;
          // Emerge onto ground layer (turns YELLOW!)
          e.currentLayer = 'ground';
          e.state = 'chase';
          e.outOfSightTimer = 0;
          const k = cellKey(e.ambushCellX, e.ambushCellY);
          this.holeCells.add(k);
          this.tunnelCells.add(k);
          soundFX.ambushEmerge();
          this.spawnParticles(e.x, e.y, '#eab308', 12);
        }
        continue;
      }

      if (e.state === 'chase') {
        const isAssaultChase =
          this.phaseKind === 'assault_kill_wave' ||
          this.phaseKind === 'assault_timed_wave' ||
          e.coneRange >= 100;
        // Track whether player is still inside cone or close engagement range
        if (seesPlayer || isAssaultChase || shieldTaunt) {
          e.outOfSightTimer = 0;
        } else {
          e.outOfSightTimer += dt;
          if (e.outOfSightTimer > 1.8 || distToPlayer > e.coneRange * 1.45) {
            e.state = 'return';
            // Underground enemy burrows back down (BROWN!) and digs tunnel back to spawn
            if (e.homeLayer === 'underground') {
              e.currentLayer = 'underground';
              const hk = cellKey(Math.floor(e.x), Math.floor(e.y));
              this.holeCells.add(hk);
              this.tunnelCells.add(hk);
            }
            continue;
          }
        }

        // Ground enemies (black) CAN pursue player into underground!
        if (e.homeLayer === 'ground') {
          if (this.player.layer === 'underground' && e.currentLayer === 'ground') {
            if (this.tunnelCells.has(cellKey(Math.floor(e.x), Math.floor(e.y))) || distToPlayer < 4.0) {
              e.currentLayer = 'underground';
              this.verification.groundEnemyEnteredUndergroundCount++;
            }
          } else if (this.player.layer === 'ground' && e.currentLayer === 'underground') {
            e.currentLayer = 'ground';
          }
        }

        // Defense enemy priority:
        // Tank shield-charge overrides server rush so enemies aggressively target the player!
        // Otherwise: if server is closer than player -> rush to CONTACT server.
        if (
          !shieldTaunt &&
          this.phaseKind === 'defense' &&
          this.dataServer &&
          !this.dataServer.completed &&
          this.dataServer.mode === 'defend'
        ) {
          const ds = this.dataServer;
          const distToServer = Math.hypot(ds.x - e.x, ds.y - e.y);
          if (distToServer < distToPlayer) {
            const angToS = Math.atan2(ds.y - e.y, ds.x - e.x);
            e.angle = angToS;
            e.targetAngle = angToS;
            const contactDist = 0.85 + e.radius * 0.45;
            if (distToServer > contactDist) {
              const step = e.speed * dt;
              this.moveEnemy(e, e.x + Math.cos(angToS) * step, e.y + Math.sin(angToS) * step);
            }
            continue;
          }
        }

        const angToP = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        e.angle = angToP;
        e.targetAngle = angToP;

        const stopDist = e.isSniper
          ? 7.2
          : e.role === 'gun'
          ? 3.8
          : e.role === 'boss' || e.role === 'mid_boss'
          ? 4.5
          : 0.72;
        if (distToPlayer > stopDist) {
          const step = e.speed * dt;
          const nx = e.x + Math.cos(angToP) * step;
          const ny = e.y + Math.sin(angToP) * step;
          this.moveEnemy(e, nx, ny);
        }

        // Attack (sniper fires fast high-range shot; assault/defense guns use spread)
        const effectiveAttackRange = e.isSniper
          ? 14.5
          : e.coneRange >= 100
          ? e.role === 'gun'
            ? 9.5
            : 4.5
          : e.coneRange;
        if (e.attackCooldown <= 0 && distToPlayer <= effectiveAttackRange) {
          const dmg = Math.max(1, Math.round(e.baseDamage * mult));
          if (e.role === 'boss' || e.role === 'mid_boss') {
            this.fireBossPattern(e, dmg);
            e.attackCooldown = e.attackInterval;
          } else if (e.isSniper) {
            this.fireEnemyBullet(e, angToP, dmg, SPEEDS.ENEMY_BULLET * 1.9, false);
            e.attackCooldown = e.attackInterval;
          } else if (e.role === 'gun') {
            const isDanmakuPhase =
              this.phaseKind === 'assault_kill_wave' ||
              this.phaseKind === 'assault_timed_wave';
            if (isDanmakuPhase) {
              // 3-way danmaku spread
              for (let s = -1; s <= 1; s++) {
                this.fireEnemyBullet(e, angToP + s * 0.24, dmg, SPEEDS.ENEMY_BULLET * 0.92, false);
              }
            } else {
              this.fireEnemyBullet(e, angToP, dmg, SPEEDS.ENEMY_BULLET, false);
            }
            e.attackCooldown = e.attackInterval;
          } else if (
            distToPlayer <= e.radius + this.player.radius + 0.45 &&
            !(this.player.isFlying && e.homeLayer === 'ground')
          ) {
            this.damagePlayer(dmg, e.x, e.y, false);
            e.attackCooldown = e.attackInterval;
          }
        }
        continue;
      }

      if (e.state === 'return') {
        if (seesPlayer || shieldTaunt) {
          e.state = 'chase';
          e.outOfSightTimer = 0;
          if (e.homeLayer === 'underground') {
            e.currentLayer = 'ground';
          }
          continue;
        }
        const dxS = e.spawnX - e.x;
        const dyS = e.spawnY - e.y;
        const distS = Math.hypot(dxS, dyS);
        if (distS < 0.25) {
          e.x = e.spawnX;
          e.y = e.spawnY;
          e.currentLayer = e.homeLayer;
          e.state = 'idle';
          e.turnTimer =
            IDLE_TURN_MIN_SEC + Math.random() * (IDLE_TURN_MAX_SEC - IDLE_TURN_MIN_SEC);
        } else {
          const ang = Math.atan2(dyS, dxS);
          e.angle = ang;
          e.targetAngle = ang;
          const step = e.speed * dt;
          this.moveEnemy(e, e.x + Math.cos(ang) * step, e.y + Math.sin(ang) * step);
        }
      }
    }
  }

  private moveEnemy(e: Enemy, nx: number, ny: number): void {
    const canIgnoreWall = e.currentLayer === 'air' || e.currentLayer === 'underground';
    if (canIgnoreWall || !this.isWallAt(Math.floor(nx), Math.floor(e.y))) {
      e.x = Math.max(1.2, Math.min(MAP_SIZE - 1.2, nx));
    }
    if (canIgnoreWall || !this.isWallAt(Math.floor(e.x), Math.floor(ny))) {
      e.y = Math.max(1.2, Math.min(MAP_SIZE - 1.2, ny));
    }

    // Underground enemy carves tunnel cell wherever it moves while burrowed!
    if (e.homeLayer === 'underground' && e.currentLayer === 'underground') {
      const gx = Math.floor(e.x);
      const gy = Math.floor(e.y);
      const k = cellKey(gx, gy);
      if (k !== e.lastTunnelKey) {
        e.lastTunnelKey = k;
        this.tunnelCells.add(k);
      }
    }
  }

  private fireEnemyBullet(
    e: Enemy,
    angle: number,
    damage: number,
    speed: number,
    isBoss: boolean
  ): void {
    const el: AmmoElement =
      e.homeLayer === 'air'
        ? 'blue'
        : e.homeLayer === 'underground'
        ? 'yellow'
        : 'black';
    this.projectiles.push({
      id: this.nextEntityId++,
      fromPlayer: false,
      element: el,
      layer: e.currentLayer,
      x: e.x + Math.cos(angle) * (e.radius + 0.12),
      y: e.y + Math.sin(angle) * (e.radius + 0.12),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      startX: e.x,
      startY: e.y,
      maxRange: isBoss ? 14 : 9.5,
      damage,
      radius: isBoss ? 0.22 : 0.13,
      isBoss,
      alive: true,
    });
  }

  private fireBossPattern(boss: Enemy, damage: number): void {
    const baseAng = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
    const brokenCannons = boss.parts
      ? boss.parts.filter((p) => !p.isWeakPoint && p.broken).length
      : 0;
    const baseCount = boss.role === 'boss' ? 7 : 5;
    const fanCount = Math.max(2, baseCount - brokenCannons * 2);
    this.bossVolleyCount++;
    if (boss.role === 'boss' && this.bossVolleyCount % 3 === 0) {
      // Alternating danmaku ring volley for epic boss duels
      const ringCount = Math.max(6, 12 - brokenCannons * 2);
      for (let i = 0; i < ringCount; i++) {
        const ang = baseAng + (i / ringCount) * Math.PI * 2;
        this.fireEnemyBullet(boss, ang, Math.max(1, Math.round(damage * 0.85)), SPEEDS.BOSS_BULLET * 0.9, true);
      }
      return;
    }
    for (let i = 0; i < fanCount; i++) {
      const off = (i - (fanCount - 1) / 2) * 0.28;
      this.fireEnemyBullet(boss, baseAng + off, damage, SPEEDS.BOSS_BULLET, true);
    }
  }

  private damagePlayer(
    dmg: number,
    fromX: number,
    fromY: number,
    isProjectile = false,
    labelOverride?: string
  ): void {
    if (this.player.invulnTimer > 0 || this.knifeDashTimer > 0) return;

    const armor = getArmorById(this.profile.equippedArmorId);

    // Thief evasion check (skip on self-damage blast!)
    if (!labelOverride && armor.evasionPct > 0 && Math.random() * 100 < armor.evasionPct) {
      this.player.invulnTimer = 0.22;
      this.hitMarkers.push({
        x: this.player.x,
        y: this.player.y - 0.55,
        text: '回避!',
        color: '#2563eb',
        life: 0.55,
        maxLife: 0.55,
      });
      return;
    }

    // Apply class/armor resistances & armor research (-1% per 100 copies, capped at 80%)
    let mult = 1.0;
    if (isProjectile && armor.rangedResistPct > 0) {
      mult *= 1 - armor.rangedResistPct / 100;
    }
    if (!labelOverride && armor.frontResistPct > 0) {
      const angToAttacker = Math.atan2(fromY - this.player.y, fromX - this.player.x);
      if (Math.abs(angleDiff(this.player.angle, angToAttacker)) <= Math.PI / 2.4) {
        mult *= 1 - armor.frontResistPct / 100;
      }
    }
    let shieldGuarded = false;
    if (!labelOverride && this.isChargingShield()) {
      const angToAttacker = Math.atan2(fromY - this.player.y, fromX - this.player.x);
      if (Math.abs(angleDiff(this.player.angle, angToAttacker)) <= Math.PI / 2.1) {
        mult *= 0.35; // 65% frontal damage reduction while charging shield
        shieldGuarded = true;
      }
    }
    const armorResearchPct = Math.min(80, getResearchBonusPct(this.profile.ownedArmors[armor.id] || 0));
    mult *= 1 - armorResearchPct / 100;
    const finalDmg = Math.max(1, Math.round(dmg * mult));

    this.player.hp = Math.max(0, this.player.hp - finalDmg);
    this.damageTaken += finalDmg;
    this.hitCount++;
    this.player.invulnTimer = 0.35;
    soundFX.playerHurt();
    this.hitMarkers.push({
      x: this.player.x,
      y: this.player.y - 0.5,
      text: labelOverride
        ? `${labelOverride} -${finalDmg}`
        : shieldGuarded
        ? `ガード -${finalDmg}`
        : `-${finalDmg}`,
      color: labelOverride ? '#ea580c' : shieldGuarded ? '#0284c7' : '#dc2626',
      life: 0.65,
      maxLife: 0.65,
    });
    this.spawnParticles(this.player.x, this.player.y, labelOverride ? '#ea580c' : '#dc2626', 6);
    const ang = Math.atan2(this.player.y - fromY, this.player.x - fromX);
    const kx = this.player.x + Math.cos(ang) * 0.22;
    const ky = this.player.y + Math.sin(ang) * 0.22;
    if (this.canPlayerStand(kx, ky)) {
      this.player.x = kx;
      this.player.y = ky;
    }

    if (this.player.hp <= 0) {
      if (this.testRangeConfig) {
        this.player.hp = this.player.maxHp;
        this.player.invulnTimer = 0.8;
        this.setNote('テスト中: HPが0になったため自動全回復しました');
        this.emitHud();
        return;
      }
      bgmFX.stop();
      this.recordAiLog('defeat', `S${this.currentStageId} kills=${this.player.kills}`, -0.01);
      const discardedHp = this.missionMaxHpPickups;
      this.missionMaxHpPickups = 0;
      this.phase = 'GAME_OVER';
      this.onMissionEnd?.({
        outcome: 'GAME_OVER',
        stageId: this.currentStageId,
        recoveryRatePct: 0,
        entries: this.missionLoot.map((m) => ({ ...m, recovered: false })),
        maxHpBonusEarned: 0,
        maxHpBonusDiscarded: discardedHp,
      });
      this.setNote('HPが0になりました — 拠点へ戻って再挑戦できます');
      this.emitHud();
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.alive) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.life !== undefined) {
        p.life -= dt;
        if (p.life <= 0) {
          if (p.kind === 'mine' && p.aoeRadius) {
            this.detonateExplosion(p.x, p.y, p.aoeRadius, p.damage, p.element, p.knockback || 12, -1, Boolean(p.selfDamage));
          }
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      // Homing missile & drone steering toward nearest visible alive enemy
      if (p.fromPlayer && p.homing) {
        const near = this.spatialHash.queryRadius(p.x, p.y, 7.5, this.queryBuf);
        let best: Enemy | null = null;
        let bestD = 999;
        for (const e of near) {
          if (!e.alive || e.role === 'wall') continue;
          if (e.homeLayer === 'underground' && !e.discovered) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bestD) {
            bestD = d;
            best = e;
          }
        }
        if (best) {
          const speed = Math.hypot(p.vx, p.vy) || 8;
          const desired = Math.atan2(best.y - p.y, best.x - p.x);
          const cur = Math.atan2(p.vy, p.vx);
          const diff = angleDiff(cur, desired);
          const turn = Math.sign(diff) * Math.min(Math.abs(diff), 6.5 * dt);
          const na = cur + turn;
          p.vx = Math.cos(na) * speed;
          p.vy = Math.sin(na) * speed;
        }
      }

      // Mine arms and stops once reaching target throw distance
      const traveled = Math.hypot(p.x - p.startX, p.y - p.startY);
      if (p.kind === 'mine') {
        if (!p.armed && traveled >= p.maxRange) {
          p.armed = true;
          p.vx = 0;
          p.vy = 0;
        }
        if (p.armed) {
          const near = this.spatialHash.queryRadius(p.x, p.y, 1.35, this.queryBuf);
          const triggered = near.some(
            (e) => e.alive && e.role !== 'wall' && Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 0.72
          );
          if (triggered) {
            this.detonateExplosion(p.x, p.y, p.aoeRadius || 2.2, p.damage, p.element, p.knockback || 15, -1, Boolean(p.selfDamage));
            this.projectiles.splice(i, 1);
          }
          continue;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (
        p.x < 0 ||
        p.y < 0 ||
        p.x >= MAP_SIZE ||
        p.y >= MAP_SIZE ||
        (p.kind !== 'mine' && Math.hypot(p.x - p.startX, p.y - p.startY) >= p.maxRange)
      ) {
        if (p.fromPlayer && p.kind === 'grenade' && p.aoeRadius) {
          this.detonateExplosion(p.x, p.y, p.aoeRadius, p.damage, p.element, p.knockback || 12, -1, Boolean(p.selfDamage));
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        // Direct explosive projectile impact on the defense server
        if (
          p.aoeRadius &&
          p.aoeRadius > 0 &&
          this.phaseKind === 'defense' &&
          this.dataServer &&
          !this.dataServer.completed &&
          this.dataServer.mode === 'defend'
        ) {
          const ds = this.dataServer;
          if (Math.hypot(p.x - ds.x, p.y - ds.y) <= 0.72 + p.radius) {
            this.detonateExplosion(p.x, p.y, p.aoeRadius, p.damage, p.element, p.knockback || 12, -1, Boolean(p.selfDamage));
            this.projectiles.splice(i, 1);
            continue;
          }
        }
        // Player projectile hits NPCs in 1 hit (every weapon kills residents!)
        let hitNpc = false;
        for (let ni = 0; ni < this.npcs.length; ni++) {
          const npc = this.npcs[ni];
          if (npc.alive === false) continue;
          if (Math.hypot(p.x - npc.x, p.y - npc.y) <= 0.42 + p.radius) {
            this.killNpc(npc);
            if (p.aoeRadius && p.aoeRadius > 0) {
              this.detonateExplosion(p.x, p.y, p.aoeRadius, p.damage, p.element, p.knockback || 0, -1, Boolean(p.selfDamage));
            }
            if (!p.pierce) {
              this.projectiles.splice(i, 1);
              hitNpc = true;
              break;
            }
          }
        }
        if (hitNpc) continue;

        const near = this.spatialHash.queryRadius(p.x, p.y, 2.0, this.queryBuf);
        this.verification.spatialHashChecks++;
        let hit = false;
        for (let j = 0; j < near.length; j++) {
          const e = near[j];
          if (!e.alive) continue;
          if (p.hitIds && p.hitIds.includes(e.id)) continue;
          const dist = Math.hypot(p.x - e.x, p.y - e.y);
          let hitPart = false;
          if (e.parts && e.parts.length > 0) {
            const cosA = Math.cos(e.angle);
            const sinA = Math.sin(e.angle);
            for (const part of e.parts) {
              if (part.broken) continue;
              const px = e.x + part.offsetX * cosA - part.offsetY * sinA;
              const py = e.y + part.offsetX * sinA + part.offsetY * cosA;
              if (Math.hypot(p.x - px, p.y - py) <= part.radius + p.radius + 0.1) {
                hitPart = true;
                break;
              }
            }
          }
          if (hitPart || dist <= e.radius + p.radius) {
            const applied = this.applyPlayerHitToEnemy(
              e,
              p.damage,
              p.element,
              p.startX,
              p.startY,
              p.x,
              p.y,
              p.knockback || 0,
              Boolean(p.aoeRadius && p.aoeRadius > 0)
            );
            if (applied) {
              if (p.knockback) {
                this.applyKnockback(e, p.startX, p.startY, p.knockback);
              }
              if (p.pierce && p.hitIds) {
                p.hitIds.push(e.id);
                if (p.hitIds.length >= 3) {
                  hit = true;
                  break;
                }
                continue;
              }
              hit = true;
              // AoE blast on impact with knockback (selfDamage enabled for explosives!)
              if (p.aoeRadius && p.aoeRadius > 0) {
                this.detonateExplosion(p.x, p.y, p.aoeRadius, p.damage, p.element, p.knockback || 0, e.id, Boolean(p.selfDamage));
              }
              break;
            }
          }
        }
        if (hit) {
          this.projectiles.splice(i, 1);
        }
      } else {
        const distP = Math.hypot(p.x - this.player.x, p.y - this.player.y);
        if (distP <= this.player.hitDotRadius + p.radius + 0.08) {
          this.damagePlayer(p.damage, p.startX, p.startY, true);
          this.projectiles.splice(i, 1);
          continue;
        }
        const wh = this.getWallHeightAt(Math.floor(p.x), Math.floor(p.y));
        if (wh === 'high') {
          // Blue high walls block ALL bullets including blue air bullets!
          this.spawnParticles(p.x, p.y, '#60a5fa', 3);
          this.projectiles.splice(i, 1);
        } else if (wh === 'low') {
          if (p.element !== 'blue') {
            this.projectiles.splice(i, 1);
          } else {
            // Black low wall blocks opposite-side BLUE bullets ONLY if player is within 1 cell adjacent!
            const wx = Math.floor(p.x) + 0.5;
            const wy = Math.floor(p.y) + 0.5;
            const playerDist = Math.hypot(this.player.x - wx, this.player.y - wy);
            const dot = (p.startX - wx) * (this.player.x - wx) + (p.startY - wy) * (this.player.y - wy);
            if (!this.player.isFlying && playerDist <= 1.55 && dot < 0) {
              this.spawnParticles(p.x, p.y, '#94a3b8', 3);
              this.projectiles.splice(i, 1);
            }
          }
        }
      }
    }
  }

  private updateDrops(dt: number): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.ttl -= dt;
      if (d.ttl <= 0 || d.collected) {
        this.drops.splice(i, 1);
        continue;
      }
      if (d.layer !== this.player.layer) continue;
      if (Math.hypot(d.x - this.player.x, d.y - this.player.y) <= 0.72) {
        if (d.type === 'ammo') {
          if (this.ammoPicker || this.ammoPickerCooldown > 0) continue;
          const candidates = this.weaponSlots
            .map((s, slotIndex) => ({ s, slotIndex, def: getWeaponById(s.weaponId) }))
            .filter(({ s, def }) => def.maxUses !== null && (s.usesLeft ?? 0) < def.maxUses)
            .map(({ s, slotIndex, def }) => ({
              slotIndex,
              weaponId: def.id,
              name: def.name,
              usesLeft: s.usesLeft ?? 0,
              maxUses: def.maxUses!,
            }));
          if (candidates.length === 0) {
            this.ammoPickerCooldown = 1.6;
            this.setNote('使用回数のある武器が未装備または満タンのため「弾」をマップに残しました');
            continue;
          }
          if (candidates.length === 1) {
            // Exactly 1 weapon needs ammo -> NO prompt, refill immediately!
            const target = candidates[0];
            const slot = this.weaponSlots[target.slotIndex];
            slot.usesLeft = target.maxUses;
            slot.magLeft = getWeaponById(target.weaponId).magSize;
            slot.reloadLeft = 0;
            soundFX.pickup(true);
            this.hitMarkers.push({ x: d.x, y: d.y - 0.3, text: '弾全回復!', color: '#0284c7', life: 0.9, maxLife: 0.9 });
            this.setNote(`弾取得: ${target.name} の使用回数を全回復！`);
            this.drops.splice(i, 1);
            continue;
          }
          // 2+ weapons need ammo -> open picker overlay and pause until resolved or left on map
          this.ammoPicker = { dropId: d.id, candidates };
          this.keys.clear();
          this.mouseDownLeft = false;
          this.phase = 'PAUSED';
          this.emitHud();
          return;
        }

        d.collected = true;
        if (d.type === 'equipment' && d.equipment) {
          this.missionLoot.push({ uid: this.nextLootUid++, item: d.equipment });
          soundFX.pickup(true);
          this.hitMarkers.push({ x: d.x, y: d.y - 0.35, text: d.equipment.name, color: '#7c3aed', life: 1.0, maxLife: 1.0 });
          this.setNote(`装備獲得候補: ${d.equipment.name}（撤退時回収率20%）`);
        } else if (d.type === 'max_hp') {
          const hpGain = this.profile.bodyClass === 'tank' ? 2 : 1;
          this.player.maxHp += hpGain;
          this.player.hp += hpGain;
          this.missionMaxHpPickups += 1;
          this.verification.maxHpPickups++;
          soundFX.pickup(true);
          this.hitMarkers.push({
            x: d.x,
            y: d.y - 0.3,
            text: `最大HP +${hpGain}`,
            color: '#be123c',
            life: 0.9,
            maxLife: 0.9,
          });
          this.setNote(
            `最大HP +${hpGain} を取得（今回 ${this.missionMaxHpPickups}個・クリアで恒久反映 / 失敗時は破棄）`
          );
        } else {
          const pct = d.healPercent || 2;
          const heal = Math.max(1, Math.round((this.player.maxHp * pct) / 100));
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
          this.verification.healPickups++;
          soundFX.pickup(false);
          this.hitMarkers.push({ x: d.x, y: d.y - 0.3, text: `回復+${heal} (${pct}%)`, color: '#15803d', life: 0.9, maxLife: 0.9 });
        }
        this.drops.splice(i, 1);
      }
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.hitMarkers.length - 1; i >= 0; i--) {
      const m = this.hitMarkers[i];
      m.y -= 0.7 * dt;
      m.life -= dt;
      if (m.life <= 0) this.hitMarkers.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
  }

  private spawnParticles(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        size: 0.08 + Math.random() * 0.08,
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45,
      });
    }
  }

  private emitHud(): void {
    const px = Math.floor(this.player.x);
    const py = Math.floor(this.player.y);
    let activeAmbushCount = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].alive && this.enemies[i].state === 'ambush_warning') {
        activeAmbushCount++;
      }
    }
    const boss = this.bossRef;
    const bossAlive = Boolean(boss && boss.alive);
    const midBossAlive = Boolean(this.midBossRef && this.midBossRef.alive);
    const bossDist = boss
      ? Math.round(Math.hypot(boss.x - this.player.x, boss.y - this.player.y))
      : 0;
    const weapon = this.getActiveWeapon();
    const weightStats = computeWeightStats(this.profile);
    const sp = this.profile.equippedSpecialId ? getSpecialById(this.profile.equippedSpecialId) : null;

    const weaponSlotsHud: WeaponSlotRuntimeHud[] = this.weaponSlots.map((s, idx) => {
      const def = getWeaponById(s.weaponId);
      return {
        weaponId: def.id,
        name: def.name,
        iconType: def.iconType,
        active: idx === this.activeSlotIndex,
        magLeft: s.magLeft,
        magSize: def.magSize,
        reloadLeft: Number(s.reloadLeft.toFixed(1)),
        reloadTime:
          def.reloadTime > 0
            ? def.reloadTime
            : isWireArchetype(def.archetype)
            ? 2.25
            : 0,
        usesLeft: s.usesLeft,
        maxUses: def.maxUses,
        mpCost: def.mpCost,
        chargeTime: def.chargeTime,
      };
    });

    const effChargeT =
      this.profile.bodyClass === 'thief'
        ? this.thiefDashMaxSec
        : this.profile.bodyClass === 'witch' && isMagicArchetype(weapon.archetype)
        ? WITCH_FLIGHT_CONFIG.maxFlightSec
        : weapon.chargeTime;
    const chargeRatio =
      this.isCharging && effChargeT > 0
        ? Math.min(1, this.chargeElapsed / effChargeT)
        : 0;

    this.onHudUpdate({
      phase: this.phase,
      stageId: this.currentStageId,
      hp: Math.round(this.player.hp),
      maxHp: Math.round(this.player.maxHp),
      mp: Math.round(this.player.mp),
      maxMp: Math.round(this.player.maxMp),
      stamina: Math.round(this.player.stamina),
      maxStamina: Math.round(this.player.maxStamina),
      isFlying: this.player.isFlying,
      isDashing: this.player.isDashing,
      mpExhausted: this.mpExhausted,
      staminaExhausted: this.staminaExhausted,
      onLowWallPerch: this.onLowWallPerch,
      flightPhase: this.witchFlightPhase,
      bodyClass: this.profile.bodyClass,
      totalWeight: weightStats.totalWeight,
      weightLimit: weightStats.weightLimit,
      overweightRatio: weightStats.overweightRatio,
      playerX: Number(this.player.x.toFixed(1)),
      playerY: Number(this.player.y.toFixed(1)),
      cellLabel: formatCellCoord(this.player.x, this.player.y),
      playerLayer: this.player.layer,
      ammoElement: this.player.ammoElement,
      activeWeaponId: weapon.id,
      activeWeaponName: weapon.name,
      activeWeaponIcon: weapon.iconType,
      isCharging: this.isCharging,
      chargeRatio: Number(chargeRatio.toFixed(2)),
      chargeLabel: weapon.chargeTime > 0 ? weapon.chargeDescription : undefined,
      weaponSlots: weaponSlotsHud,
      specialName: sp ? sp.name : null,
      specialUsesLeft: this.specialUsesLeft,
      specialMaxUses: sp ? sp.maxUses : 0,
      specialCooldownLeft: Number(this.specialCooldownLeft.toFixed(1)),
      unlockedWeaponIds: this.getUnlockedWeapons().map((w) => w.id),
      canToggleHole: this.isNearHole(px, py),
      onTunnelCell: this.tunnelCells.has(cellKey(px, py)),
      difficultyKey: this.config.difficultyKey,
      effectiveMultiplier: getEffectiveMultiplier(
        this.config.difficultyKey,
        this.config.shuraMultiplier
      ),
      aliveEnemies: this.verification.aliveEnemies,
      totalEnemies: this.verification.totalSpawnedEnemies,
      wallRemaining: this.verification.wallCount,
      tunnelCells: this.tunnelCells.size,
      holeCells: this.holeCells.size,
      midBossAlive,
      bossAlive,
      bossHp: bossAlive && boss ? Math.round(boss.hp) : 0,
      bossMaxHp: boss ? Math.round(boss.maxHp) : 0,
      bossDistance: bossDist,
      activeAmbushCount,
      missionLoot: [...this.missionLoot],
      ammoPicker: this.ammoPicker,
      statusNote: this.statusNoteTimer > 0 ? this.statusNote : '',
      regionName: getRegionForStage(this.currentStageId).name,
      stagePhaseLabel: getStagePhaseInfo(this.currentStageId).label,
      operatorsUnlocked: areOperatorsUnlocked(
        this.profile.clearedStageIds,
        this.config.previewOperators
      ),
      operatorCallout: this.activeCallout ? { ...this.activeCallout } : null,
      bgmTrackLabel: bgmFX.getTrackLabel(),
      snipeMode: this.snipeMode,
      isSniperEquipped: weapon.archetype === 'sniper',
      phaseKind: this.phaseKind,
      objectiveLabel: this.dataServer
        ? this.dataServer.mode === 'collect'
          ? `データ収集 ${Math.round((this.dataServer.progress / this.dataServer.targetTime) * 100)}%`
          : `防衛 残り ${Math.max(0, Math.ceil(this.dataServer.targetTime - this.dataServer.progress))}s`
        : this.waveConfig.mode === 'kill'
        ? `撃破 ${this.player.kills}/${this.waveConfig.targetDefeats}`
        : this.waveConfig.mode === 'timed'
        ? `目標 ${this.player.kills}/${this.waveConfig.targetDefeats}`
        : undefined,
      objectiveProgress: this.dataServer
        ? Math.min(1, this.dataServer.progress / this.dataServer.targetTime)
        : this.waveConfig.targetDefeats > 0
        ? Math.min(1, this.player.kills / this.waveConfig.targetDefeats)
        : undefined,
      waveLabel:
        this.waveConfig.mode === 'kill'
          ? `WAVE ${this.currentWave}/${this.waveConfig.maxWaves}`
          : this.waveConfig.mode === 'timed'
          ? `WAVE ${this.currentWave} (増援まで ${Math.max(0, Math.ceil(this.waveSpawnTimer))}s)`
          : this.dataServer?.mode === 'defend'
          ? `WAVE ${this.currentWave} (次 ${Math.max(0, Math.ceil(this.waveSpawnTimer))}s)`
          : undefined,
      defenseLockPercent:
        this.dataServer?.mode === 'defend' ? Math.round(this.dataServer.lockPercent ?? 0) : undefined,
      defenseRemainingSec:
        this.dataServer?.mode === 'defend'
          ? Math.max(0, Math.ceil(this.dataServer.targetTime - this.dataServer.progress))
          : undefined,
      defensePlayerTooFar:
        this.dataServer?.mode === 'defend' ? Boolean(this.dataServer.playerTooFar) : undefined,
      defenseTouchingCount:
        this.dataServer?.mode === 'defend' ? this.dataServer.touchingEnemies ?? 0 : undefined,
      activeNpcLine: this.activeNpcLine ? { ...this.activeNpcLine } : null,
      dialoguesCollected: this.dialoguesCollected,
      dialogueTotal: this.dialogueTotal,
      missionElapsedSec: Number(this.missionElapsedSec.toFixed(1)),
      shotsFired: this.shotsFired,
      damageTaken: Math.round(this.damageTaken),
      mpUsed: Math.round(this.mpUsed),
      alertsTriggered: this.alertsTriggered,
      kills: this.player.kills,
      isTestRange: this.testRangeConfig !== null,
      testRangeTargetLabel: this.testRangeConfig
        ? (
            this.testRangeConfig.targetKey === 'dummy'
              ? IMMORTAL_DUMMY_TARGET
              : ALL_ENEMY_TEST_TARGETS.find((t) => t.key === this.testRangeConfig!.targetKey) || IMMORTAL_DUMMY_TARGET
          ).label
        : undefined,
      testRangeTotalDmg: this.testRangeConfig ? Math.round(this.testRangeTotalDmg) : undefined,
      testRangeElapsedSec: this.testRangeConfig ? Number(this.testRangeElapsed.toFixed(1)) : undefined,
      testRangeDps: this.testRangeConfig
        ? Number((this.testRangeElapsed > 0.2 ? this.testRangeTotalDmg / this.testRangeElapsed : 0).toFixed(1))
        : undefined,
      testRangeKills: this.testRangeConfig ? this.testRangeKills : undefined,
      testRangeTargetMove: this.testRangeConfig ? this.testRangeConfig.targetMove : undefined,
      verification: { ...this.verification },
    });
  }

  // ============== RENDERING ==============

  private render(): void {
    const canvas = this.mainCanvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    if (cssW === 0 || cssH === 0) return;

    const targetW = Math.floor(cssW * dpr);
    const targetH = Math.floor(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const headerColH = this.config.showGridHeaders ? this.HEADER_COL_HEIGHT : 0;
    const headerRowW = this.config.showGridHeaders ? this.HEADER_ROW_WIDTH : 0;
    const viewW = cssW - headerRowW;
    const viewH = cssH - headerColH;
    const cellPx = this.getCellPx();

    const originX = headerRowW + viewW / 2 - this.camX * cellPx;
    const originY = headerColH + viewH / 2 - this.camY * cellPx;

    const minCellX = Math.max(0, Math.floor((headerRowW - originX) / cellPx) - 1);
    const maxCellX = Math.min(MAP_SIZE - 1, Math.ceil((cssW - originX) / cellPx) + 1);
    const minCellY = Math.max(0, Math.floor((headerColH - originY) / cellPx) - 1);
    const maxCellY = Math.min(MAP_SIZE - 1, Math.ceil((cssH - originY) / cellPx) + 1);

    const region = getRegionForStage(this.currentStageId);
    const pal = region.palette;

    // Keep defense missions bright and crisp (no dark tint or heavy grain)
    const isDefenseRender = this.phaseKind === 'defense';
    ctx.fillStyle = isDefenseRender
      ? '#f8fafc'
      : this.player.layer === 'underground'
      ? pal.floorUnderground
      : pal.floor;
    ctx.fillRect(headerRowW, headerColH, viewW, viewH);

    // Clip to play area
    ctx.save();
    ctx.beginPath();
    ctx.rect(headerRowW, headerColH, viewW, viewH);
    ctx.clip();

    // Subtle alternating tile checkerboard + soft grain texture (脫スプレッドシート)
    ctx.fillStyle = isDefenseRender
      ? '#f1f5f9'
      : this.player.layer === 'underground'
      ? 'rgba(68, 50, 32, 0.06)'
      : pal.floorAlt;
    for (let y = minCellY; y <= maxCellY; y++) {
      for (let x = minCellX; x <= maxCellX; x++) {
        if ((x + y) % 2 === 0) continue;
        ctx.fillRect(originX + x * cellPx, originY + y * cellPx, cellPx, cellPx);
      }
    }
    if (!isDefenseRender) {
      const grain = this.getGrainPattern(region.id, pal.grain);
      if (grain) {
        ctx.fillStyle = grain;
        ctx.fillRect(headerRowW, headerColH, viewW, viewH);
      }
    }

    // 1. Subtle start/boss zone shading
    const drawZoneTint = (cx: number, cy: number, r: number, color: string) => {
      const sx = originX + (cx - r) * cellPx;
      const sy = originY + (cy - r) * cellPx;
      ctx.fillStyle = color;
      ctx.fillRect(sx, sy, r * 2 * cellPx, r * 2 * cellPx);
    };
    drawZoneTint(START_CELL.x + 0.5, START_CELL.y + 0.5, 2.5, 'rgba(37, 99, 235, 0.05)');
    const bossZoneX = this.bossRef ? this.bossRef.spawnX : BOSS_CELL.x + 0.5;
    const bossZoneY = this.bossRef ? this.bossRef.spawnY : BOSS_CELL.y + 0.5;
    drawZoneTint(bossZoneX, bossZoneY, 4.5, 'rgba(220, 38, 38, 0.06)');

    // 2. Thin low-opacity distance-reference gridlines (1 cell = 1m)
    ctx.lineWidth = 1;
    for (let x = minCellX; x <= maxCellX + 1; x++) {
      const sx = Math.round(originX + x * cellPx) + 0.5;
      ctx.strokeStyle = x % 10 === 0 ? pal.gridMajor : pal.gridMinor;
      ctx.beginPath();
      ctx.moveTo(sx, headerColH);
      ctx.lineTo(sx, cssH);
      ctx.stroke();
    }
    for (let y = minCellY; y <= maxCellY + 1; y++) {
      const sy = Math.round(originY + y * cellPx) + 0.5;
      ctx.strokeStyle = y % 10 === 0 ? pal.gridMajor : pal.gridMinor;
      ctx.beginPath();
      ctx.moveTo(headerRowW, sy);
      ctx.lineTo(cssW, sy);
      ctx.stroke();
    }

    // Active player cell highlight (authentic Google Sheets selection outline!)
    const pCellX = Math.floor(this.player.x);
    const pCellY = Math.floor(this.player.y);
    ctx.fillStyle =
      this.player.layer === 'underground'
        ? 'rgba(120, 53, 15, 0.08)'
        : 'rgba(26, 115, 232, 0.07)';
    ctx.fillRect(
      originX + pCellX * cellPx,
      originY + pCellY * cellPx,
      cellPx,
      cellPx
    );
    ctx.strokeStyle = this.player.layer === 'underground' ? '#78350f' : '#1a73e8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      originX + pCellX * cellPx + 0.75,
      originY + pCellY * cellPx + 0.75,
      cellPx - 1.5,
      cellPx - 1.5
    );

    // 3. Underground carved tunnels & entry holes (Integrated Layer!)
    if (this.config.showUndergroundLayer) {
      for (let y = minCellY; y <= maxCellY; y++) {
        for (let x = minCellX; x <= maxCellX; x++) {
          const k = cellKey(x, y);
          const isTunnel = this.tunnelCells.has(k);
          const isHole = this.holeCells.has(k);
          if (!isTunnel && !isHole) continue;

          const sx = originX + x * cellPx;
          const sy = originY + y * cellPx;

          if (isTunnel) {
            ctx.fillStyle =
              this.player.layer === 'underground'
                ? 'rgba(180, 120, 62, 0.38)'
                : 'rgba(120, 53, 15, 0.14)';
            ctx.fillRect(sx + 1, sy + 1, cellPx - 2, cellPx - 2);
            ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.strokeRect(sx + 2, sy + 2, cellPx - 4, cellPx - 4);
            ctx.setLineDash([]);
          }

          if (isHole) {
            const cx = sx + cellPx / 2;
            const cy = sy + cellPx / 2;
            ctx.fillStyle = '#451a03';
            ctx.beginPath();
            ctx.arc(cx, cy, cellPx * 0.30, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#eab308';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, cellPx * 0.33, 0, Math.PI * 2);
            ctx.stroke();

            if (Math.hypot(this.player.x - (x + 0.5), this.player.y - (y + 0.5)) <= 1.45) {
              ctx.fillStyle = '#fef3c7';
              ctx.font = 'bold 11px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('F', cx, cy);
            }
          }
        }
      }
    }

    // 4. Query visible enemies via Spatial Hash (viewport culling!)
    const visible = this.spatialHash.queryAABB(
      minCellX - 2,
      minCellY - 2,
      maxCellX + 2,
      maxCellY + 2,
      this.renderBuf
    );
    this.verification.renderedEnemiesLastFrame = visible.length;

    // 5. Render drops
    for (const d of this.drops) {
      if (d.collected) continue;
      if (d.x < minCellX - 1 || d.x > maxCellX + 1 || d.y < minCellY - 1 || d.y > maxCellY + 1) continue;
      const sx = originX + d.x * cellPx;
      const sy = originY + d.y * cellPx;
      const alpha = d.layer === this.player.layer ? 1 : 0.4;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (d.type === 'equipment') {
        ctx.fillStyle = '#7c3aed';
        ctx.fillRect(sx - 9, sy - 9, 18, 18);
        ctx.strokeStyle = '#4c1d95';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx - 9, sy - 9, 18, 18);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('装', sx, sy + 0.5);
      } else if (d.type === 'ammo') {
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(sx - 9, sy - 7, 18, 14);
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx - 9, sy - 7, 18, 14);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('弾', sx, sy + 0.5);
      } else if (d.type === 'max_hp') {
        ctx.fillStyle = '#be123c';
        ctx.fillRect(sx - 7, sy - 7, 14, 14);
        ctx.strokeStyle = '#881337';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx - 7, sy - 7, 14, 14);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+1', sx, sy + 0.5);
      } else {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(sx - 8, sy - 7, 16, 14);
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx - 8, sy - 7, 16, 14);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${d.healPercent}%`, sx, sy + 0.5);
      }
      ctx.restore();
    }

    // 5b. Render Data Server / Data Center Objective + offscreen guide arrow
    if (this.dataServer && !this.dataServer.completed) {
      const ds = this.dataServer;
      const sx = originX + ds.x * cellPx;
      const sy = originY + ds.y * cellPx;
      const pct = Math.min(1, ds.progress / ds.targetTime);
      const isDefend = ds.mode === 'defend';
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);

      const isDanger =
        isDefend && (Boolean(ds.playerTooFar) || (ds.touchingEnemies ?? 0) > 0);
      ctx.save();
      // Zone ring (8-tile perimeter on defense!)
      ctx.strokeStyle = isDanger
        ? `rgba(220, 38, 38, ${0.55 + pulse * 0.35})`
        : isDefend
        ? `rgba(245, 158, 11, ${0.42 + pulse * 0.25})`
        : `rgba(6, 182, 212, ${0.45 + pulse * 0.3})`;
      ctx.lineWidth = isDanger ? 3 : 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(sx, sy, ds.radius * cellPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Progress / Lock arc
      if (isDefend) {
        const lockRatio = Math.min(1, (ds.lockPercent ?? 0) / 100);
        if (lockRatio > 0) {
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(20, cellPx * 1.0), -Math.PI / 2, -Math.PI / 2 + lockRatio * Math.PI * 2);
          ctx.stroke();
        }
      } else if (pct > 0) {
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(18, cellPx * 0.9), -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
        ctx.stroke();
      }

      // Server rack body
      const bw = Math.max(22, cellPx * 1.0);
      ctx.fillStyle = isDanger ? '#b91c1c' : isDefend ? '#b45309' : '#0e7490';
      ctx.fillRect(sx - bw / 2, sy - bw / 2, bw, bw);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - bw / 2, sy - bw / 2, bw, bw);
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isDefend ? 'SRV' : 'DB', sx, sy);

      // Label above server
      const boxW = isDefend ? 124 : 88;
      ctx.fillStyle = isDanger ? 'rgba(153, 27, 27, 0.92)' : 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(sx - boxW / 2, sy - bw / 2 - 20, boxW, 16);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px sans-serif';
      if (isDefend) {
        const rem = Math.max(0, Math.ceil(ds.targetTime - ds.progress));
        ctx.fillText(
          `${ds.label} ${rem}s / LOCK ${Math.round(ds.lockPercent ?? 0)}%`,
          sx,
          sy - bw / 2 - 12
        );
      } else {
        ctx.fillText(`${ds.label} ${Math.round(pct * 100)}%`, sx, sy - bw / 2 - 12);
      }

      // Edge directional guide arrow if server is off-screen
      const margin = 44;
      if (sx < headerRowW + 10 || sx > cssW - 10 || sy < headerColH + 10 || sy > cssH - 10) {
        const ang = Math.atan2(sy - (headerColH + viewH / 2), sx - (headerRowW + viewW / 2));
        const ax = Math.max(headerRowW + margin, Math.min(cssW - margin, headerRowW + viewW / 2 + Math.cos(ang) * (viewW * 0.4)));
        const ay = Math.max(headerColH + margin, Math.min(cssH - margin, headerColH + viewH / 2 + Math.sin(ang) * (viewH * 0.36)));
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = isDefend ? '#f59e0b' : '#06b6d4';
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-8, -9);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 9);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5c. Render Wandering Humanoid NPCs (simple puppet shape, NO emotion label words)
    // Bonus dialogue units on stages 1-2 display their point value beforehand!
    // Speech bubble for the single closest living NPC within 3.0 tiles is rendered on TOP of all layers later.
    let closestBubbleNpc: NpcUnit | null = null;
    let closestBubbleDist = 3.0;
    for (const npc of this.npcs) {
      if (npc.alive === false) continue;
      const d = Math.hypot(this.player.x - npc.x, this.player.y - npc.y);
      if (d <= closestBubbleDist) {
        closestBubbleDist = d;
        closestBubbleNpc = npc;
      }
    }
    for (const npc of this.npcs) {
      if (npc.x < minCellX - 2 || npc.x > maxCellX + 2 || npc.y < minCellY - 2 || npc.y > maxCellY + 2) continue;
      const sx = originX + npc.x * cellPx;
      const sy = originY + npc.y * cellPx;
      if (npc.alive === false) {
        const df = npc.deathFlash ?? 0;
        if (df <= 0) continue;
        ctx.save();
        ctx.globalAlpha = Math.min(1, df / 0.5);
        ctx.fillStyle = 'rgba(220, 38, 38, 0.35)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 5, 11, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#991b1b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - 5, sy - 5);
        ctx.lineTo(sx + 5, sy + 5);
        ctx.moveTo(sx + 5, sy - 5);
        ctx.lineTo(sx - 5, sy + 5);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      const dist = Math.hypot(this.player.x - npc.x, this.player.y - npc.y);
      const isBonus = Boolean(npc.bonusPoints);
      const collected = Boolean(npc.collected);
      const persona = npc.persona ?? inferNpcPersona(npc.label, npc.line);
      const baseScale = Math.max(0.75, Math.min(1.25, cellPx / 28));
      const scale = persona === 'child' ? baseScale * 0.72 : persona === 'elder' ? baseScale * 0.9 : baseScale;
      const swing = dist > 2.2 ? Math.sin(npc.walkPhase ?? 0) * 3.2 * scale : 0;

      ctx.save();

      // Subtle glowing halo beneath uncollected bonus dialogue units
      if (isBonus && !collected) {
        const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006 + npc.id);
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.45 + pulse * 0.4})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 9 * scale, 12 * scale, 5 * scale, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Soft ground shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 9.5 * scale, 7.5 * scale, 3 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Persona color palettes:
      // - female: soft light pink
      // - male: warm orange
      // - child: smaller frame with bright yellow-peach shirt & sky cap
      // - elder: slightly hunched, silver hair, muted warm-slate coat & wooden cane
      const bodyColor = isBonus && collected
        ? '#64748b'
        : persona === 'female'
        ? '#f472b6'
        : persona === 'child'
        ? '#fbbf24'
        : persona === 'elder'
        ? '#a8a29e'
        : '#f97316';
      const headColor = '#fde68a';
      const outlineColor =
        persona === 'female'
          ? '#831843'
          : persona === 'elder'
          ? '#44403c'
          : '#0f172a';
      const hunchY = persona === 'elder' ? 1.8 * scale : 0;

      // Walking cane for elder NPCs
      if (persona === 'elder') {
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2.0 * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx + 6.8 * scale, sy - 0.5 * scale + hunchY);
        ctx.lineTo(sx + 8.6 * scale, sy + 9.2 * scale);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx + 6.2 * scale, sy - 0.7 * scale + hunchY, 1.3 * scale, Math.PI, 0);
        ctx.stroke();
      }

      // Legs (walking stride)
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.6 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - 2.2 * scale, sy + 2.5 * scale);
      ctx.lineTo(sx - 2.2 * scale - swing, sy + 9 * scale);
      ctx.moveTo(sx + 2.2 * scale, sy + 2.5 * scale);
      ctx.lineTo(sx + 2.2 * scale + swing, sy + 9 * scale);
      ctx.stroke();

      // Arms (gentle opposite swing)
      ctx.strokeStyle = bodyColor;
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.moveTo(sx - 4 * scale, sy - 4 * scale + hunchY);
      ctx.lineTo(sx - 6.8 * scale + swing * 0.7, sy + 2 * scale + hunchY * 0.5);
      ctx.moveTo(sx + 4 * scale, sy - 4 * scale + hunchY);
      ctx.lineTo(
        sx + 6.8 * scale - (persona === 'elder' ? 0 : swing * 0.7),
        sy + (persona === 'elder' ? 0.5 : 2) * scale + hunchY * 0.5
      );
      ctx.stroke();

      // Torso (dress/skirt flare for female, compact tunic for child, coat for elder/male)
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 1.2 * scale;
      if (persona === 'female') {
        ctx.beginPath();
        ctx.moveTo(sx - 4.2 * scale, sy - 5.2 * scale);
        ctx.lineTo(sx + 4.2 * scale, sy - 5.2 * scale);
        ctx.lineTo(sx + 6.2 * scale, sy + 4.4 * scale);
        ctx.lineTo(sx - 6.2 * scale, sy + 4.4 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(
          sx - 4.8 * scale,
          sy - 5.5 * scale + hunchY,
          9.6 * scale,
          9.2 * scale,
          3 * scale
        );
        ctx.fill();
        ctx.stroke();
      }

      // Bonus highlight sash so bonus residents stay clearly noticeable
      if (isBonus && !collected) {
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 1.6 * scale;
        ctx.beginPath();
        ctx.moveTo(sx - 4.2 * scale, sy - 4.4 * scale + hunchY);
        ctx.lineTo(sx + 4.2 * scale, sy + 3.2 * scale);
        ctx.stroke();
      }

      // Head
      const headY = sy - 9.8 * scale + hunchY;
      const headR = persona === 'child' ? 5.2 * scale : 4.6 * scale;
      ctx.fillStyle = headColor;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 1.2 * scale;
      ctx.beginPath();
      ctx.arc(sx, headY, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Persona hair/headgear accent
      if (persona === 'female') {
        ctx.fillStyle = '#fbcfe8';
        ctx.beginPath();
        ctx.arc(sx, headY - 1.1 * scale, headR * 0.96, Math.PI, Math.PI * 2);
        ctx.fill();
        // Side locks
        ctx.fillStyle = '#f9a8d4';
        ctx.beginPath();
        ctx.ellipse(sx - headR * 0.85, headY + 0.8 * scale, 1.5 * scale, 2.8 * scale, 0.15, 0, Math.PI * 2);
        ctx.ellipse(sx + headR * 0.85, headY + 0.8 * scale, 1.5 * scale, 2.8 * scale, -0.15, 0, Math.PI * 2);
        ctx.fill();
      } else if (persona === 'child') {
        // Cute sky-blue cap so children stand out instantly
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0369a1';
        ctx.lineWidth = 1 * scale;
        ctx.beginPath();
        ctx.arc(sx, headY - 1.0 * scale, headR * 1.02, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx - headR * 0.9, headY - 1.0 * scale);
        ctx.lineTo(sx + headR * 1.25, headY - 0.6 * scale);
        ctx.stroke();
      } else if (persona === 'elder') {
        // Silver-white hair & soft glasses line
        ctx.fillStyle = '#f1f5f9';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.9 * scale;
        ctx.beginPath();
        ctx.arc(sx, headY - 1.2 * scale, headR * 1.0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Simple eyes
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(sx - 1.5 * scale, headY + (persona === 'child' ? 0.5 : -0.2) * scale, (persona === 'child' ? 0.9 : 0.75) * scale, 0, Math.PI * 2);
      ctx.arc(sx + 1.5 * scale, headY + (persona === 'child' ? 0.5 : -0.2) * scale, (persona === 'child' ? 0.9 : 0.75) * scale, 0, Math.PI * 2);
      ctx.fill();

      // Always display preset point badge above the 3 bonus dialogue units
      if (isBonus) {
        const badgeY = sy - 18 * baseScale - 16;
        const ptLabel = collected ? '回収済' : `+${npc.bonusPoints}pt`;
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        const bw = ctx.measureText(ptLabel).width + 12;
        ctx.fillStyle = collected ? 'rgba(100, 116, 139, 0.88)' : 'rgba(245, 158, 11, 0.96)';
        ctx.strokeStyle = collected ? '#475569' : '#78350f';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(sx - bw / 2, badgeY, bw, 16, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = collected ? '#f8fafc' : '#451a03';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ptLabel, sx, badgeY + 8);
      }

      ctx.restore();
    }

    // Separate visible enemies by layer for clean 3-layer compositing
    const undergroundList: Enemy[] = [];
    const burrowMoundList: Enemy[] = [];
    const groundList: Enemy[] = [];
    const airList: Enemy[] = [];
    const ambushList: Enemy[] = [];

    for (let i = 0; i < visible.length; i++) {
      const e = visible[i];
      if (e.state === 'ambush_warning') {
        ambushList.push(e);
        continue;
      }
      if (e.homeLayer === 'underground' && (e.burrowState === 'burrowed' || e.burrowState === 'telegraphing')) {
        burrowMoundList.push(e);
        if (this.config.debugRevealStealth) undergroundList.push(e);
        continue;
      }
      if (e.homeLayer === 'underground' && !e.discovered && !this.config.debugRevealStealth) {
        // Strict stealth: hidden until surfaced/observed!
        continue;
      }
      if (e.currentLayer === 'underground') undergroundList.push(e);
      else if (e.currentLayer === 'air') airList.push(e);
      else groundList.push(e);
    }

    // Layer A0: Subtle dirt mound & ripple telegraph for burrowed/telegraphing underground enemies
    if (this.config.showUndergroundLayer) {
      for (const e of burrowMoundList) {
        this.drawBurrowMound(ctx, e, originX, originY, cellPx);
      }
    }

    // Layer A: Underground units (brown)
    if (this.config.showUndergroundLayer) {
      for (const e of undergroundList) {
        this.drawEnemyCone(ctx, e, originX, originY, cellPx);
      }
      for (const e of undergroundList) {
        this.drawEnemyUnit(ctx, e, originX, originY, cellPx);
      }
    }

    // Layer B0: Deployed steel wire traps (ground layer, beneath units)
    if (this.config.showGroundLayer && this.wireTraps.length > 0) {
      for (const trap of this.wireTraps) {
        if (trap.points.length < 2) continue;
        const fadeAlpha =
          trap === this.activeWireTrap
            ? 0.95
            : trap.life < 3.0
            ? Math.max(0.12, trap.life / 3.0)
            : 0.9;
        ctx.save();
        ctx.globalAlpha = fadeAlpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const isOrange = trap.colorScheme === 'orange';
        // Subtle ground shadow
        ctx.strokeStyle = isOrange ? 'rgba(124, 45, 18, 0.34)' : 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = Math.max(4.5, cellPx * 0.14);
        ctx.beginPath();
        trap.points.forEach((pt, idx) => {
          const px = originX + pt.x * cellPx;
          const py = originY + pt.y * cellPx + 1.5;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        // Main tension steel wire (orange safe / gray self-damaging)
        const isExpiring = trap.life < 4.0 && trap !== this.activeWireTrap;
        ctx.strokeStyle = isOrange
          ? isExpiring
            ? '#fbbf24'
            : '#ea580c'
          : isExpiring
          ? '#d97706'
          : '#334155';
        ctx.lineWidth = Math.max(2.6, cellPx * 0.08);
        ctx.stroke();
        // Sheen
        ctx.strokeStyle = isOrange ? '#fed7aa' : '#e2e8f0';
        ctx.lineWidth = Math.max(1, cellPx * 0.028);
        ctx.stroke();
        // Anchor stakes
        ctx.fillStyle = isOrange ? '#7c2d12' : '#0f172a';
        for (let i = 0; i < trap.points.length; i += 2) {
          const pt = trap.points[i];
          ctx.beginPath();
          ctx.arc(
            originX + pt.x * cellPx,
            originY + pt.y * cellPx,
            Math.max(2, cellPx * 0.07),
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        const lastPt = trap.points[trap.points.length - 1];
        ctx.beginPath();
        ctx.arc(
          originX + lastPt.x * cellPx,
          originY + lastPt.y * cellPx,
          Math.max(2.2, cellPx * 0.075),
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
      }
    }

    // Layer B: Ground units (walls + black enemies + yellow surfaced underground enemies)
    if (this.config.showGroundLayer) {
      // Cones first
      for (const e of groundList) {
        if (e.role !== 'wall') {
          this.drawEnemyCone(ctx, e, originX, originY, cellPx);
        }
      }
      // Units
      for (const e of groundList) {
        this.drawEnemyUnit(ctx, e, originX, originY, cellPx);
      }
    }

    // Render Player (black triangle mark + red center hitbox dot)
    this.drawPlayer(ctx, originX, originY, cellPx);

    // Layer C: Air units (blue) rendered ABOVE ground & player with soft shadow
    if (this.config.showAirLayer) {
      for (const e of airList) {
        this.drawEnemyCone(ctx, e, originX, originY, cellPx);
      }
      for (const e of airList) {
        this.drawEnemyUnit(ctx, e, originX, originY, cellPx);
      }
    }

    // Ambush warning indicators ("!" + remaining seconds >= 2.0s)
    for (const e of ambushList) {
      this.drawAmbushWarning(ctx, e, originX, originY, cellPx);
    }

    // Slash / laser / blast effects
    for (const s of this.slashes) {
      const sx = originX + s.x * cellPx;
      const sy = originY + s.y * cellPx;
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      if (s.kind === 'laser') {
        ctx.translate(sx, sy);
        ctx.rotate(s.angle);
        const w = Math.max(6, (s.width || 0.8) * cellPx);
        ctx.globalAlpha = alpha * 0.55;
        ctx.fillStyle = '#c026d3';
        ctx.fillRect(0, -w * 0.5, s.range * cellPx, w);
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = '#fae8ff';
        ctx.fillRect(0, -w * 0.22, s.range * cellPx, w * 0.44);
      } else if (s.kind === 'blast') {
        ctx.globalAlpha = alpha * 0.45;
        ctx.fillStyle = s.element === 'none' ? '#e879f9' : '#f97316';
        ctx.beginPath();
        ctx.arc(sx, sy, s.range * cellPx * (1.15 - alpha * 0.25), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = s.element === 'none' ? '#a21caf' : '#ea580c';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else if (s.kind === 'sector') {
        const px = originX + (s.followPlayer ? this.player.x : s.x) * cellPx;
        const py = originY + (s.followPlayer ? this.player.y : s.y) * cellPx;
        const rPx = Math.max(8, s.range * cellPx);
        const half = s.halfAngle ?? 0.75;
        const startAng = s.angle - half;
        const endAng = s.angle + half;
        const color = getElementColor(s.element);

        // Filled pie-slice sector anchored directly at the player unit
        const grad = ctx.createRadialGradient(px, py, 2, px, py, rPx);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
        grad.addColorStop(0.65, color);
        grad.addColorStop(1, color);

        ctx.globalAlpha = alpha * 0.48;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.arc(px, py, rPx, startAng, endAng);
        ctx.closePath();
        ctx.fill();

        // Crisp sector perimeter
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.arc(px, py, rPx, startAng, endAng);
        ctx.closePath();
        ctx.stroke();

        // Swinging blade line sweeping across the sector during the attack
        const progress = 1 - alpha;
        const dir = s.swingDir ?? 1;
        const bladeAng = dir === 1 ? startAng + (endAng - startAng) * progress : endAng - (endAng - startAng) * progress;
        ctx.globalAlpha = Math.min(1, alpha * 1.15);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(bladeAng) * rPx, py + Math.sin(bladeAng) * rPx);
        ctx.stroke();
      } else if (s.kind === 'shield_wave') {
        const px = originX + (s.followPlayer ? this.player.x : s.x) * cellPx;
        const py = originY + (s.followPlayer ? this.player.y : s.y) * cellPx;
        const progress = 1 - alpha;
        const depthPx = Math.max(8, s.range * cellPx);
        const widthPx = Math.max(16, (s.width || 2.4) * cellPx);
        const pushOffset = progress * cellPx * 0.28;
        ctx.translate(px, py);
        ctx.rotate(s.angle);
        // Filled pushing rectangle attached to the front of the player unit
        const grad = ctx.createLinearGradient(0, 0, pushOffset + depthPx, 0);
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
        grad.addColorStop(0.7, 'rgba(14, 165, 233, 0.55)');
        grad.addColorStop(1, 'rgba(224, 242, 254, 0.92)');
        ctx.globalAlpha = alpha * 0.78;
        ctx.fillStyle = grad;
        ctx.fillRect(pushOffset, -widthPx * 0.5, depthPx, widthPx);
        // Crisp outer rim + bright leading push edge
        ctx.globalAlpha = alpha * 0.95;
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2;
        ctx.strokeRect(pushOffset, -widthPx * 0.5, depthPx, widthPx);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(pushOffset + depthPx - 4, -widthPx * 0.5, 4, widthPx);
      } else {
        ctx.globalAlpha = alpha * 0.7;
        ctx.strokeStyle = getElementColor(s.element);
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(sx, sy, s.range * cellPx * 0.85, s.angle - 0.72, s.angle + 0.72);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Projectiles
    for (const p of this.projectiles) {
      const sx = originX + p.x * cellPx;
      const sy = originY + p.y * cellPx;
      const r = Math.max(3, p.radius * cellPx);
      if (p.kind === 'laser_zone') {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang);
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(-r * 2.4, -r * 0.65, r * 3.8, r * 1.3);
        ctx.fillStyle = '#fdf4ff';
        ctx.fillRect(-r * 1.2, -r * 0.3, r * 2.4, r * 0.6);
        ctx.restore();
        continue;
      }
      ctx.fillStyle = p.isBoss
        ? '#dc2626'
        : p.kind === 'flame'
        ? '#f97316'
        : p.kind === 'mine'
        ? p.armed
          ? '#ef4444'
          : '#334155'
        : p.kind === 'grenade'
        ? '#1e293b'
        : p.kind === 'missile'
        ? '#ea580c'
        : getElementColor(p.element);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      if (p.kind === 'mine' && p.armed) {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sx, sy, (p.aoeRadius || 2.0) * cellPx * 0.35, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.element === 'yellow' || p.isBoss || p.kind === 'grenade') {
        ctx.strokeStyle = p.isBoss ? '#450a0a' : p.kind === 'grenade' ? '#f59e0b' : '#713f12';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Particles
    for (const pt of this.particles) {
      const sx = originX + pt.x * cellPx;
      const sy = originY + pt.y * cellPx;
      const alpha = Math.max(0, pt.life / pt.maxLife);
      const sz = Math.max(2, pt.size * cellPx);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
      ctx.restore();
    }

    // Floating damage/pickup markers
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const m of this.hitMarkers) {
      const sx = originX + m.x * cellPx;
      const sy = originY + m.y * cellPx;
      const alpha = Math.max(0, m.life / m.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(m.text, sx + 1, sy + 1);
      ctx.fillStyle = m.color;
      ctx.fillText(m.text, sx, sy);
      ctx.restore();
    }

    // Start & Boss crisp cell labels
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(26, 115, 232, 0.72)';
    ctx.fillText(
      'START',
      originX + (START_CELL.x + 0.5) * cellPx,
      originY + (START_CELL.y - 0.8) * cellPx
    );
    ctx.fillStyle = 'rgba(220, 38, 38, 0.8)';
    ctx.fillText(
      'BOSS',
      originX + (this.bossRef ? this.bossRef.spawnX : BOSS_CELL.x + 0.5) * cellPx,
      originY + ((this.bossRef ? this.bossRef.spawnY : BOSS_CELL.y + 0.5) - 2.1) * cellPx
    );

    // Snipe Mode laser sight line & subtle scope vignette
    if (this.snipeMode && this.getActiveWeapon().archetype === 'sniper') {
      const pxS = originX + this.player.x * cellPx;
      const pyS = originY + this.player.y * cellPx;
      const snipeRangePx = this.getActiveWeapon().range * 1.45 * cellPx;
      ctx.save();
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.moveTo(pxS, pyS);
      ctx.lineTo(
        pxS + Math.cos(this.player.angle) * snipeRangePx,
        pyS + Math.sin(this.player.angle) * snipeRangePx
      );
      ctx.stroke();
      ctx.setLineDash([]);

      // Reticle circle at mid-long sightline + charge ring
      const rx = pxS + Math.cos(this.player.angle) * Math.min(snipeRangePx, 7.5 * cellPx);
      const ry = pyS + Math.sin(this.player.angle) * Math.min(snipeRangePx, 7.5 * cellPx);
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rx, ry, 14, 0, Math.PI * 2);
      ctx.stroke();
      if (this.isCharging && this.getActiveWeapon().chargeTime > 0) {
        const cr = Math.min(1, this.chargeElapsed / Math.max(0.05, this.getActiveWeapon().chargeTime));
        ctx.strokeStyle = cr >= 1 ? 'rgba(245, 158, 11, 0.95)' : 'rgba(248, 113, 113, 0.95)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rx, ry, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cr);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rx - 20, ry);
      ctx.lineTo(rx - 8, ry);
      ctx.moveTo(rx + 8, ry);
      ctx.lineTo(rx + 20, ry);
      ctx.moveTo(rx, ry - 20);
      ctx.lineTo(rx, ry - 8);
      ctx.moveTo(rx, ry + 8);
      ctx.lineTo(rx, ry + 20);
      ctx.stroke();

      // Skip dark scope vignette on defense missions so the screen stays bright
      if (this.phaseKind !== 'defense') {
        const vg = ctx.createRadialGradient(
          headerRowW + viewW / 2,
          headerColH + viewH / 2,
          Math.min(viewW, viewH) * 0.3,
          headerRowW + viewW / 2,
          headerColH + viewH / 2,
          Math.max(viewW, viewH) * 0.65
        );
        vg.addColorStop(0, 'rgba(15, 23, 42, 0)');
        vg.addColorStop(1, 'rgba(15, 23, 42, 0.34)');
        ctx.fillStyle = vg;
        ctx.fillRect(headerRowW, headerColH, viewW, viewH);
      }
      ctx.restore();
    }

    ctx.restore();

    // 5.5 Topmost NPC speech bubble pass (always above walls, enemies, air units, and scope vignette)
    if (closestBubbleNpc && closestBubbleNpc.alive !== false) {
      const sx = originX + closestBubbleNpc.x * cellPx;
      const sy = originY + closestBubbleNpc.y * cellPx;
      const isBonus = Boolean(closestBubbleNpc.bonusPoints);
      const baseScale = Math.max(0.75, Math.min(1.25, cellPx / 28));
      const persona = closestBubbleNpc.persona ?? inferNpcPersona(closestBubbleNpc.label, closestBubbleNpc.line);
      const bubbleText =
        closestBubbleNpc.line.length > 26
          ? `${closestBubbleNpc.line.slice(0, 26)}…`
          : closestBubbleNpc.line;

      ctx.save();
      ctx.font = 'bold 11px sans-serif';
      const tw = Math.min(300, Math.max(64, ctx.measureText(bubbleText).width + 16));
      const th = 22;
      const rawBy = isBonus ? sy - 18 * baseScale - 42 : sy - 18 * baseScale - 26;
      const bx = Math.max(headerRowW + 6, Math.min(cssW - tw - 6, sx - tw / 2));
      const by = Math.max(headerColH + 6, Math.min(cssH - th - 6, rawBy));

      const bubbleBg =
        persona === 'female'
          ? 'rgba(255, 241, 242, 0.96)'
          : persona === 'child'
          ? 'rgba(240, 249, 255, 0.96)'
          : persona === 'elder'
          ? 'rgba(245, 245, 244, 0.96)'
          : 'rgba(255, 247, 237, 0.96)';
      const bubbleBorder =
        persona === 'female'
          ? '#ec4899'
          : persona === 'child'
          ? '#0284c7'
          : persona === 'elder'
          ? '#78716c'
          : '#ea580c';

      ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = bubbleBg;
      ctx.strokeStyle = bubbleBorder;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, th, 6);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.stroke();

      // Tiny pointer triangle anchored toward NPC head
      const tipX = Math.max(bx + 10, Math.min(bx + tw - 10, sx));
      ctx.fillStyle = bubbleBg;
      ctx.beginPath();
      ctx.moveTo(tipX - 5, by + th - 1);
      ctx.lineTo(tipX, by + th + 5);
      ctx.lineTo(tipX + 5, by + th - 1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = bubbleBorder;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tipX - 5, by + th);
      ctx.lineTo(tipX, by + th + 5);
      ctx.lineTo(tipX + 5, by + th);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bubbleText, bx + tw / 2, by + th / 2);
      ctx.restore();
    }

    // 6. Spreadsheet Column (A, B, C...) & Row (1, 2, 3...) Headers
    if (this.config.showGridHeaders) {
      this.drawSpreadsheetHeaders(
        ctx,
        cssW,
        cssH,
        headerRowW,
        headerColH,
        originX,
        originY,
        cellPx,
        minCellX,
        maxCellX,
        minCellY,
        maxCellY,
        pCellX,
        pCellY
      );
    }
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    originX: number,
    originY: number,
    cellPx: number
  ): void {
    const sx = originX + this.player.x * cellPx;
    const sy = originY + this.player.y * cellPx;
    const weapon = this.getActiveWeapon();

    // Subtle range guide (Shield shows frontal pushing rectangle; other weapons show circle)
    ctx.save();
    if (weapon.archetype === 'shield') {
      const spec = getShieldVariantSpec(weapon.variantIndex);
      ctx.translate(sx, sy);
      ctx.rotate(this.player.angle);
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.28)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(0, -spec.width * 0.5 * cellPx, spec.depth * cellPx, spec.width * cellPx);
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle =
        this.player.ammoElement === 'blue'
          ? 'rgba(37, 99, 235, 0.25)'
          : this.player.ammoElement === 'yellow'
          ? 'rgba(202, 138, 4, 0.30)'
          : 'rgba(17, 24, 39, 0.18)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(sx, sy, weapon.range * cellPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(sx, sy);
    if (this.player.invulnTimer > 0 && Math.floor(this.player.invulnTimer * 20) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // Layer halo when underground, flying (Witch), or dashing (Thief)
    if (this.player.layer === 'underground') {
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.arc(0, 0, cellPx * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (this.player.isFlying) {
      ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, cellPx * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (this.player.isDashing) {
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 2]);
      ctx.beginPath();
      ctx.arc(0, 0, cellPx * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.rotate(this.player.angle);
    const sz = cellPx * 0.36;
    if (this.config.visualStyle === 'pixel') {
      const spriteDef = PLAYER_PIXEL_SPRITES[this.profile.bodyClass];
      drawPixelSprite(
        ctx,
        spriteDef,
        0,
        0,
        cellPx * 0.92,
        0,
        this.player.isFlying ? 'fly' : 'gnd',
        this.player.isFlying ? { K: '#1e3a8a' } : undefined
      );
    } else {
      // Player triangle turns blue while flying (飛翔時は青色)
      ctx.fillStyle = this.player.isFlying ? '#2563eb' : '#09090b';
      ctx.beginPath();
      ctx.moveTo(sz, 0);
      ctx.lineTo(-sz * 0.78, -sz * 0.72);
      ctx.lineTo(-sz * 0.45, 0);
      ctx.lineTo(-sz * 0.78, sz * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Small nose tip showing current ammo element color (Witch MP warning overrides held weapon color)
    const witchWarnColor =
      this.profile.bodyClass === 'witch'
        ? getWitchWeaponWarningColor(this.player.mp, this.player.maxMp, this.mpExhausted)
        : null;
    const accentColor =
      witchWarnColor || (weapon.elementless ? '#c026d3' : getElementColor(this.player.ammoElement));
    ctx.fillStyle = accentColor;
    ctx.fillRect(sz * 0.55, -2, 4, 4);

    // Miniature weapon icon attached to the player's RIGHT hand (+Y in local rotated frame)!
    ctx.save();
    ctx.translate(sz * 0.15, sz * 0.68);
    drawWeaponIcon(ctx, weapon.iconType, Math.max(9, cellPx * 0.44), accentColor);
    ctx.restore();

    // Center red hitbox dot (中心付近の赤い当たり判定ドット)
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, this.player.hitDotRadius * cellPx), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();

    // Charge gauge ring & preview range/AoE when holding a chargeable weapon!
    const drawEffChargeT =
      this.profile.bodyClass === 'thief'
        ? this.thiefDashMaxSec
        : this.profile.bodyClass === 'witch' && isMagicArchetype(weapon.archetype)
        ? WITCH_FLIGHT_CONFIG.maxFlightSec
        : weapon.chargeTime;
    if (this.isCharging && drawEffChargeT > 0) {
      const ratio = Math.min(1, this.chargeElapsed / drawEffChargeT);
      ctx.save();
      ctx.strokeStyle = ratio >= 1 ? '#f59e0b' : '#c026d3';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(sx, sy, cellPx * 0.66, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.stroke();
      // Preview target range / blast circle along aim vector
      if (weapon.chargeEffect === 'throw_distance') {
        const previewDist = weapon.range * (1 + ratio * 0.9);
        const tx = sx + Math.cos(this.player.angle) * previewDist * cellPx;
        const ty = sy + Math.sin(this.player.angle) * previewDist * cellPx;
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(tx, ty, Math.max(0.5, weapon.aoeRadius) * cellPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (weapon.chargeEffect === 'magic_power_area' || weapon.chargeEffect === 'beam_power') {
        const previewRange = weapon.range * (1 + ratio * 0.35);
        const previewW = Math.max(0.32, weapon.aoeRadius * (1 + ratio * 1.4) * 0.55) * 2 * cellPx;
        ctx.translate(sx, sy);
        ctx.rotate(this.player.angle);
        ctx.fillStyle = `rgba(192, 38, 211, ${0.12 + ratio * 0.16})`;
        ctx.fillRect(0, -previewW / 2, previewRange * cellPx, previewW);
      } else if (weapon.archetype === 'shield') {
        const spec = getShieldVariantSpec(weapon.variantIndex);
        const previewW = spec.width * (1 + ratio * 0.18) * cellPx;
        const previewD = spec.depth * (1 + ratio * 0.15) * cellPx;
        const bashPreview = Math.min(1.0, spec.maxBashDist * ratio) * cellPx;
        // Expanding aggro/taunt pulse ring while holding shield charge
        const heldSec = this.shieldChargeHoldSec;
        const holdRemainRatio = Math.max(0, 1 - heldSec / SHIELD_MAX_CHARGE_HOLD_SEC);
        const isLongHold = heldSec >= SHIELD_LONG_CHARGE_THRESHOLD_SEC;
        const isNearCap = heldSec >= SHIELD_MAX_CHARGE_HOLD_SEC - 2.0;
        const pulsePhase = (performance.now() * 0.0022) % 1;
        ctx.strokeStyle = isNearCap
          ? `rgba(239, 68, 68, ${0.58 * (1 - pulsePhase)})`
          : isLongHold
          ? `rgba(245, 158, 11, ${0.52 * (1 - pulsePhase)})`
          : `rgba(14, 165, 233, ${0.52 * (1 - pulsePhase)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, cellPx * (0.7 + pulsePhase * 2.8), 0, Math.PI * 2);
        ctx.stroke();

        // Outer remaining hold-time ring (max 10s, turns amber >=3s, red >=8s)
        ctx.strokeStyle = isNearCap ? '#ef4444' : isLongHold ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(
          sx,
          sy,
          cellPx * 0.84,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * holdRemainRatio
        );
        ctx.stroke();

        // Glowing frontal guard slab + bash travel preview
        ctx.translate(sx, sy);
        ctx.rotate(this.player.angle);
        if (bashPreview > 2) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(bashPreview, -previewW / 2, previewD, previewW);
          ctx.setLineDash([]);
        }
        ctx.fillStyle = isNearCap
          ? `rgba(239, 68, 68, ${0.24 + ratio * 0.22})`
          : isLongHold
          ? `rgba(245, 158, 11, ${0.22 + ratio * 0.2})`
          : `rgba(14, 165, 233, ${0.24 + ratio * 0.22})`;
        ctx.fillRect(0, -previewW / 2, previewD, previewW);
        ctx.strokeStyle = isNearCap ? '#dc2626' : isLongHold || ratio >= 1 ? '#f59e0b' : '#0284c7';
        ctx.lineWidth = 2.8;
        ctx.strokeRect(0, -previewW / 2, previewD, previewW);
        // Thick bright frontal guard face bar
        ctx.fillStyle = isNearCap ? '#fecaca' : ratio >= 1 ? '#fef08a' : '#e0f2fe';
        ctx.fillRect(previewD - 4, -previewW / 2, 4, previewW);
      }
      ctx.restore();
    }
  }

  private drawEnemyCone(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    originX: number,
    originY: number,
    cellPx: number
  ): void {
    if (this.phaseKind === 'defense' || e.coneRange <= 0 || e.coneRange >= 100) return;
    const sx = originX + e.x * cellPx;
    const sy = originY + e.y * cellPx;
    const r = e.coneRange * cellPx;
    const colors = getEnemyVisualColor(e);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, r, e.angle - e.coneHalfAngle, e.angle + e.coneHalfAngle);
    ctx.closePath();
    ctx.fillStyle = e.state === 'chase' ? colors.cone.replace(/0\.\d+\)/, '0.25)') : colors.cone;
    ctx.fill();
    ctx.strokeStyle = colors.stroke;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  private drawEnemyUnit(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    originX: number,
    originY: number,
    cellPx: number
  ): void {
    const sx = originX + e.x * cellPx;
    const sy = originY + e.y * cellPx;
    const colors = getEnemyVisualColor(e);
    const fill = e.hitFlash > 0 ? '#ef4444' : colors.fill;

    // Wall unit: BLACK (low height) vs BLUE (high height, 4x tougher) + 4 damage states (0% / 20% / 50% / 80%)
    if (e.role === 'wall') {
      const x0 = Math.round(sx - cellPx * 0.48);
      const y0 = Math.round(sy - cellPx * 0.48);
      const w = Math.round(cellPx * 0.96);
      const isHigh = e.wallHeight === 'high';
      const loss = 1 - Math.max(0, e.hp) / Math.max(1, e.maxHp);

      if (e.hitFlash > 0) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(x0, y0, w, w);
      } else if (isHigh) {
        // Blue High Wall (tall block shadow + deep blue cap)
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(x0, y0, w, w);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(x0 + 2, y0 + 2, w - 4, Math.max(4, Math.round(w * 0.62)));
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(x0 + 2, y0 + 2, w - 4, 3);
      } else {
        // Black Low Wall
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x0, y0, w, w);
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(x0 + 2, y0 + 2, w - 4, 3);
        ctx.fillStyle = 'rgba(15,23,42,0.35)';
        ctx.fillRect(x0 + 2, y0 + Math.floor(w / 2), w - 4, 2);
      }

      ctx.strokeStyle = isHigh ? '#172554' : '#020617';
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, w - 1);

      // 4-stage visual damage overlay: intact (<20%), 20%, 50%, 80%+
      if (loss >= 0.2) {
        ctx.strokeStyle = isHigh ? '#bfdbfe' : '#e2e8f0';
        ctx.lineWidth = loss >= 0.8 ? 2.2 : loss >= 0.5 ? 1.6 : 1.1;
        ctx.beginPath();
        // 20% crack
        ctx.moveTo(x0 + w * 0.25, y0 + w * 0.2);
        ctx.lineTo(x0 + w * 0.45, y0 + w * 0.48);
        ctx.lineTo(x0 + w * 0.32, y0 + w * 0.72);
        if (loss >= 0.5) {
          // 50% heavier branching cracks + corner chip
          ctx.moveTo(x0 + w * 0.45, y0 + w * 0.48);
          ctx.lineTo(x0 + w * 0.78, y0 + w * 0.34);
          ctx.moveTo(x0 + w * 0.72, y0 + w * 0.14);
          ctx.lineTo(x0 + w * 0.58, y0 + w * 0.65);
          ctx.lineTo(x0 + w * 0.82, y0 + w * 0.85);
        }
        if (loss >= 0.8) {
          // 80% critical fracture
          ctx.moveTo(x0 + w * 0.12, y0 + w * 0.55);
          ctx.lineTo(x0 + w * 0.88, y0 + w * 0.52);
          ctx.moveTo(x0 + w * 0.2, y0 + w * 0.85);
          ctx.lineTo(x0 + w * 0.65, y0 + w * 0.22);
        }
        ctx.stroke();

        // Missing edge notches on 50% & 80%
        if (loss >= 0.5) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(x0, y0, Math.round(w * 0.18), Math.round(w * 0.18));
        }
        if (loss >= 0.8) {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(x0 + Math.round(w * 0.76), y0 + Math.round(w * 0.76), Math.round(w * 0.24), Math.round(w * 0.24));
          ctx.fillRect(x0 + Math.round(w * 0.78), y0, Math.round(w * 0.22), Math.round(w * 0.2));
        }

        const ratio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(x0 + 3, y0 + w - 6, w - 6, 3.5);
        ctx.fillStyle = loss >= 0.8 ? '#ef4444' : loss >= 0.5 ? '#f59e0b' : '#22c55e';
        ctx.fillRect(x0 + 3, y0 + w - 6, (w - 6) * ratio, 3.5);
      }
      return;
    }

    ctx.save();
    // Air shadow offset
    if (e.currentLayer === 'air') {
      ctx.fillStyle = 'rgba(30, 58, 138, 0.18)';
      ctx.beginPath();
      ctx.ellipse(sx + 5, sy + 9, e.radius * cellPx * 0.8, e.radius * cellPx * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Slight transparency when burrowed & player is above ground
    if (e.currentLayer === 'underground' && this.player.layer === 'ground') {
      ctx.globalAlpha = e.discovered ? 0.88 : 0.45;
    }

    ctx.translate(sx, sy);
    ctx.rotate(e.angle);
    const r = e.radius * cellPx;

    ctx.fillStyle = fill;
    ctx.strokeStyle = colors.stroke;
    ctx.lineWidth = e.role === 'boss' ? 2.5 : 1.5;

    const spriteDef = this.config.visualStyle === 'pixel' ? ENEMY_PIXEL_SPRITES[e.role] : undefined;
    if (spriteDef) {
      const tintKey = e.hitFlash > 0 ? 'hit' : `${e.homeLayer}:${e.currentLayer}`;
      const palOv: Record<string, string> | undefined =
        e.hitFlash > 0
          ? { B: '#ef4444', D: '#ef4444', M: '#ef4444', R: '#ef4444' }
          : e.homeLayer === 'air'
          ? { K: '#1e3a8a', B: '#2563eb', D: '#1d4ed8' }
          : e.homeLayer === 'underground'
          ? e.currentLayer === 'ground' && e.state !== 'return'
            ? { K: '#713f12', B: '#eab308', D: '#ca8a04' }
            : { K: '#451a03', B: '#78350f', D: '#92400e' }
          : undefined;
      drawPixelSprite(ctx, spriteDef, 0, 0, Math.max(14, r * 2.15), 0, tintKey, palOv);
    } else if (e.role === 'normal') {
      // Pixel-ish rounded diamond/square body + directional nose
      ctx.fillRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
      ctx.strokeRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(r * 0.25, -r * 0.32, r * 0.25, r * 0.22);
      ctx.fillRect(r * 0.25, r * 0.10, r * 0.25, r * 0.22);
    } else if (e.role === 'gun') {
      // Square body + gun barrel pointer
      ctx.fillRect(-r * 0.7, -r * 0.65, r * 1.4, r * 1.3);
      ctx.strokeRect(-r * 0.7, -r * 0.65, r * 1.4, r * 1.3);
      ctx.fillStyle = colors.stroke;
      ctx.fillRect(r * 0.45, -r * 0.18, r * 0.82, r * 0.36);
    } else if (e.role === 'sword') {
      // Sleek body + forward blade
      ctx.beginPath();
      ctx.moveTo(r * 0.9, 0);
      ctx.lineTo(-r * 0.7, -r * 0.68);
      ctx.lineTo(-r * 0.7, r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(r * 0.4, -r * 0.1, r * 0.85, r * 0.2);
    } else if (e.role === 'shield') {
      // Heavy body + thick front shield plate
      ctx.fillRect(-r * 0.75, -r * 0.75, r * 1.4, r * 1.5);
      ctx.strokeRect(-r * 0.75, -r * 0.75, r * 1.4, r * 1.5);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(r * 0.55, -r * 0.9, r * 0.32, r * 1.8);
      ctx.strokeRect(r * 0.55, -r * 0.9, r * 0.32, r * 1.8);
    } else if (e.role === 'mid_boss') {
      ctx.fillRect(-r * 0.82, -r * 0.82, r * 1.64, r * 1.64);
      ctx.strokeRect(-r * 0.82, -r * 0.82, r * 1.64, r * 1.64);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(-r * 0.3, -r * 0.3, r * 0.6, r * 0.6);
    } else if (e.role === 'boss') {
      ctx.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
      ctx.strokeRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-r * 0.35, -r * 0.35, r * 0.7, r * 0.7);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(r * 0.42, -r * 0.42, r * 0.26, r * 0.24);
      ctx.fillRect(r * 0.42, r * 0.18, r * 0.26, r * 0.24);
    }

    // Draw breakable parts & weak points relative to enemy center & angle!
    if (e.parts && e.parts.length > 0) {
      for (const part of e.parts) {
        if (part.broken) continue;
        const px = part.offsetX * cellPx;
        const py = part.offsetY * cellPx;
        const pr = Math.max(5, part.radius * cellPx * 0.72);
        ctx.fillStyle = part.isWeakPoint ? '#fde047' : '#64748b';
        ctx.strokeStyle = part.isWeakPoint ? '#dc2626' : '#0f172a';
        ctx.lineWidth = part.isWeakPoint ? 2 : 1.2;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();

    // HP bar if damaged or Boss/Mid-Boss
    if (e.hp < e.maxHp || e.role === 'boss' || e.role === 'mid_boss') {
      const bw = Math.max(20, e.radius * cellPx * 2);
      const bh = e.role === 'boss' ? 5 : e.role === 'mid_boss' ? 4 : 3;
      const bx = sx - bw / 2;
      const by = sy - e.radius * cellPx - (e.role === 'boss' ? 14 : 10);
      const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
      ctx.fillStyle = 'rgba(15,23,42,0.75)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle =
        e.homeLayer === 'air'
          ? '#3b82f6'
          : e.role === 'boss'
          ? '#dc2626'
          : e.role === 'mid_boss'
          ? '#ea580c'
          : '#eab308';
      ctx.fillRect(bx, by, bw * ratio, bh);
    }

    // Subtle trait marker for special defense unit types (高速 / 狙撃 / 不動)
    if (e.unitLabel) {
      ctx.save();
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = e.knockbackResist ? '#334155' : e.isSniper ? '#dc2626' : '#d97706';
      ctx.fillText(e.unitLabel, sx, sy - e.radius * cellPx - 11);
      ctx.restore();
    }
  }

  private drawAmbushWarning(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    originX: number,
    originY: number,
    cellPx: number
  ): void {
    const cx = originX + (e.ambushCellX + 0.5) * cellPx;
    const cy = originY + (e.ambushCellY + 0.5) * cellPx;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.018);

    ctx.save();
    ctx.fillStyle = `rgba(220, 38, 38, ${0.14 + pulse * 0.18})`;
    ctx.fillRect(
      originX + e.ambushCellX * cellPx + 1,
      originY + e.ambushCellY * cellPx + 1,
      cellPx - 2,
      cellPx - 2
    );
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, cellPx * (0.34 + pulse * 0.09), 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', cx, cy - 3);

    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#7f1d1d';
    ctx.fillText(`${Math.max(0, e.ambushTimer).toFixed(1)}s`, cx, cy + 12);
    ctx.restore();
  }

  private getGrainPattern(regionId: number, grainColor: string): CanvasPattern | null {
    if (this.grainPatternCache.has(regionId)) {
      return this.grainPatternCache.get(regionId) || null;
    }
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const g = c.getContext('2d');
    if (!g) return null;
    g.fillStyle = grainColor;
    for (let i = 0; i < 42; i++) {
      const gx = (i * 19 + regionId * 7) % 48;
      const gy = (i * 31 + regionId * 13) % 48;
      g.fillRect(gx, gy, 2, 2);
    }
    const pat = this.ctx.createPattern(c, 'repeat');
    this.grainPatternCache.set(regionId, pat);
    return pat;
  }

  private drawBurrowMound(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    originX: number,
    originY: number,
    cellPx: number
  ): void {
    const cx = originX + e.x * cellPx;
    const cy = originY + e.y * cellPx;
    const t = performance.now() * 0.006 + e.id;
    const isTelegraph = e.burrowState === 'telegraphing';

    ctx.save();
    // Subtle dirt mound base
    ctx.fillStyle = isTelegraph ? 'rgba(146, 64, 14, 0.5)' : 'rgba(120, 72, 34, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, cellPx * (isTelegraph ? 0.38 : 0.27), cellPx * (isTelegraph ? 0.26 : 0.17), 0, 0, Math.PI * 2);
    ctx.fill();

    // Small surface pebble specks
    ctx.fillStyle = isTelegraph ? '#92400e' : 'rgba(92, 54, 24, 0.42)';
    ctx.fillRect(cx - 5, cy - 1, 2.5, 2.5);
    ctx.fillRect(cx + 3, cy + 2, 2, 2);
    ctx.fillRect(cx + 1, cy - 3, 2, 2);

    // Expanding ripple / telegraph ring
    if (isTelegraph) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.5);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, cellPx * (0.28 + pulse * 0.2), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', cx, cy - cellPx * 0.34);
    } else {
      const ripple = (t * 0.22) % 1;
      ctx.strokeStyle = `rgba(120, 72, 34, ${(1 - ripple) * 0.32})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, cellPx * (0.14 + ripple * 0.24), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSpreadsheetHeaders(
    ctx: CanvasRenderingContext2D,
    cssW: number,
    cssH: number,
    headerRowW: number,
    headerColH: number,
    originX: number,
    originY: number,
    cellPx: number,
    minCellX: number,
    maxCellX: number,
    minCellY: number,
    maxCellY: number,
    pCellX: number,
    pCellY: number
  ): void {
    // Column header strip
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, cssW, headerColH);
    ctx.fillRect(0, 0, headerRowW, cssH);

    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Column labels (A, B, C...)
    for (let x = minCellX; x <= maxCellX; x++) {
      const sx = originX + x * cellPx;
      if (sx + cellPx < headerRowW || sx > cssW) continue;
      if (x === pCellX) {
        ctx.fillStyle = '#dbeafe';
        ctx.fillRect(sx, 0, cellPx, headerColH);
        ctx.fillStyle = '#1d4ed8';
      } else {
        ctx.fillStyle = '#475569';
      }
      ctx.fillText(columnIndexToLabel(x), sx + cellPx / 2, headerColH / 2 + 0.5);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(sx) + 0.5, 0);
      ctx.lineTo(Math.round(sx) + 0.5, headerColH);
      ctx.stroke();
    }

    // Row labels (1, 2, 3...)
    for (let y = minCellY; y <= maxCellY; y++) {
      const sy = originY + y * cellPx;
      if (sy + cellPx < headerColH || sy > cssH) continue;
      if (y === pCellY) {
        ctx.fillStyle = '#dbeafe';
        ctx.fillRect(0, sy, headerRowW, cellPx);
        ctx.fillStyle = '#1d4ed8';
      } else {
        ctx.fillStyle = '#475569';
      }
      ctx.fillText(String(y + 1), headerRowW / 2, sy + cellPx / 2 + 0.5);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, Math.round(sy) + 0.5);
      ctx.lineTo(headerRowW, Math.round(sy) + 0.5);
      ctx.stroke();
    }

    // Corner cell
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, headerRowW, headerColH);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, headerColH + 0.5);
    ctx.lineTo(cssW, headerColH + 0.5);
    ctx.moveTo(headerRowW + 0.5, 0);
    ctx.lineTo(headerRowW + 0.5, cssH);
    ctx.stroke();
  }

  private renderMinimap(): void {
    const mc = this.minimapCanvas;
    if (!mc) return;
    const ctx = mc.getContext('2d');
    if (!ctx) return;

    const w = mc.width;
    const h = mc.height;
    const sx = w / MAP_SIZE;
    const sy = h / MAP_SIZE;

    const rPal = getRegionForStage(this.currentStageId).palette;
    ctx.fillStyle = rPal.floor;
    ctx.fillRect(0, 0, w, h);

    // Tunnels
    ctx.fillStyle = '#b45309';
    this.tunnelCells.forEach((k) => {
      const x = k % MAP_SIZE;
      const y = Math.floor(k / MAP_SIZE);
      ctx.fillRect(x * sx, y * sy, Math.max(1.2, sx), Math.max(1.2, sy));
    });

    // Enemies synced to color rules (stealth underground strictly HIDDEN!)
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      if (e.homeLayer === 'underground' && !e.discovered && !this.config.debugRevealStealth) {
        continue;
      }
      if (e.state === 'ambush_warning') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(e.ambushCellX * sx - 1, e.ambushCellY * sy - 1, 3, 3);
        continue;
      }
      if (e.role === 'wall') {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(e.wallGridX * sx, e.wallGridY * sy, Math.max(1, sx), Math.max(1, sy));
      } else if (e.role === 'boss') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(e.x * sx - 2.5, e.y * sy - 2.5, 5, 5);
      } else if (e.homeLayer === 'air') {
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(e.x * sx - 0.8, e.y * sy - 0.8, 2, 2);
      } else if (e.homeLayer === 'underground') {
        ctx.fillStyle = e.currentLayer === 'ground' && e.state !== 'return' ? '#eab308' : '#78350f';
        ctx.fillRect(e.x * sx - 1, e.y * sy - 1, 2.4, 2.4);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(e.x * sx - 0.6, e.y * sy - 0.6, 1.8, 1.8);
      }
    }

    // Player marker
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(this.player.x * sx - 2, this.player.y * sy - 2, 4, 4);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.strokeRect(this.player.x * sx - 2, this.player.y * sy - 2, 4, 4);

    // Subtle border
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }
}
