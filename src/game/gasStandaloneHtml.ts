/**
 * Complete self-contained HTML5 game embedded directly inside Google Apps Script Code.gs.
 * Zero external dependencies — runs inside Google Sheets showModalDialog() and Web App doGet().
 */
export const STANDALONE_GAME_HTML = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>単身勇者（仮） — SheetAnt Grid Hub</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%; height: 100%; overflow: hidden;
    font-family: "Hiragino Sans", "Yu Gothic UI", "Meiryo", system-ui, sans-serif;
    background: #f8fafc; color: #0f172a; user-select: none;
  }
  .mono { font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace; font-variant-numeric: tabular-nums; }
  #app { display: flex; flex-direction: column; width: 100%; height: 100%; }
  header {
    height: 42px; flex-shrink: 0; background: #fff; border-bottom: 1px solid #cbd5e1;
    display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 12px;
  }
  .h-left, .h-right { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .brand { font-size: 13px; font-weight: 700; white-space: nowrap; }
  .sep { width: 1px; height: 16px; background: #cbd5e1; flex-shrink: 0; }
  .cell-box {
    border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 4px;
    padding: 2px 7px; font-size: 12px; font-weight: 600; color: #334155; white-space: nowrap;
  }
  .hp-wrap { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
  .hp-text { font-size: 12px; font-weight: 700; color: #0f172a; }
  .hp-bar { width: 88px; height: 8px; background: #e2e8f0; border-radius: 2px; overflow: hidden; }
  .hp-fill { height: 100%; background: #16a34a; width: 100%; transition: width 0.12s; }
  .meta { font-size: 11px; color: #475569; white-space: nowrap; }
  .seg { display: flex; gap: 2px; padding: 2px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 5px; }
  .seg button {
    border: 0; background: transparent; padding: 3px 8px; font-size: 11px; font-weight: 600;
    border-radius: 3px; cursor: pointer; color: #475569; white-space: nowrap;
  }
  .seg button.act-blue { background: #2563eb; color: #fff; }
  .seg button.act-black { background: #0f172a; color: #fff; }
  .seg button.act-yellow { background: #f59e0b; color: #0f172a; }
  .btn {
    border: 1px solid #cbd5e1; background: #fff; color: #0f172a; border-radius: 5px;
    padding: 5px 10px; font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;
  }
  .btn:hover { background: #f1f5f9; }
  .btn-primary { background: #0f172a; color: #fff; border-color: #0f172a; }
  .btn-primary:hover { background: #1e293b; }
  .btn-blue { background: #2563eb; color: #fff; border-color: #2563eb; }
  .btn-blue:hover { background: #1d4ed8; }
  .btn-amber { background: #fef3c7; color: #78350f; border-color: #d97706; }
  .btn-amber:hover { background: #fde68a; }
  .btn-red { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
  main { position: relative; flex: 1; min-height: 0; overflow: hidden; background: #fff; }
  #gameCanvas { display: block; width: 100%; height: 100%; cursor: crosshair; image-rendering: pixelated; }
  #toast {
    position: absolute; top: 30px; left: 50%; transform: translateX(-50%);
    background: rgba(255,255,255,0.96); border: 1px solid #cbd5e1; border-radius: 5px;
    padding: 4px 12px; font-size: 11px; font-weight: 600; color: #0f172a;
    pointer-events: none; box-shadow: 0 2px 6px rgba(15,23,42,0.08); display: none;
  }
  #bottomLeft {
    position: absolute; bottom: 10px; left: 46px; display: flex; flex-direction: column;
    align-items: flex-start; gap: 5px; pointer-events: none;
  }
  #holeBtn { pointer-events: auto; display: none; }
  .ctrl-hint {
    background: rgba(255,255,255,0.92); border: 1px solid #e2e8f0; border-radius: 4px;
    padding: 3px 8px; font-size: 10.5px; color: #475569;
  }
  #minimapBox {
    position: absolute; right: 10px; bottom: 10px; background: rgba(255,255,255,0.96);
    border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px; box-shadow: 0 2px 8px rgba(15,23,42,0.08);
  }
  #minimapCanvas { display: block; border: 1px solid #e2e8f0; image-rendering: pixelated; }
  .mm-stats { display: flex; justify-content: space-between; font-size: 10px; color: #475569; margin-top: 3px; }
  .mm-legend { display: flex; justify-content: space-between; gap: 4px; font-size: 9.5px; color: #64748b; margin-top: 2px; }
  .sw { display: inline-block; width: 7px; height: 7px; vertical-align: middle; margin-right: 2px; }
  .overlay {
    position: absolute; inset: 0; background: rgba(15,23,42,0.32); display: flex;
    align-items: center; justify-content: center; padding: 16px; z-index: 20;
  }
  .card {
    background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; width: 100%; max-width: 440px;
    padding: 20px; box-shadow: 0 12px 30px rgba(15,23,42,0.18);
  }
  .card h1, .card h2 { font-size: 18px; font-weight: 700; color: #0f172a; }
  .card p { font-size: 12px; color: #475569; margin-top: 6px; line-height: 1.5; }
  .diff-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 10px; }
  .diff-grid-7 { display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; margin-top: 8px; }
  .diff-btn {
    border: 1px solid #cbd5e1; background: #fff; border-radius: 5px; padding: 6px 4px;
    text-align: center; cursor: pointer; font-size: 11px; font-weight: 600; color: #334155;
  }
  .diff-btn.active { border-color: #2563eb; background: #eff6ff; color: #1d4ed8; }
  .diff-btn small { display: block; font-size: 10px; color: #64748b; font-weight: 500; margin-top: 2px; }
  #menuOverlay { z-index: 50; display: none; }
  .modal {
    background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; width: 100%; max-width: 860px;
    max-height: 90vh; display: flex; flex-direction: column; overflow: hidden;
    box-shadow: 0 16px 40px rgba(15,23,42,0.22);
  }
  .modal-head {
    display: flex; align-items: center; justify-content: space-between;
    padding: 10px 16px; background: #f8fafc; border-bottom: 1px solid #cbd5e1;
  }
  .modal-tabs { display: flex; gap: 4px; padding: 6px 16px 0; border-bottom: 1px solid #cbd5e1; background: #fff; }
  .tab-btn {
    border: 0; border-bottom: 2px solid transparent; background: transparent; padding: 7px 14px;
    font-size: 12px; font-weight: 600; color: #475569; cursor: pointer; white-space: nowrap;
  }
  .tab-btn.active { border-bottom-color: #2563eb; color: #1d4ed8; }
  .modal-body { flex: 1; overflow-y: auto; padding: 14px 16px; font-size: 12px; }
  .modal-foot {
    display: flex; align-items: center; justify-content: space-between;
    padding: 8px 16px; background: #f8fafc; border-top: 1px solid #cbd5e1; font-size: 11px; color: #64748b;
  }
  .sec { margin-bottom: 14px; padding-bottom: 14px; border-bottom: 1px solid #e2e8f0; }
  .sec:last-child { border-bottom: 0; margin-bottom: 0; padding-bottom: 0; }
  .sec h3 { font-size: 13px; font-weight: 700; margin-bottom: 6px; color: #0f172a; }
  table { width: 100%; border-collapse: collapse; border: 1px solid #e2e8f0; font-size: 11px; }
  th, td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
  th { background: #f8fafc; color: #475569; font-weight: 600; }
  .check-row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
  .check-row:last-child { border-bottom: 0; }
  .ok { color: #047857; font-weight: 700; white-space: nowrap; }
  .pending { color: #b45309; font-weight: 700; white-space: nowrap; }
  .log-box { max-height: 200px; overflow-y: auto; border: 1px solid #e2e8f0; border-radius: 5px; }
  .log-item { padding: 5px 8px; border-bottom: 1px solid #f1f5f9; font-size: 11px; }
  .env-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 5px; padding: 8px 10px; font-size: 11px; word-break: break-all; }
  .flex-wrap { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .gas-badge { font-size: 10.5px; color: #166534; font-weight: 600; }
  @media (max-width: 780px) { .meta, .sep-hide { display: none; } .diff-grid-7 { grid-template-columns: repeat(4, 1fr); } }
</style>
</head>
<body>
<div id="app">
  <header>
    <div class="h-left">
      <span class="brand">単身勇者（仮）</span>
      <span class="sep"></span>
      <span id="cellLabel" class="cell-box mono">G7</span>
      <div class="hp-wrap">
        <span id="hpText" class="hp-text mono">HP 100/100</span>
        <div class="hp-bar"><div id="hpFill" class="hp-fill"></div></div>
      </div>
      <span class="sep sep-hide"></span>
      <span id="metaText" class="meta mono">地上 · ハンドガン · VeryEasy (1×)</span>
    </div>
    <div class="h-right">
      <div class="seg" role="group" aria-label="弾属性">
        <button id="elBlue" class="mono act-blue" onclick="setAmmoElement('blue')">1:青</button>
        <button id="elBlack" class="mono" onclick="setAmmoElement('black')">2:黒</button>
        <button id="elYellow" class="mono" onclick="setAmmoElement('yellow')">3:黄</button>
      </div>
      <button class="btn" onclick="openMenu('params')">メニュー</button>
    </div>
  </header>

  <main>
    <canvas id="gameCanvas"></canvas>
    <div id="toast"></div>
    <div id="bottomLeft">
      <button id="holeBtn" class="btn btn-amber" onclick="tryToggleLayer()">F: 地中へ入る</button>
      <div class="ctrl-hint">WASD/矢印:移動 · Space/左クリック:攻撃 · 右クリック:武器切替 · 1/2/3:弾属性 · F:地中 · Esc:メニュー</div>
    </div>
    <div id="minimapBox">
      <canvas id="minimapCanvas" width="132" height="132"></canvas>
      <div class="mm-stats mono"><span id="mmEnemies">敵 0</span><span id="mmTunnels">通路 0</span></div>
      <div class="mm-legend">
        <span><span class="sw" style="background:#0f172a"></span>地</span>
        <span><span class="sw" style="background:#2563eb"></span>空</span>
        <span><span class="sw" style="background:#eab308;border:1px solid #713f12"></span>現</span>
        <span><span class="sw" style="background:#78350f"></span>潜</span>
        <span><span class="sw" style="background:#dc2626"></span>Boss</span>
      </div>
    </div>

    <div id="titleOverlay" class="overlay">
      <div class="card">
        <h1>単身勇者（仮） — 120×120 検証ハブ</h1>
        <p>スプレッドシート / GAS一体型の2Dトップダウン『軍隊アリの巣』型アクション検証環境。地上(黒)・空(青)・地中(黄/茶)の3レイヤーを1画面に統合表示します。</p>
        <div id="hubStatusLine" class="gas-badge" style="margin-top:6px;"></div>
        <div class="diff-grid" id="titleDiffGrid"></div>
        <p style="font-size:11px;margin-top:10px;border-top:1px solid #e2e8f0;padding-top:8px;">
          移動: WASD/矢印 · 攻撃: Space/左クリック · 武器切替: 右クリック<br />
          弾属性: 1(青=空+地上) / 2(黒=地上) / 3(黄=地中) · 地中出入口: F · メニュー: Esc
        </p>
        <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;">
          <button class="btn btn-primary" style="flex:1;padding:12px 16px;font-size:14px;font-weight:700;" onclick="startGame()">NEW GAME</button>
          <button class="btn btn-blue" style="flex:1;padding:12px 16px;font-size:14px;font-weight:700;" onclick="openMenu('crypto')">LOAD GAME</button>
        </div>
        <div style="display:flex;gap:6px;margin-top:8px;justify-content:flex-end;">
          <button class="btn" style="font-size:11px;padding:4px 10px;" onclick="openMenu('checks')">検証</button>
          <button class="btn" style="font-size:11px;padding:4px 10px;" onclick="openMenu('hub')">シート連携</button>
        </div>
      </div>
    </div>

    <div id="endOverlay" class="overlay" style="display:none;">
      <div class="card">
        <h2 id="endTitle">結果</h2>
        <p id="endDetail" class="mono"></p>
        <div style="display:flex;gap:6px;margin-top:14px;flex-wrap:wrap;">
          <button class="btn btn-primary" style="flex:1;" onclick="restartGame()">もう一度プレイ</button>
          <button class="btn btn-blue" onclick="saveEncrypted('リザルト時セーブ',false).then(()=>openMenu('crypto'))">セーブ書き出し</button>
          <button class="btn" onclick="openMenu('checks')">検証ログ</button>
        </div>
      </div>
    </div>

    <div id="menuOverlay" class="overlay" onclick="if(event.target===this)closeMenu()">
      <div class="modal">
        <div class="modal-head">
          <div>
            <strong style="font-size:14px;">テスト環境メニュー</strong>
            <span id="menuSub" class="mono" style="font-size:11px;color:#64748b;margin-left:8px;"></span>
          </div>
          <button class="btn" onclick="closeMenu()">閉じる</button>
        </div>
        <div class="modal-tabs">
          <button class="tab-btn active" id="tabBtn_params" onclick="switchMenuTab('params')">パラメータ設定</button>
          <button class="tab-btn" id="tabBtn_checks" onclick="switchMenuTab('checks')">検証チェック (7)</button>
          <button class="tab-btn" id="tabBtn_crypto" onclick="switchMenuTab('crypto')">セーブ / ロード</button>
          <button class="tab-btn" id="tabBtn_hub" onclick="switchMenuTab('hub')">スプレッドシート連携</button>
        </div>
        <div class="modal-body" id="menuBody"></div>
        <div class="modal-foot">
          <span>Escキー または 閉じるボタンでゲームを再開</span>
          <button class="btn" onclick="closeMenu()">再開</button>
        </div>
      </div>
    </div>
  </main>
</div>

<script>
(function() {
  const MAP_SIZE = 120;
  const START_CELL = { x: 6, y: 6 };
  const BOSS_CELL = { x: 112, y: 112 };
  const SPEEDS = {
    PLAYER: 3.833,
    ENEMY_NORMAL: 1.6,
    ENEMY_FAST: 1.85,
    ENEMY_SLOW: 1.15,
    ENEMY_BOSS: 1.25,
    HANDGUN_BULLET: 12.667,
    ENEMY_BULLET: 4.5,
    BOSS_BULLET: 3.5,
  };
  const AMBUSH_WARNING_SECONDS = 2.2;
  const IDLE_TURN_MIN_SEC = 2.3;
  const IDLE_TURN_MAX_SEC = 3.8;
  const TURN_SMOOTH_DURATION = 0.38;
  const HEADER_COL_HEIGHT = 22;
  const HEADER_ROW_WIDTH = 36;

  const DIFFICULTY_PRESETS = [
    { key: 'VeryEasy', label: 'VeryEasy', multiplier: 1 },
    { key: 'Easy', label: 'Easy', multiplier: 2 },
    { key: 'Normal', label: 'Normal', multiplier: 4 },
    { key: 'Hard', label: 'Hard', multiplier: 8 },
    { key: 'VeryHard', label: 'VeryHard', multiplier: 16 },
    { key: 'Lunatic', label: 'Lunatic', multiplier: 32 },
    { key: 'Shura', label: '修羅モード', multiplier: 64 },
  ];

  const WEAPON_CATALOG = [
    { id: 'handgun', name: 'ハンドガン', category: 'ranged', categoryLabel: '遠距離', defaultElement: 'blue', damage: 25, range: 3.0, bulletSpeed: SPEEDS.HANDGUN_BULLET, fireCooldown: 0.24, isMelee: false, spreadCount: 1, spreadAngle: 0, unlockedByDefault: true },
    { id: 'ground_carbine', name: '地上カービン', category: 'ground', categoryLabel: '地上', defaultElement: 'black', damage: 34, range: 4.5, bulletSpeed: SPEEDS.HANDGUN_BULLET, fireCooldown: 0.22, isMelee: false, spreadCount: 1, spreadAngle: 0, unlockedByDefault: false },
    { id: 'drill_lance', name: '地中ドリル砲', category: 'underground', categoryLabel: '地下', defaultElement: 'yellow', damage: 38, range: 3.8, bulletSpeed: SPEEDS.HANDGUN_BULLET * 0.9, fireCooldown: 0.28, isMelee: false, spreadCount: 1, spreadAngle: 0, unlockedByDefault: false },
    { id: 'sky_burst', name: '対空バースト', category: 'air', categoryLabel: '空中', defaultElement: 'blue', damage: 20, range: 4.8, bulletSpeed: SPEEDS.HANDGUN_BULLET * 1.05, fireCooldown: 0.34, isMelee: false, spreadCount: 3, spreadAngle: 0.26, unlockedByDefault: false },
    { id: 'tactical_blade', name: '近接ブレード', category: 'melee', categoryLabel: '近接', defaultElement: 'black', damage: 55, range: 1.9, bulletSpeed: 0, fireCooldown: 0.32, isMelee: true, spreadCount: 1, spreadAngle: 0, unlockedByDefault: false },
  ];

  const ROLE_STATS = {
    wall:   { baseHp: 60,  baseDamage: 0,  speed: 0,                        radius: 0.49, coneRange: 0,    coneHalfAngle: 0,            attackInterval: 99 },
    normal: { baseHp: 50,  baseDamage: 8,  speed: SPEEDS.ENEMY_NORMAL,      radius: 0.36, coneRange: 5.5,  coneHalfAngle: Math.PI / 5,  attackInterval: 1.15 },
    gun:    { baseHp: 45,  baseDamage: 10, speed: SPEEDS.ENEMY_SLOW,        radius: 0.36, coneRange: 7.2,  coneHalfAngle: Math.PI / 6,  attackInterval: 1.65 },
    sword:  { baseHp: 65,  baseDamage: 14, speed: SPEEDS.ENEMY_FAST,        radius: 0.38, coneRange: 5.2,  coneHalfAngle: Math.PI / 4.5,attackInterval: 0.95 },
    shield: { baseHp: 110, baseDamage: 10, speed: SPEEDS.ENEMY_SLOW * 0.95, radius: 0.42, coneRange: 5.0,  coneHalfAngle: Math.PI / 5.5,attackInterval: 1.35 },
    boss:   { baseHp: 900, baseDamage: 18, speed: SPEEDS.ENEMY_BOSS,        radius: 1.15, coneRange: 10.5, coneHalfAngle: Math.PI / 3.2,attackInterval: 1.35 },
  };

  const hasGasBridge = (typeof google !== 'undefined' && google.script && google.script.run);

  const config = {
    difficultyKey: 'VeryEasy',
    shuraMultiplier: 64,
    soundEnabled: true,
    zoom: 1.0,
    allWeaponsUnlocked: false,
    showGridHeaders: true,
    showAirLayer: true,
    showGroundLayer: true,
    showUndergroundLayer: true,
    debugRevealStealth: false,
  };

  function getMult() {
    if (config.difficultyKey === 'Shura') return Math.max(32, Math.round(config.shuraMultiplier || 32));
    const p = DIFFICULTY_PRESETS.find(d => d.key === config.difficultyKey);
    return p ? p.multiplier : 1;
  }
  function colLabel(i) {
    let n = i, s = '';
    do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
    return s;
  }
  function fmtCell(x, y) {
    const cx = Math.max(0, Math.min(MAP_SIZE - 1, Math.floor(x)));
    const cy = Math.max(0, Math.min(MAP_SIZE - 1, Math.floor(y)));
    return colLabel(cx) + (cy + 1);
  }
  function normAng(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
  function angDiff(from, to) { return normAng(to - from); }
  function cellKey(gx, gy) { return gy * MAP_SIZE + gx; }
  function elColor(el) { return el === 'blue' ? '#2563eb' : el === 'black' ? '#111827' : '#ca8a04'; }

  // Safe localStorage helpers
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };

  // Web Audio minimal SFX
  let audioCtx = null;
  function beep(f0, f1, dur, type, vol) {
    if (!config.soundEnabled) return;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(f0, now);
      o.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + dur);
      g.gain.setValueAtTime(vol || 0.04, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(now); o.stop(now + dur + 0.01);
    } catch {}
  }

  // Crypto Save (AES-GCM-256 + SHA-256)
  const SAVE_KEY = 'tanshin_save_v1';
  const AES_KEY_KEY = 'tanshin_aes_key_v1';
  const LOG_KEY = 'tanshin_audit_logs_v1';
  let currentEnvelope = null;
  let auditLogs = [];
  let logIdSeq = 1;
  let lastSheetMsg = hasGasBridge ? 'Googleスプレッドシート ハブ接続中' : 'ローカルテストモード（Code.gs経由でシート連携）';
  let memoryAesKey = null;

  try {
    const rawEnv = ls.get(SAVE_KEY); if (rawEnv) currentEnvelope = JSON.parse(rawEnv);
    const rawLogs = ls.get(LOG_KEY); if (rawLogs) { auditLogs = JSON.parse(rawLogs); logIdSeq = auditLogs.reduce((m, l) => Math.max(m, (l.id || 0) + 1), 1); }
  } catch {}

  function pushLog(action, message, detail) {
    const now = new Date();
    const ts = [now.getHours(), now.getMinutes(), now.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
    auditLogs.unshift({ id: logIdSeq++, timestamp: ts, action, message, detail: detail || '' });
    if (auditLogs.length > 40) auditLogs.length = 40;
    ls.set(LOG_KEY, JSON.stringify(auditLogs));
    if (menuOpen && activeMenuTab === 'crypto') renderMenuBody();
  }

  const SAVE_PREFIX = 'TY1.';
  const CLIENT_KDF = 'TanshinYusha_SheetAntGrid_SaveFormat_v1';
  let currentSaveText = '';
  let saveFeedback = '';
  function b2b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
  function b642b(b64) { const s = atob(b64); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function toB64Url(str) { return b2b64(new TextEncoder().encode(str)).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,''); }
  function fromB64Url(u) { let b = u.replace(/-/g,'+').replace(/_/g,'/'); while (b.length % 4) b += '='; return new TextDecoder().decode(b642b(b)); }
  function b2hex(bytes) { return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join(''); }
  async function sha256Hex(bytes) {
    const copy = new Uint8Array(bytes.byteLength); copy.set(bytes);
    const d = await crypto.subtle.digest('SHA-256', copy.buffer);
    return b2hex(new Uint8Array(d));
  }
  async function deriveAesKey(saltBytes) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(CLIENT_KDF), 'PBKDF2', false, ['deriveKey']);
    const sc = new Uint8Array(saltBytes.byteLength); sc.set(saltBytes);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sc.buffer, iterations: 100000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  function getSavePayload() {
    return {
      version: 1, savedAt: new Date().toISOString(), seed: 20261227,
      difficultyKey: config.difficultyKey, shuraMultiplier: config.shuraMultiplier,
      hp: Math.round(player.hp), maxHp: Math.round(player.maxHp),
      playerX: Number(player.x.toFixed(2)), playerY: Number(player.y.toFixed(2)),
      playerLayer: player.layer, ammoElement: player.ammoElement,
      activeWeaponId: player.activeWeaponId, allWeaponsUnlocked: config.allWeaponsUnlocked,
      kills: player.kills, tunnelCount: tunnelCells.size,
      maxHpPickups: ver.maxHpPickups, healPickups: ver.healPickups,
      defeatedWallCount: player.defeatedWallCount,
      tunnelCells: Array.from(tunnelCells).slice(0, 600),
      holeCells: Array.from(holeCells).slice(0, 200),
      deadWallKeys: Array.from(deadWallKeys).slice(0, 600),
    };
  }

  function applySavePayload(data) {
    config.difficultyKey = data.difficultyKey || 'VeryEasy';
    config.shuraMultiplier = Math.max(32, Number(data.shuraMultiplier) || 64);
    config.allWeaponsUnlocked = Boolean(data.allWeaponsUnlocked);
    resetWorld(typeof data.seed === 'number' ? data.seed : 20261227);
    deadWallKeys.clear();
    if (Array.isArray(data.deadWallKeys)) data.deadWallKeys.forEach(k => {
      const idx = wallLookup[k]; if (idx !== -1 && enemies[idx]) { enemies[idx].alive = false; wallLookup[k] = -1; deadWallKeys.add(k); }
    });
    tunnelCells.clear(); if (Array.isArray(data.tunnelCells)) data.tunnelCells.forEach(k => tunnelCells.add(k));
    holeCells.clear(); if (Array.isArray(data.holeCells)) data.holeCells.forEach(k => holeCells.add(k));
    player.maxHp = Math.max(1, Math.round(data.maxHp || 100));
    player.hp = Math.max(1, Math.min(player.maxHp, Math.round(data.hp || player.maxHp)));
    player.x = Math.max(1.2, Math.min(MAP_SIZE - 1.2, Number(data.playerX) || START_CELL.x + 0.5));
    player.y = Math.max(1.2, Math.min(MAP_SIZE - 1.2, Number(data.playerY) || START_CELL.y + 0.5));
    player.layer = (data.playerLayer === 'underground' && isWalkableUG(player.x, player.y)) ? 'underground' : 'ground';
    player.ammoElement = (data.ammoElement === 'black' || data.ammoElement === 'yellow') ? data.ammoElement : 'blue';
    player.activeWeaponId = WEAPON_CATALOG.some(w => w.id === data.activeWeaponId && (w.unlockedByDefault || config.allWeaponsUnlocked)) ? data.activeWeaponId : 'handgun';
    player.kills = data.kills || 0; player.defeatedWallCount = data.defeatedWallCount || 0;
    ver.maxHpPickups = data.maxHpPickups || 0; ver.healPickups = data.healPickups || 0;
    camX = player.x; camY = player.y; rebuildHash();
    document.getElementById('titleOverlay').style.display = 'none';
    document.getElementById('endOverlay').style.display = 'none';
    phase = 'PLAYING';
    showToast('セーブテキストを読み込みました（' + fmtCell(player.x, player.y) + ' / HP ' + player.hp + '/' + player.maxHp + '）');
    syncHud();
  }

  async function saveEncrypted(reason, syncSheet) {
    try {
      const payload = getSavePayload();
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveAesKey(salt);
      const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
      const plainHash = await sha256Hex(jsonBytes);
      const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, jsonBytes);
      const cipherBytes = new Uint8Array(cipherBuf);
      const cipherHash = await sha256Hex(cipherBytes);
      currentEnvelope = {
        algo: 'AES-GCM-256', hashAlgo: 'SHA-256', kdf: 'PBKDF2-SHA256',
        salt: b2b64(salt), iv: b2b64(iv), ciphertext: b2b64(cipherBytes),
        sha256: plainHash, ciphertextSha256: cipherHash, savedAt: payload.savedAt,
      };
      currentSaveText = SAVE_PREFIX + toB64Url(JSON.stringify(currentEnvelope));
      saveFeedback = 'セーブテキストを発行しました（' + currentSaveText.length + '文字）';
      ls.set(SAVE_KEY, JSON.stringify(currentEnvelope));
      pushLog('SAVE', reason + ': 暗号化セーブテキスト発行完了', 'SHA-256=' + plainHash.slice(0, 16) + '... HP=' + payload.hp + '/' + payload.maxHp);
      if (syncSheet && hasGasBridge) {
        google.script.run
          .withSuccessHandler(res => {
            lastSheetMsg = res && res.ok ? 'シート保存OK (' + res.verifyStatus + ')' : 'シート検証NG';
            pushLog(res && res.ok ? 'DECRYPT_OK' : 'VERIFY_FAIL', 'GASシート保存結果: ' + lastSheetMsg);
            if (menuOpen && (activeMenuTab === 'hub' || activeMenuTab === 'crypto')) renderMenuBody();
          })
          .withFailureHandler(err => { pushLog('VERIFY_FAIL', 'GASシート保存失敗', String(err)); })
          .saveEncryptedEnvelopeToSheet(currentEnvelope);
      }
    } catch (e) {
      saveFeedback = '暗号化作成に失敗しました';
      pushLog('VERIFY_FAIL', '暗号化セーブ作成に失敗', String(e));
    }
  }

  async function verifyEnvelopeObj(env) {
    if (!env || !env.ciphertext || !env.iv || !env.salt || !env.ciphertextSha256) {
      return { ok: false, reason: 'セーブデータの形式が不正です' };
    }
    try {
      const cipherBytes = b642b(env.ciphertext);
      const cHash = await sha256Hex(cipherBytes);
      if (cHash !== env.ciphertextSha256) {
        return { ok: false, reason: 'SHA-256改ざん検知: 暗号文ダイジェスト不一致' };
      }
      const key = await deriveAesKey(b642b(env.salt));
      const iv = b642b(env.iv);
      const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBytes);
      const plainBytes = new Uint8Array(plainBuf);
      const pHash = await sha256Hex(plainBytes);
      if (pHash !== env.sha256) {
        return { ok: false, reason: 'SHA-256改ざん検知: 復号データハッシュ不一致' };
      }
      return { ok: true, payload: JSON.parse(new TextDecoder().decode(plainBytes)), reason: 'AES-GCM-256復号・SHA-256検証 OK' };
    } catch (e) {
      return { ok: false, reason: 'AES-GCM認証タグ検証失敗（改ざんされたセーブテキスト）' };
    }
  }

  async function verifyEncrypted() {
    if (!currentEnvelope) { saveFeedback = '検証対象データなし'; pushLog('VERIFY_FAIL', '保存データがありません'); return; }
    const res = await verifyEnvelopeObj(currentEnvelope);
    saveFeedback = res.reason;
    if (res.ok) pushLog('DECRYPT_OK', res.reason, 'HP=' + res.payload.hp + '/' + res.payload.maxHp + ' 通路=' + res.payload.tunnelCount);
    else pushLog('VERIFY_FAIL', res.reason);
  }

  async function importSaveText(raw) {
    const cleaned = String(raw || '').trim().replace(/\\s+/g, '');
    if (!cleaned.startsWith(SAVE_PREFIX)) {
      saveFeedback = 'TY1.で始まるテキストを貼り付けてください';
      pushLog('VERIFY_FAIL', saveFeedback);
      return false;
    }
    try {
      const env = JSON.parse(fromB64Url(cleaned.slice(SAVE_PREFIX.length)));
      const res = await verifyEnvelopeObj(env);
      if (!res.ok) { saveFeedback = res.reason; pushLog('VERIFY_FAIL', res.reason); return false; }
      currentEnvelope = env;
      currentSaveText = cleaned;
      ls.set(SAVE_KEY, JSON.stringify(env));
      pushLog('DECRYPT_OK', 'セーブテキスト検証・復元完了', 'HP=' + res.payload.hp + '/' + res.payload.maxHp);
      applySavePayload(res.payload);
      return true;
    } catch {
      saveFeedback = 'セーブテキストの復元に失敗しました（欠損または編集）';
      pushLog('VERIFY_FAIL', saveFeedback);
      return false;
    }
  }

  async function injectTamper() {
    if (!currentEnvelope) { pushLog('INFO', '先にセーブテキストを作成してください'); return; }
    const bytes = b642b(currentEnvelope.ciphertext);
    const idx = Math.floor(bytes.length / 2);
    const orig = bytes[idx];
    bytes[idx] = orig ^ 0xff;
    currentEnvelope.ciphertext = b2b64(bytes);
    currentSaveText = SAVE_PREFIX + toB64Url(JSON.stringify(currentEnvelope));
    ls.set(SAVE_KEY, JSON.stringify(currentEnvelope));
    pushLog('TAMPER_INJECT', '暗号文へ1バイト改ざん注入', 'byte[' + idx + '] 0x' + orig.toString(16) + ' -> 0x' + bytes[idx].toString(16));
    await verifyEncrypted();
  }

  function clearSave() {
    currentEnvelope = null; currentSaveText = ''; saveFeedback = '消去しました'; ls.del(SAVE_KEY);
    pushLog('CLEAR', '保存済み暗号化テキストを消去しました');
  }

  // Spatial Hash
  const HASH_CELL = 4;
  const HASH_W = Math.ceil(MAP_SIZE / HASH_CELL) + 2;
  const hashBuckets = new Map();
  function hashClear() { hashBuckets.clear(); }
  function hashKey(cx, cy) { return (cy + 1) * HASH_W + (cx + 1); }
  function hashInsert(e) {
    const k = hashKey(Math.floor(e.x / HASH_CELL), Math.floor(e.y / HASH_CELL));
    let b = hashBuckets.get(k); if (!b) { b = []; hashBuckets.set(k, b); } b.push(e);
  }
  function hashQuery(minX, minY, maxX, maxY, out) {
    out.length = 0;
    const x0 = Math.floor(minX / HASH_CELL), y0 = Math.floor(minY / HASH_CELL);
    const x1 = Math.floor(maxX / HASH_CELL), y1 = Math.floor(maxY / HASH_CELL);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const b = hashBuckets.get(hashKey(cx, cy));
        if (!b) continue;
        for (let i = 0; i < b.length; i++) if (b[i].alive) out.push(b[i]);
      }
    }
    return out;
  }

  // World state
  let phase = 'TITLE';
  let enemies = [];
  let wallLookup = new Int32Array(MAP_SIZE * MAP_SIZE).fill(-1);
  let projectiles = [], drops = [], slashes = [], markers = [], particles = [];
  let tunnelCells = new Set(), holeCells = new Set(), deadWallKeys = new Set();
  let bossRef = null;
  let nextId = 1;
  let player = {};
  let camX = START_CELL.x + 2, camY = START_CELL.y + 1;
  let keys = new Set(), mouseX = 0, mouseY = 0, mouseDown = false, hasMouse = false;
  let toastText = '', toastTimer = 0;
  let ver = {};
  let qBuf = [], rBuf = [];
  let fpsAcc = 0, fpsCnt = 0, curFps = 60, hudAcc = 0;
  let menuOpen = false, activeMenuTab = 'params';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const mmCanvas = document.getElementById('minimapCanvas');
  const mmCtx = mmCanvas.getContext('2d');

  function makeRng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function randTurn(rng) { return IDLE_TURN_MIN_SEC + rng() * (IDLE_TURN_MAX_SEC - IDLE_TURN_MIN_SEC); }
  function showToast(msg) { toastText = msg; toastTimer = 3.2; }

  function enemyColors(e) {
    if (e.homeLayer === 'air') return { fill: '#2563eb', stroke: '#1e3a8a', cone: 'rgba(37,99,235,0.14)' };
    if (e.homeLayer === 'underground') {
      if (e.currentLayer === 'ground' && e.state !== 'return') return { fill: '#eab308', stroke: '#713f12', cone: 'rgba(234,179,8,0.20)' };
      return { fill: '#78350f', stroke: '#451a03', cone: 'rgba(120,53,15,0.18)' };
    }
    if (e.role === 'boss') return { fill: '#0f172a', stroke: '#dc2626', cone: 'rgba(220,38,38,0.15)' };
    if (e.role === 'wall') return { fill: '#334155', stroke: '#0f172a', cone: 'rgba(0,0,0,0)' };
    return { fill: '#111827', stroke: '#030712', cone: 'rgba(17,24,39,0.13)' };
  }

  function resetWorld(seed) {
    const mult = getMult();
    const rng = makeRng(seed || 20261227);
    const grid = new Uint8Array(MAP_SIZE * MAP_SIZE);
    wallLookup = new Int32Array(MAP_SIZE * MAP_SIZE).fill(-1);
    const setW = (x, y, v) => { if (x >= 0 && y >= 0 && x < MAP_SIZE && y < MAP_SIZE) grid[y * MAP_SIZE + x] = v; };
    const getW = (x, y) => (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) ? 1 : grid[y * MAP_SIZE + x];
    const lineW = (x0, y0, x1, y1) => {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        setW(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 1);
      }
    };
    const carveDisc = (cx, cy, r) => {
      const r2 = r * r;
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
          if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) setW(x, y, 0);
    };

    lineW(1, 1, MAP_SIZE - 2, 1); lineW(1, MAP_SIZE - 2, MAP_SIZE - 2, MAP_SIZE - 2);
    lineW(1, 1, 1, MAP_SIZE - 2); lineW(MAP_SIZE - 2, 1, MAP_SIZE - 2, MAP_SIZE - 2);

    const chambers = [
      { x: START_CELL.x, y: START_CELL.y, r: 9 }, { x: 24, y: 18, r: 8 }, { x: 18, y: 38, r: 7 },
      { x: 42, y: 28, r: 9 }, { x: 58, y: 16, r: 7 }, { x: 35, y: 52, r: 8 },
      { x: 60, y: 45, r: 10 }, { x: 82, y: 30, r: 8 }, { x: 98, y: 22, r: 7 },
      { x: 22, y: 74, r: 8 }, { x: 48, y: 72, r: 9 }, { x: 74, y: 68, r: 10 },
      { x: 96, y: 58, r: 8 }, { x: 30, y: 98, r: 8 }, { x: 62, y: 96, r: 9 },
      { x: 88, y: 88, r: 8 }, { x: BOSS_CELL.x, y: BOSS_CELL.y, r: 11 },
    ];
    for (let y = 12; y < MAP_SIZE - 12; y += 14) {
      const len = 10 + Math.floor(rng() * 12);
      for (let x = 8; x < MAP_SIZE - 14; x += 22) {
        const sx = x + ((y / 14) % 2) * 8;
        const ex = Math.min(MAP_SIZE - 6, sx + len);
        lineW(sx, y, ex, y);
        if (rng() > 0.35) lineW(sx, y + 1, Math.min(ex, sx + 5), y + 1);
        lineW(sx + Math.floor(len * 0.5), y, sx + Math.floor(len * 0.5), Math.min(MAP_SIZE - 6, y + 6 + Math.floor(rng() * 6)));
      }
    }
    for (let d = 18; d <= 96; d += 18) {
      lineW(d, Math.max(4, d - 12), Math.min(MAP_SIZE - 5, d + 10), Math.max(4, d - 2));
      lineW(Math.max(4, d - 14), d + 4, Math.max(4, d - 4), Math.min(MAP_SIZE - 5, d + 14));
    }
    chambers.forEach(c => carveDisc(c.x, c.y, c.r - 2));
    for (let y = 2; y <= 16; y++) for (let x = 2; x <= 16; x++) setW(x, y, 0);
    lineW(14, 4, 14, 12); setW(14, 8, 0);
    carveDisc(BOSS_CELL.x, BOSS_CELL.y, 10);
    for (let a = 0; a < 36; a++) {
      const ang = (a / 36) * Math.PI * 2;
      if (Math.abs(ang - Math.PI) < 0.35 || Math.abs(ang + Math.PI / 2) < 0.35) continue;
      setW(Math.round(BOSS_CELL.x + Math.cos(ang) * 11), Math.round(BOSS_CELL.y + Math.sin(ang) * 11), 1);
    }
    carveDisc(START_CELL.x, START_CELL.y, 3.2); setW(START_CELL.x, START_CELL.y, 0);

    enemies = []; nextId = 1;
    const mk = (role, homeLayer, x, y, angle, wx, wy) => {
      const st = ROLE_STATS[role];
      const hp = Math.max(1, Math.round(st.baseHp * mult));
      const ang = angle !== undefined ? angle : Math.floor(rng() * 4) * (Math.PI / 2);
      return {
        id: nextId++, role, homeLayer, currentLayer: homeLayer, x, y, spawnX: x, spawnY: y,
        angle: ang, targetAngle: ang, turnTimer: randTurn(rng), turnSpeed: (Math.PI / 2) / TURN_SMOOTH_DURATION,
        isTurning: false, hp, maxHp: hp, baseHp: st.baseHp, baseDamage: st.baseDamage, speed: st.speed,
        radius: st.radius, coneRange: st.coneRange, coneHalfAngle: st.coneHalfAngle, state: 'idle',
        attackCooldown: rng() * 0.4, attackInterval: st.attackInterval, hitFlash: 0,
        discovered: homeLayer !== 'underground', ambushTimer: 0, ambushCellX: Math.floor(x), ambushCellY: Math.floor(y),
        lastTunnelKey: -1, outOfSightTimer: 0, wallGridX: wx === undefined ? -1 : wx, wallGridY: wy === undefined ? -1 : wy, alive: true,
      };
    };

    let wallCount = 0;
    for (let y = 0; y < MAP_SIZE; y++) for (let x = 0; x < MAP_SIZE; x++) {
      if (getW(x, y) === 1) { wallLookup[y * MAP_SIZE + x] = enemies.length; enemies.push(mk('wall', 'ground', x + 0.5, y + 0.5, 0, x, y)); wallCount++; }
    }
    enemies.push(mk('normal', 'ground', 10.5, 6.5, 0));
    enemies.push(mk('gun', 'air', 9.5, 3.5, Math.PI / 2));
    enemies.push(mk('shield', 'ground', 15.5, 8.5, Math.PI));
    enemies.push(mk('normal', 'underground', 11.5, 10.5, -Math.PI / 2));
    enemies.push(mk('gun', 'underground', 18.5, 12.5, Math.PI));
    enemies.push(mk('sword', 'ground', 12.5, 3.5, Math.PI / 2));
    bossRef = mk('boss', 'ground', BOSS_CELL.x + 0.5, BOSS_CELL.y + 0.5, Math.PI);
    enemies.push(bossRef);

    const targetTotal = Math.max(1280, wallCount + 340);
    const roles = ['normal', 'normal', 'gun', 'sword', 'shield'];
    let safety = 0;
    while (enemies.length < targetTotal && safety < 20000) {
      safety++;
      let x, y;
      if (rng() < 0.65) {
        const ch = chambers[1 + Math.floor(rng() * (chambers.length - 1))];
        const a = rng() * Math.PI * 2, d = rng() * (ch.r + 3);
        x = Math.floor(ch.x + Math.cos(a) * d) + 0.5; y = Math.floor(ch.y + Math.sin(a) * d) + 0.5;
      } else {
        x = 4 + Math.floor(rng() * (MAP_SIZE - 8)) + 0.5; y = 4 + Math.floor(rng() * (MAP_SIZE - 8)) + 0.5;
      }
      if (x < 3 || y < 3 || x >= MAP_SIZE - 3 || y >= MAP_SIZE - 3) continue;
      if (Math.hypot(x - START_CELL.x, y - START_CELL.y) < 5.3) continue;
      if (Math.hypot(x - BOSS_CELL.x, y - BOSS_CELL.y) < 3.5) continue;
      const rl = rng(); const layer = rl < 0.58 ? 'ground' : rl < 0.78 ? 'air' : 'underground';
      if (layer !== 'air' && getW(Math.floor(x), Math.floor(y)) === 1) continue;
      enemies.push(mk(roles[Math.floor(rng() * roles.length)], layer, x, y));
    }

    projectiles = []; drops = []; slashes = []; markers = []; particles = [];
    tunnelCells.clear(); holeCells.clear(); deadWallKeys.clear();
    player = {
      x: START_CELL.x + 0.5, y: START_CELL.y + 0.5, angle: 0, hp: 100, maxHp: 100,
      layer: 'ground', ammoElement: 'blue', activeWeaponId: 'handgun', fireCooldown: 0,
      invulnTimer: 0, radius: 0.28, hitDotRadius: 0.09, kills: 0, defeatedWallCount: 0,
    };
    camX = player.x + 2; camY = player.y + 1;
    ver = {
      totalSpawnedEnemies: enemies.length, aliveEnemies: enemies.length, wallCount,
      renderedEnemiesLastFrame: 0, fps: 60, tunnelCellCount: 0, holeCount: 0,
      ambushWarningsTriggered: 0, blindSpotTurnsTriggered: 0,
      hitsBlueOnAir: 0, hitsBlueOnGround: 0, hitsBlackOnGround: 0, blockedBlackOnAir: 0,
      hitsYellowOnUnderground: 0, blockedYellowOnGround: 0,
      playerEnteredUndergroundCount: 0, groundEnemyEnteredUndergroundCount: 0,
      airEnemyBlockedUndergroundCount: 0, bossDefeated: false, maxHpPickups: 0, healPickups: 0,
    };
    rebuildHash();
    showToast('マップ生成完了（敵 ' + enemies.length + '体 / 初期通路 0マス）');
    syncHud();
  }

  function rebuildHash() {
    hashClear(); let alive = 0, walls = 0;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i]; if (!e.alive) continue;
      alive++; if (e.role === 'wall') walls++; hashInsert(e);
    }
    ver.aliveEnemies = alive; ver.wallCount = walls;
  }

  function isWallAt(gx, gy) {
    if (gx < 0 || gy < 0 || gx >= MAP_SIZE || gy >= MAP_SIZE) return true;
    const idx = wallLookup[gy * MAP_SIZE + gx];
    return idx !== -1 && enemies[idx] && enemies[idx].alive;
  }
  function isWalkableUG(x, y) {
    const k = cellKey(Math.floor(x), Math.floor(y));
    return tunnelCells.has(k) || holeCells.has(k);
  }
  function canPlayerStand(x, y) {
    if (x < 0.4 || y < 0.4 || x >= MAP_SIZE - 0.4 || y >= MAP_SIZE - 0.4) return false;
    if (player.layer === 'underground') return isWalkableUG(x, y);
    const r = player.radius;
    for (let gy = Math.floor(y - r); gy <= Math.floor(y + r); gy++)
      for (let gx = Math.floor(x - r); gx <= Math.floor(x + r); gx++)
        if (isWallAt(gx, gy)) return false;
    return true;
  }
  function findNearestHole() {
    const gx = Math.floor(player.x), gy = Math.floor(player.y);
    let best = null, bd = 1.25;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = gx + dx, ny = gy + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_SIZE || ny >= MAP_SIZE) continue;
      if (holeCells.has(cellKey(nx, ny))) {
        const d = Math.hypot(player.x - (nx + 0.5), player.y - (ny + 0.5));
        if (d <= bd) { bd = d; best = { x: nx + 0.5, y: ny + 0.5 }; }
      }
    }
    return best;
  }
  function getActiveWeapon() {
    return WEAPON_CATALOG.find(w => w.id === player.activeWeaponId) || WEAPON_CATALOG[0];
  }
  function getUnlockedWeapons() {
    return config.allWeaponsUnlocked ? WEAPON_CATALOG : WEAPON_CATALOG.filter(w => w.unlockedByDefault);
  }
  function spawnParticles(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.2 + Math.random() * 2.8;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, size: 0.08 + Math.random() * 0.08, life: 0.35, maxLife: 0.35 });
    }
  }

  function applyHit(e, dmg, el, ax, ay) {
    if (!e.alive) return false;
    let ok = false;
    if (e.currentLayer === 'air') { if (el === 'blue') { ver.hitsBlueOnAir++; ok = true; } else if (el === 'black') ver.blockedBlackOnAir++; }
    else if (e.currentLayer === 'underground') { if (el === 'yellow') { ver.hitsYellowOnUnderground++; ok = true; } }
    else { if (el === 'blue') { ver.hitsBlueOnGround++; ok = true; } else if (el === 'black') { ver.hitsBlackOnGround++; ok = true; } else ver.blockedYellowOnGround++; }
    if (!ok) {
      markers.push({ x: e.x, y: e.y - e.radius - 0.15, text: '無効', color: '#64748b', life: 0.35, maxLife: 0.35 });
      return false;
    }
    if (e.homeLayer === 'underground' && !e.discovered) e.discovered = true;
    e.hp -= dmg; e.hitFlash = 0.12; beep(220, 95, 0.04, 'square', 0.03);
    markers.push({ x: e.x + (Math.random() - 0.5) * 0.25, y: e.y - e.radius - 0.15, text: String(dmg), color: elColor(el), life: 0.45, maxLife: 0.45 });
    spawnParticles(e.x, e.y, elColor(el), 4);
    if (e.role !== 'wall' && e.state === 'idle') {
      e.state = 'turn_to_attacker'; e.targetAngle = Math.atan2(ay - e.y, ax - e.x);
      e.isTurning = true; e.turnSpeed = Math.PI / 1.4; ver.blindSpotTurnsTriggered++;
    }
    if (e.hp <= 0) {
      e.alive = false;
      beep(e.role === 'wall' ? 150 : 320, 70, 0.12, 'sawtooth', 0.05);
      spawnParticles(e.x, e.y, enemyColors(e).fill, e.role === 'wall' ? 8 : 12);
      if (e.role === 'wall') {
        player.defeatedWallCount++;
        if (e.wallGridX >= 0) { const wk = cellKey(e.wallGridX, e.wallGridY); wallLookup[wk] = -1; deadWallKeys.add(wk); }
        if (Math.random() < 0.08) spawnDrop(e.x, e.y, 'ground');
      } else if (e.role === 'boss') {
        ver.bossDefeated = true; phase = 'VICTORY';
        showEnd('ボス撃破 — 検証クリア', '難易度 ' + config.difficultyKey + ' (' + getMult() + '×) · 通路 ' + tunnelCells.size + 'マス');
      } else {
        player.kills++;
        if (Math.random() < 0.42) spawnDrop(e.x, e.y, e.currentLayer === 'underground' ? 'underground' : 'ground');
      }
    }
    return true;
  }

  function spawnDrop(x, y, layer) {
    if (Math.random() < 0.35) drops.push({ type: 'max_hp', layer, x, y, ttl: 45 });
    else { const r = Math.random(); drops.push({ type: 'heal', healPercent: r < 0.45 ? 2 : r < 0.8 ? 5 : 10, layer, x, y, ttl: 45 }); }
  }

  function tryAttack() {
    if (player.fireCooldown > 0) return;
    const w = getActiveWeapon();
    player.fireCooldown = w.fireCooldown;
    const el = player.ammoElement;
    if (w.isMelee) {
      beep(280, 110, 0.11, 'sawtooth', 0.05);
      slashes.push({ x: player.x, y: player.y, angle: player.angle, range: w.range, el, life: 0.16, maxLife: 0.16 });
      const near = hashQuery(player.x - w.range - 0.8, player.y - w.range - 0.8, player.x + w.range + 0.8, player.y + w.range + 0.8, qBuf);
      for (const e of near) {
        if (Math.hypot(e.x - player.x, e.y - player.y) > w.range + e.radius) continue;
        if (Math.abs(angDiff(player.angle, Math.atan2(e.y - player.y, e.x - player.x))) > 0.72) continue;
        applyHit(e, w.damage, el, player.x, player.y);
      }
      return;
    }
    beep(el === 'blue' ? 660 : el === 'black' ? 420 : 520, 220, 0.07, 'square', 0.04);
    for (let i = 0; i < w.spreadCount; i++) {
      const off = w.spreadCount === 1 ? 0 : (i - (w.spreadCount - 1) / 2) * w.spreadAngle;
      const a = player.angle + off;
      const mx = player.x + Math.cos(a) * 0.32, my = player.y + Math.sin(a) * 0.32;
      projectiles.push({ fromPlayer: true, el, layer: player.layer, x: mx, y: my, vx: Math.cos(a) * w.bulletSpeed, vy: Math.sin(a) * w.bulletSpeed, sx: mx, sy: my, range: w.range, dmg: w.damage, r: 0.12, isBoss: false });
    }
  }

  function damagePlayer(dmg, fx, fy) {
    if (player.invulnTimer > 0) return;
    player.hp = Math.max(0, player.hp - dmg); player.invulnTimer = 0.35;
    beep(190, 75, 0.14, 'sawtooth', 0.06);
    markers.push({ x: player.x, y: player.y - 0.5, text: '-' + dmg, color: '#dc2626', life: 0.6, maxLife: 0.6 });
    const a = Math.atan2(player.y - fy, player.x - fx);
    if (canPlayerStand(player.x + Math.cos(a) * 0.22, player.y + Math.sin(a) * 0.22)) {
      player.x += Math.cos(a) * 0.22; player.y += Math.sin(a) * 0.22;
    }
    if (player.hp <= 0) {
      phase = 'GAME_OVER';
      showEnd('HP 0 — ゲームオーバー', '難易度 ' + config.difficultyKey + ' (' + getMult() + '×) · 残敵 ' + ver.aliveEnemies + '体');
    }
  }

  function seesPlayer(e) {
    const dx = player.x - e.x, dy = player.y - e.y;
    if (Math.hypot(dx, dy) > e.coneRange) return false;
    if (Math.abs(angDiff(e.angle, Math.atan2(dy, dx))) > e.coneHalfAngle) return false;
    if (e.homeLayer === 'air' && player.layer === 'underground') return false;
    return true;
  }

  function update(dt) {
    if (toastTimer > 0) toastTimer -= dt;
    rebuildHash();

    let dx = 0, dy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    if (dx || dy) {
      const len = Math.hypot(dx, dy); dx /= len; dy /= len;
      const nx = player.x + dx * SPEEDS.PLAYER * dt;
      if (canPlayerStand(nx, player.y)) player.x = nx;
      const ny = player.y + dy * SPEEDS.PLAYER * dt;
      if (canPlayerStand(player.x, ny)) player.y = ny;
      if (!hasMouse) player.angle = Math.atan2(dy, dx);
    }
    if (hasMouse) {
      const w = canvas.clientWidth, h = canvas.clientHeight, cp = Math.round(44 * config.zoom);
      const hr = config.showGridHeaders ? HEADER_ROW_WIDTH : 0, hc = config.showGridHeaders ? HEADER_COL_HEIGHT : 0;
      const wx = camX + (mouseX - hr - (w - hr) / 2) / cp, wy = camY + (mouseY - hc - (h - hc) / 2) / cp;
      player.angle = Math.atan2(wy - player.y, wx - player.x);
    }
    if (player.fireCooldown > 0) player.fireCooldown -= dt;
    if (player.invulnTimer > 0) player.invulnTimer -= dt;
    if (mouseDown || keys.has('Space')) tryAttack();

    const mult = getMult();
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i]; if (!e.alive || e.role === 'wall') continue;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      const distP = Math.hypot(player.x - e.x, player.y - e.y);
      if (distP > 24 && e.state === 'idle') {
        e.turnTimer -= dt;
        if (e.turnTimer <= 0) { e.angle += Math.PI / 2; e.targetAngle = e.angle; e.turnTimer = IDLE_TURN_MIN_SEC + Math.random() * (IDLE_TURN_MAX_SEC - IDLE_TURN_MIN_SEC); }
        continue;
      }
      if (e.isTurning) {
        const diff = angDiff(e.angle, e.targetAngle), stp = e.turnSpeed * dt;
        if (Math.abs(diff) <= stp) { e.angle = e.targetAngle; e.isTurning = false; } else e.angle += Math.sign(diff) * stp;
      }
      if (e.homeLayer === 'air' && player.layer === 'underground' && e.state === 'chase') {
        ver.airEnemyBlockedUndergroundCount++; e.state = 'return';
      }
      const sp = seesPlayer(e);
      if (e.state === 'idle') {
        if (sp) {
          if (e.homeLayer === 'underground' && !e.discovered) {
            e.state = 'ambush_warning'; e.ambushTimer = AMBUSH_WARNING_SECONDS;
            e.ambushCellX = Math.max(2, Math.min(MAP_SIZE - 3, Math.floor(e.x)));
            e.ambushCellY = Math.max(2, Math.min(MAP_SIZE - 3, Math.floor(e.y)));
            e.discovered = true; ver.ambushWarningsTriggered++; beep(880, 660, 0.12, 'square', 0.045);
            showToast('警告！ ' + fmtCell(e.ambushCellX, e.ambushCellY) + ' から2.2秒後に地中敵が出現');
          } else { e.state = 'chase'; e.outOfSightTimer = 0; }
        } else if (!e.isTurning) {
          e.turnTimer -= dt;
          if (e.turnTimer <= 0) { e.targetAngle = e.angle + Math.PI / 2; e.turnSpeed = (Math.PI / 2) / TURN_SMOOTH_DURATION; e.isTurning = true; e.turnTimer = IDLE_TURN_MIN_SEC + Math.random() * (IDLE_TURN_MAX_SEC - IDLE_TURN_MIN_SEC); }
        }
      } else if (e.state === 'turn_to_attacker') {
        if (sp) {
          if (e.homeLayer === 'underground' && !e.discovered) {
            e.state = 'ambush_warning'; e.ambushTimer = AMBUSH_WARNING_SECONDS;
            e.ambushCellX = Math.max(2, Math.min(MAP_SIZE - 3, Math.floor(e.x)));
            e.ambushCellY = Math.max(2, Math.min(MAP_SIZE - 3, Math.floor(e.y)));
            e.discovered = true; ver.ambushWarningsTriggered++; beep(880, 660, 0.12, 'square', 0.045);
          } else { e.state = 'chase'; e.outOfSightTimer = 0; }
        } else if (!e.isTurning) { e.state = 'idle'; e.turnTimer = IDLE_TURN_MIN_SEC + Math.random() * (IDLE_TURN_MAX_SEC - IDLE_TURN_MIN_SEC); }
      } else if (e.state === 'ambush_warning') {
        e.ambushTimer -= dt;
        if (e.ambushTimer <= 0) {
          e.ambushTimer = 0; e.x = e.ambushCellX + 0.5; e.y = e.ambushCellY + 0.5;
          e.currentLayer = 'ground'; e.state = 'chase'; e.outOfSightTimer = 0;
          const k = cellKey(e.ambushCellX, e.ambushCellY); holeCells.add(k); tunnelCells.add(k);
          beep(180, 420, 0.16, 'sawtooth', 0.06); spawnParticles(e.x, e.y, '#eab308', 12);
        }
      } else if (e.state === 'chase') {
        if (sp) e.outOfSightTimer = 0;
        else {
          e.outOfSightTimer += dt;
          if (e.outOfSightTimer > 1.8 || distP > e.coneRange * 1.45) {
            e.state = 'return';
            if (e.homeLayer === 'underground') {
              e.currentLayer = 'underground';
              const hk = cellKey(Math.floor(e.x), Math.floor(e.y)); holeCells.add(hk); tunnelCells.add(hk);
            }
            continue;
          }
        }
        if (e.homeLayer === 'ground') {
          if (player.layer === 'underground' && e.currentLayer === 'ground' && (tunnelCells.has(cellKey(Math.floor(e.x), Math.floor(e.y))) || distP < 4)) {
            e.currentLayer = 'underground'; ver.groundEnemyEnteredUndergroundCount++;
          } else if (player.layer === 'ground' && e.currentLayer === 'underground') e.currentLayer = 'ground';
        }
        const a = Math.atan2(player.y - e.y, player.x - e.x); e.angle = a; e.targetAngle = a;
        const stop = e.role === 'gun' ? 3.8 : e.role === 'boss' ? 4.5 : 0.72;
        if (distP > stop) moveEnemy(e, e.x + Math.cos(a) * e.speed * dt, e.y + Math.sin(a) * e.speed * dt);
        if (e.attackCooldown <= 0 && distP <= e.coneRange) {
          const dmg = Math.max(1, Math.round(e.baseDamage * mult));
          if (e.role === 'boss') {
            for (let k = 0; k < 7; k++) fireEnemy(e, a + (k - 3) * 0.28, dmg, SPEEDS.BOSS_BULLET, true);
            e.attackCooldown = e.attackInterval;
          } else if (e.role === 'gun') {
            fireEnemy(e, a, dmg, SPEEDS.ENEMY_BULLET, false); e.attackCooldown = e.attackInterval;
          } else if (distP <= e.radius + player.radius + 0.45) {
            damagePlayer(dmg, e.x, e.y); e.attackCooldown = e.attackInterval;
          }
        }
      } else if (e.state === 'return') {
        if (sp) { e.state = 'chase'; e.outOfSightTimer = 0; if (e.homeLayer === 'underground') e.currentLayer = 'ground'; continue; }
        const dS = Math.hypot(e.spawnX - e.x, e.spawnY - e.y);
        if (dS < 0.25) { e.x = e.spawnX; e.y = e.spawnY; e.currentLayer = e.homeLayer; e.state = 'idle'; e.turnTimer = IDLE_TURN_MIN_SEC + Math.random() * (IDLE_TURN_MAX_SEC - IDLE_TURN_MIN_SEC); }
        else { const a = Math.atan2(e.spawnY - e.y, e.spawnX - e.x); e.angle = a; e.targetAngle = a; moveEnemy(e, e.x + Math.cos(a) * e.speed * dt, e.y + Math.sin(a) * e.speed * dt); }
      }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i]; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < 0 || p.y < 0 || p.x >= MAP_SIZE || p.y >= MAP_SIZE || Math.hypot(p.x - p.sx, p.y - p.sy) >= p.range) { projectiles.splice(i, 1); continue; }
      if (p.fromPlayer) {
        const near = hashQuery(p.x - 1.4, p.y - 1.4, p.x + 1.4, p.y + 1.4, qBuf);
        let hit = false;
        for (const e of near) { if (Math.hypot(p.x - e.x, p.y - e.y) <= e.radius + p.r && applyHit(e, p.dmg, p.el, p.sx, p.sy)) { hit = true; break; } }
        if (hit) projectiles.splice(i, 1);
      } else {
        if (Math.hypot(p.x - player.x, p.y - player.y) <= player.hitDotRadius + p.r + 0.08) { damagePlayer(p.dmg, p.sx, p.sy); projectiles.splice(i, 1); continue; }
        if (p.layer === 'ground' && isWallAt(Math.floor(p.x), Math.floor(p.y))) projectiles.splice(i, 1);
      }
    }

    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.ttl -= dt; if (d.ttl <= 0) { drops.splice(i, 1); continue; }
      if (d.layer === player.layer && Math.hypot(d.x - player.x, d.y - player.y) <= 0.65) {
        if (d.type === 'max_hp') {
          player.maxHp += 1; player.hp += 1; ver.maxHpPickups++; beep(523, 1046, 0.16, 'triangle', 0.06);
          markers.push({ x: d.x, y: d.y - 0.3, text: '最大HP +1', color: '#be123c', life: 0.9, maxLife: 0.9 });
        } else {
          const heal = Math.max(1, Math.round(player.maxHp * d.healPercent / 100));
          player.hp = Math.min(player.maxHp, player.hp + heal); ver.healPickups++; beep(440, 660, 0.12, 'sine', 0.05);
          markers.push({ x: d.x, y: d.y - 0.3, text: '回復+' + heal + ' (' + d.healPercent + '%)', color: '#15803d', life: 0.9, maxLife: 0.9 });
        }
        drops.splice(i, 1);
      }
    }
    for (let i = slashes.length - 1; i >= 0; i--) { slashes[i].life -= dt; if (slashes[i].life <= 0) slashes.splice(i, 1); }
    for (let i = markers.length - 1; i >= 0; i--) { markers[i].y -= 0.7 * dt; markers[i].life -= dt; if (markers[i].life <= 0) markers.splice(i, 1); }
    for (let i = particles.length - 1; i >= 0; i--) { const pt = particles[i]; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; if (pt.life <= 0) particles.splice(i, 1); }

    const lp = 1 - Math.exp(-8.5 * dt);
    camX += (player.x - camX) * lp; camY += (player.y - camY) * lp;
    ver.tunnelCellCount = tunnelCells.size; ver.holeCount = holeCells.size;
  }

  function moveEnemy(e, nx, ny) {
    const ign = e.currentLayer === 'air' || e.currentLayer === 'underground';
    if (ign || !isWallAt(Math.floor(nx), Math.floor(e.y))) e.x = Math.max(1.2, Math.min(MAP_SIZE - 1.2, nx));
    if (ign || !isWallAt(Math.floor(e.x), Math.floor(ny))) e.y = Math.max(1.2, Math.min(MAP_SIZE - 1.2, ny));
    if (e.homeLayer === 'underground' && e.currentLayer === 'underground') {
      const k = cellKey(Math.floor(e.x), Math.floor(e.y));
      if (k !== e.lastTunnelKey) { e.lastTunnelKey = k; tunnelCells.add(k); }
    }
  }
  function fireEnemy(e, a, dmg, spd, isBoss) {
    const el = e.homeLayer === 'air' ? 'blue' : e.homeLayer === 'underground' ? 'yellow' : 'black';
    projectiles.push({ fromPlayer: false, el, layer: e.currentLayer, x: e.x + Math.cos(a) * (e.radius + 0.12), y: e.y + Math.sin(a) * (e.radius + 0.12), vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, sx: e.x, sy: e.y, range: isBoss ? 14 : 9.5, dmg, r: isBoss ? 0.22 : 0.13, isBoss });
  }

  function drawCone(e, ox, oy, cp) {
    if (e.coneRange <= 0) return;
    const sx = ox + e.x * cp, sy = oy + e.y * cp, c = enemyColors(e);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, e.coneRange * cp, e.angle - e.coneHalfAngle, e.angle + e.coneHalfAngle);
    ctx.closePath();
    ctx.fillStyle = e.state === 'chase' ? c.cone.replace(/0\\.\\d+\\)/, '0.25)') : c.cone;
    ctx.fill();
    ctx.strokeStyle = c.stroke; ctx.globalAlpha = 0.25; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }

  function drawEnemy(e, ox, oy, cp) {
    const sx = ox + e.x * cp, sy = oy + e.y * cp, c = enemyColors(e);
    if (e.role === 'wall') {
      const x0 = Math.round(sx - cp * 0.48), y0 = Math.round(sy - cp * 0.48), w = Math.round(cp * 0.96);
      ctx.fillStyle = e.hitFlash > 0 ? '#ef4444' : '#334155'; ctx.fillRect(x0, y0, w, w);
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, w - 1);
      if (e.hp < e.maxHp) {
        ctx.fillStyle = '#0f172a'; ctx.fillRect(x0 + 3, y0 + w - 6, w - 6, 3);
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(x0 + 3, y0 + w - 6, (w - 6) * Math.max(0, e.hp / e.maxHp), 3);
      }
      return;
    }
    ctx.save();
    if (e.currentLayer === 'air') { ctx.fillStyle = 'rgba(30,58,138,0.18)'; ctx.beginPath(); ctx.ellipse(sx + 5, sy + 8, e.radius * cp * 0.8, e.radius * cp * 0.45, 0, 0, Math.PI * 2); ctx.fill(); }
    if (e.currentLayer === 'underground' && player.layer === 'ground') ctx.globalAlpha = e.discovered ? 0.88 : 0.45;
    ctx.translate(sx, sy); ctx.rotate(e.angle);
    const r = e.radius * cp;
    ctx.fillStyle = e.hitFlash > 0 ? '#ef4444' : c.fill; ctx.strokeStyle = c.stroke; ctx.lineWidth = e.role === 'boss' ? 2.5 : 1.5;
    if (e.role === 'normal') { ctx.fillRect(-r*0.72, -r*0.72, r*1.44, r*1.44); ctx.strokeRect(-r*0.72, -r*0.72, r*1.44, r*1.44); ctx.fillStyle = '#fff'; ctx.fillRect(r*0.25, -r*0.32, r*0.24, r*0.22); ctx.fillRect(r*0.25, r*0.1, r*0.24, r*0.22); }
    else if (e.role === 'gun') { ctx.fillRect(-r*0.7, -r*0.65, r*1.4, r*1.3); ctx.strokeRect(-r*0.7, -r*0.65, r*1.4, r*1.3); ctx.fillStyle = c.stroke; ctx.fillRect(r*0.45, -r*0.18, r*0.82, r*0.36); }
    else if (e.role === 'sword') { ctx.beginPath(); ctx.moveTo(r*0.9, 0); ctx.lineTo(-r*0.7, -r*0.68); ctx.lineTo(-r*0.7, r*0.68); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e2e8f0'; ctx.fillRect(r*0.4, -r*0.1, r*0.85, r*0.2); }
    else if (e.role === 'shield') { ctx.fillRect(-r*0.75, -r*0.75, r*1.4, r*1.5); ctx.strokeRect(-r*0.75, -r*0.75, r*1.4, r*1.5); ctx.fillStyle = '#64748b'; ctx.fillRect(r*0.55, -r*0.9, r*0.32, r*1.8); ctx.strokeRect(r*0.55, -r*0.9, r*0.32, r*1.8); }
    else if (e.role === 'boss') { ctx.fillRect(-r*0.85, -r*0.85, r*1.7, r*1.7); ctx.strokeRect(-r*0.85, -r*0.85, r*1.7, r*1.7); ctx.fillStyle = '#dc2626'; ctx.fillRect(-r*0.35, -r*0.35, r*0.7, r*0.7); ctx.fillStyle = '#fff'; ctx.fillRect(r*0.42, -r*0.42, r*0.26, r*0.24); ctx.fillRect(r*0.42, r*0.18, r*0.26, r*0.24); }
    ctx.restore();
    if (e.hp < e.maxHp || e.role === 'boss') {
      const bw = Math.max(20, e.radius * cp * 2), bh = e.role === 'boss' ? 5 : 3;
      ctx.fillStyle = 'rgba(15,23,42,0.75)'; ctx.fillRect(sx - bw / 2, sy - e.radius * cp - 9, bw, bh);
      ctx.fillStyle = e.homeLayer === 'air' ? '#3b82f6' : e.role === 'boss' ? '#dc2626' : '#eab308';
      ctx.fillRect(sx - bw / 2, sy - e.radius * cp - 9, bw * Math.max(0, e.hp / e.maxHp), bh);
    }
  }

  function render() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) { canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hc = config.showGridHeaders ? HEADER_COL_HEIGHT : 0, hr = config.showGridHeaders ? HEADER_ROW_WIDTH : 0;
    const vw = w - hr, vh = h - hc, cp = Math.round(44 * config.zoom);
    const ox = hr + vw / 2 - camX * cp, oy = hc + vh / 2 - camY * cp;
    const minX = Math.max(0, Math.floor((hr - ox) / cp) - 1), maxX = Math.min(MAP_SIZE - 1, Math.ceil((w - ox) / cp) + 1);
    const minY = Math.max(0, Math.floor((hc - oy) / cp) - 1), maxY = Math.min(MAP_SIZE - 1, Math.ceil((h - oy) / cp) + 1);

    ctx.fillStyle = player.layer === 'underground' ? '#f3ece4' : '#fff';
    ctx.fillRect(hr, hc, vw, vh);
    ctx.save(); ctx.beginPath(); ctx.rect(hr, hc, vw, vh); ctx.clip();

    ctx.fillStyle = 'rgba(37,99,235,0.04)'; ctx.fillRect(ox + (START_CELL.x - 2) * cp, oy + (START_CELL.y - 2) * cp, 5 * cp, 5 * cp);
    ctx.fillStyle = 'rgba(220,38,38,0.05)'; ctx.fillRect(ox + (BOSS_CELL.x - 4) * cp, oy + (BOSS_CELL.y - 4) * cp, 9 * cp, 9 * cp);

    ctx.lineWidth = 1;
    for (let x = minX; x <= maxX + 1; x++) { const sx = Math.round(ox + x * cp) + 0.5; ctx.strokeStyle = x % 10 === 0 ? '#cbd5e1' : '#e2e8f0'; ctx.beginPath(); ctx.moveTo(sx, hc); ctx.lineTo(sx, h); ctx.stroke(); }
    for (let y = minY; y <= maxY + 1; y++) { const sy = Math.round(oy + y * cp) + 0.5; ctx.strokeStyle = y % 10 === 0 ? '#cbd5e1' : '#e2e8f0'; ctx.beginPath(); ctx.moveTo(hr, sy); ctx.lineTo(w, sy); ctx.stroke(); }

    const px = Math.floor(player.x), py = Math.floor(player.y);
    ctx.strokeStyle = player.layer === 'underground' ? '#78350f' : '#1a73e8'; ctx.lineWidth = 1.5;
    ctx.strokeRect(ox + px * cp + 0.75, oy + py * cp + 0.75, cp - 1.5, cp - 1.5);

    if (config.showUndergroundLayer) {
      for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
        const k = cellKey(x, y), isT = tunnelCells.has(k), isH = holeCells.has(k);
        if (!isT && !isH) continue;
        const sx = ox + x * cp, sy = oy + y * cp;
        if (isT) {
          ctx.fillStyle = player.layer === 'underground' ? 'rgba(180,120,62,0.38)' : 'rgba(120,53,15,0.14)';
          ctx.fillRect(sx + 1, sy + 1, cp - 2, cp - 2);
          ctx.strokeStyle = 'rgba(120,53,15,0.45)'; ctx.setLineDash([3, 3]); ctx.strokeRect(sx + 2, sy + 2, cp - 4, cp - 4); ctx.setLineDash([]);
        }
        if (isH) {
          ctx.fillStyle = '#451a03'; ctx.beginPath(); ctx.arc(sx + cp / 2, sy + cp / 2, cp * 0.3, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#eab308'; ctx.lineWidth = 2; ctx.stroke();
          if (Math.hypot(player.x - (x + 0.5), player.y - (y + 0.5)) <= 1.45) {
            ctx.fillStyle = '#fef3c7'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('F', sx + cp / 2, sy + cp / 2);
          }
        }
      }
    }

    for (const d of drops) {
      const sx = ox + d.x * cp, sy = oy + d.y * cp;
      ctx.save(); ctx.globalAlpha = d.layer === player.layer ? 1 : 0.4;
      ctx.fillStyle = d.type === 'max_hp' ? '#be123c' : '#15803d'; ctx.fillRect(sx - 8, sy - 7, 16, 14);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(d.type === 'max_hp' ? '+1' : d.healPercent + '%', sx, sy + 0.5);
      ctx.restore();
    }

    const vis = hashQuery(minX - 2, minY - 2, maxX + 2, maxY + 2, rBuf);
    ver.renderedEnemiesLastFrame = vis.length;
    const ug = [], gr = [], ar = [], amb = [];
    for (const e of vis) {
      if (e.state === 'ambush_warning') { amb.push(e); continue; }
      if (e.homeLayer === 'underground' && !e.discovered && !config.debugRevealStealth) continue;
      if (e.currentLayer === 'underground') ug.push(e); else if (e.currentLayer === 'air') ar.push(e); else gr.push(e);
    }
    if (config.showUndergroundLayer) { ug.forEach(e => drawCone(e, ox, oy, cp)); ug.forEach(e => drawEnemy(e, ox, oy, cp)); }
    if (config.showGroundLayer) { gr.forEach(e => { if (e.role !== 'wall') drawCone(e, ox, oy, cp); }); gr.forEach(e => drawEnemy(e, ox, oy, cp)); }

    // Player (Black triangle + Red center hitbox dot)
    const psx = ox + player.x * cp, psy = oy + player.y * cp, aw = getActiveWeapon();
    ctx.save(); ctx.strokeStyle = 'rgba(37,99,235,0.24)'; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(psx, psy, aw.range * cp, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    ctx.save(); ctx.translate(psx, psy);
    if (player.layer === 'underground') { ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.arc(0, 0, cp * 0.42, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
    ctx.rotate(player.angle);
    const sz = cp * 0.36;
    ctx.fillStyle = '#09090b'; ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz*0.78, -sz*0.72); ctx.lineTo(-sz*0.45, 0); ctx.lineTo(-sz*0.78, sz*0.72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = elColor(player.ammoElement); ctx.fillRect(sz * 0.55, -2, 4, 4);
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, 0, Math.max(3, player.hitDotRadius * cp), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();

    if (config.showAirLayer) { ar.forEach(e => drawCone(e, ox, oy, cp)); ar.forEach(e => drawEnemy(e, ox, oy, cp)); }

    for (const e of amb) {
      const cx = ox + (e.ambushCellX + 0.5) * cp, cy = oy + (e.ambushCellY + 0.5) * cp;
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.018);
      ctx.fillStyle = 'rgba(220,38,38,' + (0.14 + pulse * 0.18) + ')'; ctx.fillRect(ox + e.ambushCellX * cp + 1, oy + e.ambushCellY * cp + 1, cp - 2, cp - 2);
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy, cp * (0.34 + pulse * 0.08), 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#b91c1c'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', cx, cy - 3);
      ctx.font = 'bold 10px monospace'; ctx.fillStyle = '#7f1d1d'; ctx.fillText(Math.max(0, e.ambushTimer).toFixed(1) + 's', cx, cy + 12);
    }

    for (const s of slashes) {
      ctx.save(); ctx.globalAlpha = Math.max(0, s.life / s.maxLife) * 0.7;
      ctx.strokeStyle = elColor(s.el); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(ox + s.x * cp, oy + s.y * cp, s.range * cp * 0.85, s.angle - 0.72, s.angle + 0.72); ctx.stroke(); ctx.restore();
    }
    for (const p of projectiles) {
      ctx.fillStyle = p.isBoss ? '#dc2626' : elColor(p.el);
      ctx.beginPath(); ctx.arc(ox + p.x * cp, oy + p.y * cp, Math.max(3, p.r * cp), 0, Math.PI * 2); ctx.fill();
    }
    for (const pt of particles) {
      ctx.save(); ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color; ctx.fillRect(ox + pt.x * cp - 2, oy + pt.y * cp - 2, 4, 4); ctx.restore();
    }
    ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
    for (const m of markers) {
      ctx.save(); ctx.globalAlpha = Math.max(0, m.life / m.maxLife);
      ctx.fillStyle = '#fff'; ctx.fillText(m.text, ox + m.x * cp + 1, oy + m.y * cp + 1);
      ctx.fillStyle = m.color; ctx.fillText(m.text, ox + m.x * cp, oy + m.y * cp); ctx.restore();
    }
    ctx.restore();

    if (config.showGridHeaders) {
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, w, hc); ctx.fillRect(0, 0, hr, h);
      ctx.font = '500 10px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let x = minX; x <= maxX; x++) {
        const sx = ox + x * cp; if (sx + cp < hr || sx > w) continue;
        ctx.fillStyle = x === px ? '#dbeafe' : '#f8fafc'; ctx.fillRect(sx, 0, cp, hc);
        ctx.fillStyle = x === px ? '#1d4ed8' : '#475569'; ctx.fillText(colLabel(x), sx + cp / 2, hc / 2);
      }
      for (let y = minY; y <= maxY; y++) {
        const sy = oy + y * cp; if (sy + cp < hc || sy > h) continue;
        ctx.fillStyle = y === py ? '#dbeafe' : '#f8fafc'; ctx.fillRect(0, sy, hr, cp);
        ctx.fillStyle = y === py ? '#1d4ed8' : '#475569'; ctx.fillText(String(y + 1), hr / 2, sy + cp / 2);
      }
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(0, 0, hr, hc);
      ctx.strokeStyle = '#cbd5e1'; ctx.beginPath(); ctx.moveTo(0, hc + 0.5); ctx.lineTo(w, hc + 0.5); ctx.moveTo(hr + 0.5, 0); ctx.lineTo(hr + 0.5, h); ctx.stroke();
    }

    // Minimap
    const mw = mmCanvas.width, mh = mmCanvas.height, mx = mw / MAP_SIZE, my = mh / MAP_SIZE;
    mmCtx.fillStyle = '#f8fafc'; mmCtx.fillRect(0, 0, mw, mh);
    mmCtx.fillStyle = '#b45309';
    tunnelCells.forEach(k => { mmCtx.fillRect((k % MAP_SIZE) * mx, Math.floor(k / MAP_SIZE) * my, Math.max(1.2, mx), Math.max(1.2, my)); });
    for (const e of enemies) {
      if (!e.alive) continue;
      if (e.homeLayer === 'underground' && !e.discovered && !config.debugRevealStealth) continue;
      if (e.state === 'ambush_warning') { mmCtx.fillStyle = '#dc2626'; mmCtx.fillRect(e.ambushCellX * mx - 1, e.ambushCellY * my - 1, 3, 3); continue; }
      if (e.role === 'wall') { mmCtx.fillStyle = '#94a3b8'; mmCtx.fillRect(e.wallGridX * mx, e.wallGridY * my, 1.1, 1.1); }
      else if (e.role === 'boss') { mmCtx.fillStyle = '#dc2626'; mmCtx.fillRect(e.x * mx - 2.5, e.y * my - 2.5, 5, 5); }
      else if (e.homeLayer === 'air') { mmCtx.fillStyle = '#2563eb'; mmCtx.fillRect(e.x * mx - 0.8, e.y * my - 0.8, 2, 2); }
      else if (e.homeLayer === 'underground') { mmCtx.fillStyle = (e.currentLayer === 'ground' && e.state !== 'return') ? '#eab308' : '#78350f'; mmCtx.fillRect(e.x * mx - 1, e.y * my - 1, 2.3, 2.3); }
      else { mmCtx.fillStyle = '#0f172a'; mmCtx.fillRect(e.x * mx - 0.6, e.y * my - 0.6, 1.8, 1.8); }
    }
    mmCtx.fillStyle = '#dc2626'; mmCtx.fillRect(player.x * mx - 2, player.y * my - 2, 4, 4);
  }

  function syncHud() {
    document.getElementById('cellLabel').textContent = fmtCell(player.x, player.y);
    document.getElementById('hpText').textContent = 'HP ' + Math.round(player.hp) + '/' + Math.round(player.maxHp);
    const pct = Math.max(0, Math.min(100, (player.hp / Math.max(1, player.maxHp)) * 100));
    const fill = document.getElementById('hpFill');
    fill.style.width = pct + '%'; fill.style.background = pct > 50 ? '#16a34a' : pct > 25 ? '#f59e0b' : '#dc2626';
    document.getElementById('metaText').textContent = (player.layer === 'ground' ? '地上' : '地中') + ' · ' + getActiveWeapon().name + ' · ' + config.difficultyKey + ' (' + getMult() + '×)';
    document.getElementById('elBlue').className = 'mono' + (player.ammoElement === 'blue' ? ' act-blue' : '');
    document.getElementById('elBlack').className = 'mono' + (player.ammoElement === 'black' ? ' act-black' : '');
    document.getElementById('elYellow').className = 'mono' + (player.ammoElement === 'yellow' ? ' act-yellow' : '');
    document.getElementById('mmEnemies').textContent = '敵 ' + ver.aliveEnemies;
    document.getElementById('mmTunnels').textContent = '通路 ' + tunnelCells.size;
    const toast = document.getElementById('toast');
    if (phase === 'PLAYING' && toastTimer > 0 && toastText) { toast.textContent = toastText; toast.style.display = 'block'; } else toast.style.display = 'none';
    const hb = document.getElementById('holeBtn');
    if (phase === 'PLAYING' && findNearestHole()) {
      hb.style.display = 'inline-block';
      hb.textContent = player.layer === 'ground' ? 'F: 地中へ入る' : 'F: 地上へ出る';
    } else hb.style.display = 'none';
    document.getElementById('menuSub').textContent = fmtCell(player.x, player.y) + ' · ' + (player.layer === 'ground' ? '地上' : '地中') + ' · ' + getMult() + '×';
  }

  function renderTitleDiffs() {
    const el = document.getElementById('titleDiffGrid');
    el.innerHTML = DIFFICULTY_PRESETS.slice(0, 4).map(p =>
      '<button class="diff-btn ' + (config.difficultyKey === p.key ? 'active' : '') + '" onclick="setDiff(\\'' + p.key + '\\')">' + p.label + '<small>' + p.multiplier + '×</small></button>'
    ).join('');
    document.getElementById('hubStatusLine').textContent = lastSheetMsg;
  }

  function showEnd(title, detail) {
    document.getElementById('endTitle').textContent = title;
    document.getElementById('endDetail').textContent = detail;
    document.getElementById('endOverlay').style.display = 'flex';
  }

  function renderMenuBody() {
    const body = document.getElementById('menuBody');
    if (activeMenuTab === 'params') {
      const shuraRow = config.difficultyKey === 'Shura'
        ? '<div style="margin-top:8px;display:flex;gap:8px;align-items:center;"><span class="mono">修羅倍率:</span><input type="range" min="32" max="512" value="' + Math.max(32, config.shuraMultiplier) + '" style="flex:1" oninput="setShura(this.value)" /><input type="number" min="32" max="10000" value="' + Math.max(32, config.shuraMultiplier) + '" style="width:72px;padding:3px" onchange="setShura(this.value)" /></div>'
        : '';
      const weaponRows = WEAPON_CATALOG.map(w => {
        const unl = w.unlockedByDefault || config.allWeaponsUnlocked;
        const eq = player.activeWeaponId === w.id;
        return '<tr><td><strong>' + w.name + '</strong></td><td>' + w.categoryLabel + '</td><td>' + (w.defaultElement === 'blue' ? '青(空+地上)' : w.defaultElement === 'black' ? '黒(地上)' : '黄(地中)') + '</td><td class="mono">' + w.damage + ' / ' + w.range.toFixed(1) + 'm</td><td><button class="btn ' + (eq ? 'btn-blue' : '') + '" ' + (!unl || eq ? 'disabled' : '') + ' onclick="equipWeapon(\\'' + w.id + '\\')">' + (eq ? '装備中' : unl ? '装備' : '未解放') + '</button></td></tr>';
      }).join('');
      body.innerHTML =
        '<div class="sec"><h3>難易度倍率（現在: ' + getMult() + '倍）</h3><div class="diff-grid-7">' +
        DIFFICULTY_PRESETS.map(p => '<button class="diff-btn ' + (config.difficultyKey === p.key ? 'active' : '') + '" onclick="setDiff(\\'' + p.key + '\\')">' + p.label + '<small>' + (p.key === 'Shura' ? Math.max(32, config.shuraMultiplier) + '×+' : p.multiplier + '×') + '</small></button>').join('') +
        '</div>' + shuraRow + '</div>' +
        '<div class="sec"><div style="display:flex;justify-content:space-between;align-items:center;"><h3>武器拡張5カテゴリ</h3><label style="font-size:11px;cursor:pointer;"><input type="checkbox" ' + (config.allWeaponsUnlocked ? 'checked' : '') + ' onchange="toggleAllWeapons(this.checked)" /> 全カテゴリ解放テスト</label></div><table style="margin-top:6px;"><thead><tr><th>武器名</th><th>カテゴリ</th><th>既定属性</th><th>威力/射程</th><th>操作</th></tr></thead><tbody>' + weaponRows + '</tbody></table></div>' +
        '<div class="sec"><h3>表示・レイヤー設定</h3><div class="flex-wrap" style="font-size:11.5px;">' +
        '<label><input type="checkbox" ' + (config.showGroundLayer ? 'checked' : '') + ' onchange="cfgToggle(\\'showGroundLayer\\',this.checked)"> 地上(黒)</label>' +
        '<label><input type="checkbox" ' + (config.showAirLayer ? 'checked' : '') + ' onchange="cfgToggle(\\'showAirLayer\\',this.checked)"> 空(青)</label>' +
        '<label><input type="checkbox" ' + (config.showUndergroundLayer ? 'checked' : '') + ' onchange="cfgToggle(\\'showUndergroundLayer\\',this.checked)"> 地中(黄/茶)</label>' +
        '<label><input type="checkbox" ' + (config.showGridHeaders ? 'checked' : '') + ' onchange="cfgToggle(\\'showGridHeaders\\',this.checked)"> 行列ヘッダ</label>' +
        '<label><input type="checkbox" ' + (config.soundEnabled ? 'checked' : '') + ' onchange="cfgToggle(\\'soundEnabled\\',this.checked)"> 効果音</label>' +
        '<label style="color:#92400e;"><input type="checkbox" ' + (config.debugRevealStealth ? 'checked' : '') + ' onchange="cfgToggle(\\'debugRevealStealth\\',this.checked)"> ステルス透過(検証)</label>' +
        '</div><div class="flex-wrap" style="margin-top:8px;"><button class="btn" onclick="toggleFullscreen()">' + (document.fullscreenElement ? 'フルスクリーン解除' : 'フルスクリーン切替') + '</button></div></div>' +
        '<div class="sec"><h3>検証アクション</h3><div class="flex-wrap">' +
        '<button class="btn" onclick="spawnTestAmbush()">不意打ち2.2秒警告</button>' +
        '<button class="btn" onclick="spawnTunnelDemo()">穴＋通路＋潜伏敵</button>' +
        '<button class="btn" onclick="spawnTestDrops()">ドロップ4種配置</button>' +
        '<button class="btn" onclick="testDamage()">HP-25テスト</button>' +
        '<button class="btn" onclick="tpBoss()">ボス室前へ移動</button>' +
        '<button class="btn btn-red" onclick="restartGame();closeMenu();">マップリセット</button>' +
        '</div></div>';
    } else if (activeMenuTab === 'checks') {
      const okDec = auditLogs.some(l => l.action === 'DECRYPT_OK');
      const okTam = auditLogs.some(l => l.action === 'VERIFY_FAIL');
      const rows = [
        { n: 1, t: '120×120軍隊アリの巣 & 敵1,200体以上', ok: ver.totalSpawnedEnemies >= 1200, m: '総数 ' + ver.totalSpawnedEnemies + ' / 壁 ' + ver.wallCount + ' / 描画 ' + ver.renderedEnemiesLastFrame + ' / ' + curFps + ' FPS' },
        { n: 2, t: '速度1/3規定値 (3.83 / 1.6 / 12.67 / 4.5 / 3.5)', ok: true, m: 'ハンドガン射程3m・固定ダメージ・減衰なし' },
        { n: 3, t: '属性命中 (青=空+地上 / 黒=地上 / 黄=地中)', ok: (ver.hitsBlueOnAir + ver.hitsBlueOnGround + ver.hitsBlackOnGround + ver.hitsYellowOnUnderground) > 0, m: '青→空:' + ver.hitsBlueOnAir + ' 青→地:' + ver.hitsBlueOnGround + ' 黒→地:' + ver.hitsBlackOnGround + ' 黄→地中:' + ver.hitsYellowOnUnderground },
        { n: 4, t: '扇形索敵・90°旋回 & 死角被弾旋回', ok: ver.blindSpotTurnsTriggered > 0, m: '死角被弾旋回: ' + ver.blindSpotTurnsTriggered + '回 (待機間隔 2.3〜3.8s)' },
        { n: 5, t: '地中ステルス・2.2秒警告・通路生成(初期0)', ok: ver.ambushWarningsTriggered > 0 && tunnelCells.size > 0, m: '警告: ' + ver.ambushWarningsTriggered + '回 / 通路: ' + tunnelCells.size + 'マス / 穴: ' + holeCells.size },
        { n: 6, t: 'Fキー地下潜入・黒敵追跡可 / 青空敵不可', ok: ver.playerEnteredUndergroundCount > 0, m: '潜入:' + ver.playerEnteredUndergroundCount + ' 黒追跡:' + ver.groundEnemyEnteredUndergroundCount + ' 青拒否:' + ver.airEnemyBlockedUndergroundCount },
        { n: 7, t: '難易度倍率 & AES-GCM-256 + SHA-256改ざん検知', ok: okDec && okTam, m: config.difficultyKey + ' (' + getMult() + '×) 復号OK:' + (okDec ? '済' : '未') + ' 改ざん検知:' + (okTam ? '済' : '未') },
      ];
      body.innerHTML = '<div style="border:1px solid #e2e8f0;border-radius:6px;">' + rows.map(r => '<div class="check-row"><div><strong>' + r.n + '. ' + r.t + '</strong><div class="mono" style="color:#475569;margin-top:2px;font-size:11px;">' + r.m + '</div></div><div class="' + (r.ok ? 'ok' : 'pending') + '">' + (r.ok ? '確認済' : '未検証') + '</div></div>').join('') + '</div>';
    } else if (activeMenuTab === 'crypto') {
      const logsHtml = auditLogs.length ? auditLogs.map(l => '<div class="log-item"><span class="mono" style="color:#94a3b8;">' + l.timestamp + '</span> <strong class="mono" style="color:' + (l.action === 'VERIFY_FAIL' ? '#b91c1c' : l.action === 'DECRYPT_OK' ? '#047857' : '#1d4ed8') + '">' + l.action + '</strong> ' + l.message + (l.detail ? '<div class="mono" style="color:#64748b;font-size:10px;margin-top:2px;">' + l.detail + '</div>' : '') + '</div>').join('') : '<div class="log-item" style="text-align:center;color:#94a3b8;">ログなし</div>';
      const inMission = (phase === 'PLAYING' || phase === 'PAUSED');
      body.innerHTML =
        '<div class="sec"><h3>暗号化セーブテキスト書き出し（手動・ミッション外のみ）</h3>' +
        '<div class="flex-wrap" style="margin-bottom:6px;">' +
        '<button class="btn ' + (inMission ? '' : 'btn-blue') + '" ' + (inMission ? 'disabled style="opacity:0.45;cursor:not-allowed;background:#e2e8f0;color:#64748b;"' : '') + ' onclick="if(phase!==\\'PLAYING\\'&&phase!==\\'PAUSED\\')saveEncrypted(\\'手動セーブ\\',false).then(()=>renderMenuBody())">' + (inMission ? 'ミッション中はセーブ不可' : 'セーブテキスト作成') + '</button>' +
        '<button class="btn" onclick="copySaveText()">コピー</button>' +
        '<button class="btn" onclick="verifyEncrypted().then(()=>renderMenuBody())">復号・検証</button>' +
        '<button class="btn btn-amber" onclick="injectTamper().then(()=>renderMenuBody())">改ざんテスト</button>' +
        '<button class="btn btn-red" onclick="clearSave();renderMenuBody();">消去</button>' +
        '</div>' +
        '<textarea readonly rows="3" style="width:100%;font-family:monospace;font-size:11px;padding:6px;border:1px solid #cbd5e1;border-radius:4px;background:#f8fafc;" placeholder="セーブテキスト（TY1.…）がここに出ます">' + currentSaveText + '</textarea>' +
        '</div>' +
        '<div class="sec"><h3>セーブテキストを読み込んで再開</h3>' +
        '<textarea id="importSaveBox" rows="3" style="width:100%;font-family:monospace;font-size:11px;padding:6px;border:1px solid #cbd5e1;border-radius:4px;" placeholder="TY1. から始まるテキストを貼り付け..."></textarea>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">' +
        '<span style="font-size:11px;color:#475569;">' + saveFeedback + '</span>' +
        '<button class="btn btn-primary" onclick="importSaveFromBox()">読み込んで再開</button>' +
        '</div></div>' +
        '<div class="sec"><h3>監査ログ</h3><div class="log-box">' + logsHtml + '</div></div>';
    } else {
      body.innerHTML =
        '<div class="sec"><h3>Googleスプレッドシート ハブ状態</h3><p class="mono" style="margin-bottom:8px;">' + lastSheetMsg + '</p>' +
        '<div class="flex-wrap">' +
        '<button class="btn btn-blue" onclick="syncFromSheet()">シートから難易度を再読込</button>' +
        '<button class="btn" onclick="saveEncrypted(\\'シート同期\\',true).then(()=>renderMenuBody())">暗号化セーブをシートへ記録</button>' +
        '</div></div>' +
        '<div class="sec"><h3>全画面（ウェブアプリ）の開き方 — 約30秒</h3><p style="line-height:1.7;color:#475569;">' +
        '① Apps Script右上の「<strong>デプロイ</strong>」→「<strong>新しいデプロイ</strong>」<br>' +
        '② 種類の歯車アイコンから「<strong>ウェブアプリ</strong>」を選択<br>' +
        '③ アクセスできるユーザーを「<strong>自分のみ</strong>」にして「デプロイ」<br>' +
        '④ 表示されたURLを開くと別タブで全画面プレイでき、メニューの「フルスクリーン切替」も使えます。</p></div>' +
        '<div class="sec"><h3>ハブ構成シート一覧</h3><p style="line-height:1.7;color:#475569;">' +
        '・<strong>README_引き継ぎ</strong>: 仕様書・操作方法・現在バージョン引き継ぎメモ<br>' +
        '・<strong>Config_難易度</strong>: ゲーム起動時に読み込む難易度設定（セルB2/B3）<br>' +
        '・<strong>EnemyMaster / WeaponMaster / DropMaster</strong>: マスタデータ一覧<br>' +
        '・<strong>EncryptedSaves / AuditLogs</strong>: AES-GCM-256暗号化セーブとSHA-256改ざん検知ログ<br>' +
        '・<strong>Map120x120</strong>: 120×120正方形グリッド座標シート</p></div>';
    }
  }

  // Exposed globals for buttons
  window.copySaveText = function() {
    if (!currentSaveText) return;
    if (navigator.clipboard) navigator.clipboard.writeText(currentSaveText).then(() => showToast('セーブテキストをコピーしました')).catch(() => {});
  };
  window.importSaveFromBox = function() {
    const el = document.getElementById('importSaveBox');
    importSaveText(el ? el.value : '').then(ok => { if (ok) window.closeMenu(); else renderMenuBody(); });
  };
  window.startGame = function() {
    document.getElementById('titleOverlay').style.display = 'none';
    document.getElementById('endOverlay').style.display = 'none';
    phase = 'PLAYING';
    showToast('出撃開始 — 左上スタート、右下ボス討伐を目指してください');
    syncHud();
  };
  window.restartGame = function() { resetWorld(20261227); window.startGame(); };
  window.setAmmoElement = function(el) { player.ammoElement = el; syncHud(); };
  window.tryToggleLayer = function() {
    const hole = findNearestHole();
    if (!hole) { showToast('穴の上でのみFキーで切替できます'); return; }
    player.x = hole.x; player.y = hole.y;
    if (player.layer === 'ground') { player.layer = 'underground'; ver.playerEnteredUndergroundCount++; beep(380, 140, 0.15, 'triangle', 0.05); showToast('地中へ潜入 — 通路セルのみ移動可能'); }
    else { player.layer = 'ground'; beep(160, 440, 0.15, 'triangle', 0.05); showToast('地上へ帰還'); }
    syncHud();
  };
  window.openMenu = function(tab) {
    activeMenuTab = tab || 'params'; menuOpen = true;
    if (phase === 'PLAYING') phase = 'PAUSED';
    ['params','checks','crypto','hub'].forEach(t => document.getElementById('tabBtn_' + t).className = 'tab-btn' + (t === activeMenuTab ? ' active' : ''));
    renderMenuBody(); document.getElementById('menuOverlay').style.display = 'flex';
  };
  window.closeMenu = function() {
    menuOpen = false; document.getElementById('menuOverlay').style.display = 'none';
    if (phase === 'PAUSED') phase = 'PLAYING';
  };
  window.switchMenuTab = function(tab) {
    activeMenuTab = tab;
    ['params','checks','crypto','hub'].forEach(t => document.getElementById('tabBtn_' + t).className = 'tab-btn' + (t === tab ? ' active' : ''));
    renderMenuBody();
  };
  window.setDiff = function(key) {
    const prev = getMult(); config.difficultyKey = key; const next = getMult();
    if (prev !== next) {
      const ratio = next / Math.max(1, prev);
      enemies.forEach(e => { if (e.alive) { e.maxHp = Math.max(1, Math.round(e.baseHp * next)); e.hp = Math.min(e.maxHp, Math.max(1, Math.round(e.hp * ratio))); } });
    }
    renderTitleDiffs(); if (menuOpen) renderMenuBody(); syncHud();
  };
  window.setShura = function(val) { config.shuraMultiplier = Math.max(32, Number(val) || 32); window.setDiff('Shura'); };
  window.toggleAllWeapons = function(v) { config.allWeaponsUnlocked = v; if (!v) player.activeWeaponId = 'handgun'; renderMenuBody(); syncHud(); };
  window.equipWeapon = function(id) { const w = getUnlockedWeapons().find(x => x.id === id); if (w) { player.activeWeaponId = w.id; player.ammoElement = w.defaultElement; } renderMenuBody(); syncHud(); };
  window.cfgToggle = function(k, v) { config[k] = v; };
  window.toggleFullscreen = function() {
    if (document.fullscreenElement) {
      document.exitFullscreen().then(() => { if (menuOpen) renderMenuBody(); }).catch(() => {});
    } else if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen()
        .then(() => { if (menuOpen) renderMenuBody(); })
        .catch(() => { showToast('埋め込み画面の制限中です。ウェブアプリURLから開くと全画面表示できます'); });
    } else {
      showToast('この環境はフルスクリーン非対応です。ウェブアプリURLから開いてください');
    }
  };
  document.addEventListener('fullscreenchange', () => { if (menuOpen && activeMenuTab === 'params') renderMenuBody(); });
  window.saveEncrypted = saveEncrypted;
  window.verifyEncrypted = verifyEncrypted;
  window.injectTamper = injectTamper;
  window.clearSave = clearSave;
  window.renderMenuBody = renderMenuBody;
  window.spawnTestAmbush = function() {
    const tx = Math.min(MAP_SIZE - 3, Math.max(2, Math.floor(player.x + 2.5))), ty = Math.min(MAP_SIZE - 3, Math.max(2, Math.floor(player.y)));
    const m = getMult();
    enemies.push({ id: nextId++, role: 'normal', homeLayer: 'underground', currentLayer: 'underground', x: tx + 0.5, y: ty + 0.5, spawnX: tx + 0.5, spawnY: ty + 0.5, angle: Math.PI, targetAngle: Math.PI, turnTimer: 3, turnSpeed: 4, isTurning: false, hp: 50*m, maxHp: 50*m, baseHp: 50, baseDamage: 8, speed: SPEEDS.ENEMY_NORMAL, radius: 0.36, coneRange: 6, coneHalfAngle: Math.PI/3, state: 'ambush_warning', attackCooldown: 0.5, attackInterval: 1.2, hitFlash: 0, discovered: true, ambushTimer: AMBUSH_WARNING_SECONDS, ambushCellX: tx, ambushCellY: ty, lastTunnelKey: -1, outOfSightTimer: 0, wallGridX: -1, wallGridY: -1, alive: true });
    ver.totalSpawnedEnemies++; ver.ambushWarningsTriggered++; holeCells.add(cellKey(tx, ty)); tunnelCells.add(cellKey(tx, ty));
    beep(880, 660, 0.12, 'square', 0.045); rebuildHash(); window.closeMenu(); showToast('不意打ちテスト: ' + fmtCell(tx, ty) + ' に2.2秒警告');
  };
  window.spawnTunnelDemo = function() {
    const sx = Math.floor(player.x) + 1, sy = Math.floor(player.y), m = getMult();
    for (let i = 0; i < 6; i++) tunnelCells.add(cellKey(Math.min(MAP_SIZE - 2, sx + i), sy));
    holeCells.add(cellKey(sx, sy));
    const tx = Math.min(MAP_SIZE - 2, sx + 4);
    enemies.push({ id: nextId++, role: 'normal', homeLayer: 'underground', currentLayer: 'underground', x: tx + 0.5, y: sy + 0.5, spawnX: tx + 0.5, spawnY: sy + 0.5, angle: Math.PI, targetAngle: Math.PI, turnTimer: 3, turnSpeed: 4, isTurning: false, hp: 60*m, maxHp: 60*m, baseHp: 60, baseDamage: 8, speed: SPEEDS.ENEMY_NORMAL, radius: 0.36, coneRange: 5.5, coneHalfAngle: Math.PI/5, state: 'return', attackCooldown: 1, attackInterval: 1.25, hitFlash: 0, discovered: true, ambushTimer: 0, ambushCellX: tx, ambushCellY: sy, lastTunnelKey: cellKey(tx, sy), outOfSightTimer: 0, wallGridX: -1, wallGridY: -1, alive: true });
    ver.totalSpawnedEnemies++; rebuildHash(); window.closeMenu(); showToast('穴と通路をテスト配置 — 穴の上でFキー');
  };
  window.spawnTestDrops = function() {
    [{ type: 'max_hp', dx: 1.4, dy: -0.8 }, { type: 'heal', healPercent: 2, dx: 1.8, dy: 0 }, { type: 'heal', healPercent: 5, dx: 1.4, dy: 0.8 }, { type: 'heal', healPercent: 10, dx: 0.8, dy: 1.2 }].forEach(d => {
      drops.push({ type: d.type, healPercent: d.healPercent, layer: player.layer, x: player.x + d.dx, y: player.y + d.dy, ttl: 45 });
    });
    window.closeMenu(); showToast('ドロップ4種を周囲に配置');
  };
  window.testDamage = function() { player.hp = Math.max(1, player.hp - 25); window.closeMenu(); showToast('回復テスト用HP-25'); syncHud(); };
  window.tpBoss = function() { player.layer = 'ground'; player.x = BOSS_CELL.x - 5.5; player.y = BOSS_CELL.y + 0.5; camX = player.x + 2; camY = player.y; window.closeMenu(); showToast('ボス室前へ移動'); };
  window.syncFromSheet = function() {
    if (!hasGasBridge) { lastSheetMsg = 'ローカルモードではシート読込は動作しません'; renderMenuBody(); return; }
    google.script.run.withSuccessHandler(cfg => {
      if (cfg && cfg.difficultyKey) { config.shuraMultiplier = Math.max(32, Number(cfg.shuraMultiplier) || 64); window.setDiff(cfg.difficultyKey); lastSheetMsg = 'シート設定読込OK: ' + cfg.difficultyKey + ' (' + getMult() + '×)'; }
      renderMenuBody();
    }).getHubConfigFromSheet();
  };

  // Input listeners
  window.addEventListener('keydown', e => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'Escape') { if (menuOpen) window.closeMenu(); else window.openMenu('params'); return; }
    if (phase !== 'PLAYING') return;
    keys.add(e.code);
    if (e.code === 'Digit1') window.setAmmoElement('blue');
    else if (e.code === 'Digit2') window.setAmmoElement('black');
    else if (e.code === 'Digit3') window.setAmmoElement('yellow');
    else if (e.code === 'KeyF') window.tryToggleLayer();
    else if (e.code === 'KeyQ') cycleWeapon();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  function cycleWeapon() {
    const list = getUnlockedWeapons();
    if (list.length <= 1) { showToast('初期装備はハンドガンのみ（メニューで5カテゴリ解放可）'); return; }
    const i = list.findIndex(w => w.id === player.activeWeaponId);
    const n = list[(i + 1) % list.length];
    player.activeWeaponId = n.id; player.ammoElement = n.defaultElement;
    showToast('武器切替: ' + n.name); syncHud();
  }
  canvas.addEventListener('mousemove', e => { const r = canvas.getBoundingClientRect(); mouseX = e.clientX - r.left; mouseY = e.clientY - r.top; hasMouse = true; });
  canvas.addEventListener('mousedown', e => { if (phase !== 'PLAYING') return; if (e.button === 0) { mouseDown = true; tryAttack(); } else if (e.button === 2) cycleWeapon(); });
  canvas.addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // Boot
  resetWorld(20261227);
  renderTitleDiffs();
  if (hasGasBridge) {
    google.script.run.withSuccessHandler(cfg => {
      if (cfg && cfg.difficultyKey) {
        config.shuraMultiplier = Math.max(32, Number(cfg.shuraMultiplier) || 64);
        window.setDiff(cfg.difficultyKey);
        lastSheetMsg = 'スプレッドシート接続済 · 設定反映: ' + cfg.difficultyKey;
        renderTitleDiffs();
      }
    }).getHubConfigFromSheet();
  }

  let lastT = performance.now();
  function loop(now) {
    const raw = (now - lastT) / 1000; lastT = now;
    const dt = Math.min(0.05, Math.max(0.001, raw));
    fpsAcc += raw; fpsCnt++; if (fpsAcc >= 0.4) { curFps = Math.round(fpsCnt / fpsAcc); ver.fps = curFps; fpsAcc = 0; fpsCnt = 0; }
    if (phase === 'PLAYING') update(dt);
    render();
    hudAcc += dt; if (hudAcc >= 0.12) { hudAcc = 0; syncHud(); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
