import React, { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  Link2,
  LogOut,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { canClassEquipWeapon, getWeaponById } from '../game/catalog';
import type { DriveUserSummary } from '../game/googleDrive';
import {
  DIFFICULTY_PRESETS,
  DifficultyKey,
  EncryptedEnvelope,
  GameConfig,
  HudSnapshot,
  SaveAuditLog,
  SPEEDS,
  WEAPON_CATALOG,
} from '../game/types';

export type MenuTab = 'params' | 'checks' | 'crypto' | 'gas' | 'share';

interface MenuModalProps {
  open: boolean;
  initialTab?: MenuTab;
  inMission: boolean;
  isCreatorMode: boolean;
  sharedPlayerUrl: string;
  isPreviewingPlayerMode?: boolean;
  onPreviewPlayerMode?: () => void;
  onExitPreviewPlayerMode?: () => void;
  config: GameConfig;
  hud: HudSnapshot;
  envelope: EncryptedEnvelope | null;
  saveText: string;
  saveFeedback: string;
  auditLogs: SaveAuditLog[];
  onClose: () => void;
  onRetreatMission?: () => void;
  onReturnToHub?: () => void;
  onUpdateConfig: (partial: Partial<GameConfig>) => void;
  onResetWorld: () => void;
  onSelectWeapon: (id: string) => void;
  onSpawnAmbush: () => void;
  onSpawnTunnelDemo: () => void;
  onSpawnDrops: () => void;
  onSpawnEquipAndAmmo: () => void;
  onDamageTest: () => void;
  onTeleportMidBoss: () => void;
  onTeleportBoss: () => void;
  onSaveNow: () => Promise<string | null> | void;
  onImportSaveText: (text: string) => Promise<boolean>;
  onVerifyNow: () => void;
  onInjectTamper: () => void;
  onClearSave: () => void;
  isFullscreen?: boolean;
  fsNote?: string;
  onToggleFullscreen?: () => void;
  driveUser?: DriveUserSummary | null;
  driveAutoSync?: boolean;
  driveBusy?: boolean;
  driveStatus?: string;
  driveError?: string;
  driveLastSavedAt?: string;
  driveFileExists?: boolean | null;
  onDriveSignIn?: () => void;
  onDriveSignOut?: () => void;
  onDriveSave?: () => void;
  onDriveLoad?: () => void;
  onToggleDriveAutoSync?: (next: boolean) => void;
}

export const MenuModal: React.FC<MenuModalProps> = ({
  open,
  initialTab = 'params',
  inMission,
  isCreatorMode,
  sharedPlayerUrl,
  isPreviewingPlayerMode = false,
  onPreviewPlayerMode,
  onExitPreviewPlayerMode,
  config,
  hud,
  envelope,
  saveText,
  saveFeedback,
  auditLogs,
  onClose,
  onRetreatMission,
  onReturnToHub,
  onUpdateConfig,
  onResetWorld,
  onSelectWeapon,
  onSpawnAmbush,
  onSpawnTunnelDemo,
  onSpawnDrops,
  onSpawnEquipAndAmmo,
  onDamageTest,
  onTeleportMidBoss,
  onTeleportBoss,
  onSaveNow,
  onImportSaveText,
  onVerifyNow,
  onInjectTamper,
  onClearSave,
  isFullscreen: isFullscreenProp,
  fsNote: fsNoteProp,
  onToggleFullscreen: onToggleFullscreenProp,
  driveUser = null,
  driveAutoSync = true,
  driveBusy = false,
  driveStatus = '',
  driveError = '',
  driveLastSavedAt = '',
  driveFileExists = null,
  onDriveSignIn,
  onDriveSignOut,
  onDriveSave,
  onDriveLoad,
  onToggleDriveAutoSync,
}) => {
  const [activeTab, setActiveTab] = useState<MenuTab>(initialTab);
  const [confirmDriveOverwrite, setConfirmDriveOverwrite] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedSave, setCopiedSave] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);
  const [gasCode, setGasCode] = useState<string>('');
  const [gasLoading, setGasLoading] = useState(false);
  const [importInput, setImportInput] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [savedFileNote, setSavedFileNote] = useState('');
  const [importFileNote, setImportFileNote] = useState('');
  const [localIsFullscreen, setLocalIsFullscreen] = useState(false);
  const [localFsNote, setLocalFsNote] = useState('');
  const isFullscreen = isFullscreenProp ?? localIsFullscreen;
  const fsNote = fsNoteProp ?? localFsNote;
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrTargetUrl, setQrTargetUrl] = useState(sharedPlayerUrl);

  useEffect(() => {
    setQrTargetUrl(sharedPlayerUrl);
  }, [sharedPlayerUrl]);

  useEffect(() => {
    if (!open) return;
    if (!isCreatorMode && (initialTab === 'checks' || initialTab === 'gas' || initialTab === 'share')) {
      setActiveTab('params');
    } else {
      setActiveTab(initialTab);
    }
  }, [open, initialTab, isCreatorMode]);

  useEffect(() => {
    const target = (qrTargetUrl || sharedPlayerUrl).trim();
    if (!open || !isCreatorMode || activeTab !== 'share' || !target) return;
    let cancelled = false;
    import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(target, {
          width: 240,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: { dark: '#0f172a', light: '#ffffff' },
        })
      )
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, isCreatorMode, activeTab, qrTargetUrl, sharedPlayerUrl]);

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = 'sheetant-share-qr.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  useEffect(() => {
    if (!open || !isCreatorMode || activeTab !== 'gas' || gasCode) return;
    let cancelled = false;
    setGasLoading(true);
    import('../game/gasTemplate')
      .then((mod) => {
        if (!cancelled) setGasCode(mod.GAS_CODE_TEMPLATE);
      })
      .finally(() => {
        if (!cancelled) setGasLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, isCreatorMode, activeTab, gasCode]);

  useEffect(() => {
    if (isFullscreenProp !== undefined) return;
    const onFsChange = () => {
      setLocalIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isFullscreenProp]);

  const handleToggleFullscreen = async () => {
    if (onToggleFullscreenProp) {
      onToggleFullscreenProp();
      return;
    }
    setLocalFsNote('');
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        const target = document.documentElement;
        if (!target.requestFullscreen) {
          setLocalFsNote('この環境ではフルスクリーン非対応です。ウェブアプリURLから開いてください。');
          return;
        }
        await target.requestFullscreen();
      }
    } catch {
      setLocalFsNote('埋め込み画面の制限で切り替えできませんでした。ウェブアプリURLから開くと全画面表示できます。');
    }
  };

  if (!open) return null;

  const handleCopyTextFallback = (text: string, onDone: () => void) => {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    onDone();
  };

  const handleCopyGas = async () => {
    if (!gasCode) return;
    try {
      await navigator.clipboard.writeText(gasCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      handleCopyTextFallback(gasCode, () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      });
    }
  };

  const handleDownloadGas = () => {
    if (!gasCode) return;
    const blob = new Blob([gasCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '単身勇者_Code.gs';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(sharedPlayerUrl);
      setCopiedShareUrl(true);
      setTimeout(() => setCopiedShareUrl(false), 1800);
    } catch {
      handleCopyTextFallback(sharedPlayerUrl, () => {
        setCopiedShareUrl(true);
        setTimeout(() => setCopiedShareUrl(false), 1800);
      });
    }
  };

  const handleCopySaveText = async () => {
    if (!saveText) return;
    try {
      await navigator.clipboard.writeText(saveText);
      setCopiedSave(true);
      setTimeout(() => setCopiedSave(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = saveText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedSave(true);
      setTimeout(() => setCopiedSave(false), 1800);
    }
  };

  const buildSaveFilename = (date = new Date()): string => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const yyyy = date.getFullYear();
    const mm = pad(date.getMonth() + 1);
    const dd = pad(date.getDate());
    const hh = pad(date.getHours());
    const min = pad(date.getMinutes());
    return `${yyyy}${mm}${dd}${hh}${min}_tanshin.txt`;
  };

  const triggerTextDownload = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadSaveText = async () => {
    let textToSave = saveText;
    if (!textToSave) {
      if (inMission) return;
      const generated = await onSaveNow();
      if (!generated) return;
      textToSave = generated;
    }
    const filename = buildSaveFilename();
    triggerTextDownload(textToSave, filename);
    setSavedFileNote(`保存しました: ${filename}`);
  };

  const handleImportSubmit = async () => {
    setImportBusy(true);
    setImportFileNote('');
    try {
      const ok = await onImportSaveText(importInput);
      if (ok) {
        setImportInput('');
        onClose();
      }
    } finally {
      setImportBusy(false);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const text = reader.result;
      setImportInput(text);
      setImportBusy(true);
      setImportFileNote(`読み込み中: ${file.name}`);
      try {
        const ok = await onImportSaveText(text);
        if (ok) {
          setImportInput('');
          setImportFileNote(`読み込み完了: ${file.name}`);
          onClose();
        } else {
          setImportFileNote(`検証に失敗しました: ${file.name}`);
        }
      } finally {
        setImportBusy(false);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const v = hud.verification;
  const hasTamperVerifyFail = auditLogs.some((l) => l.action === 'VERIFY_FAIL');
  const hasDecryptOk = auditLogs.some((l) => l.action === 'DECRYPT_OK');

  const checks = [
    {
      num: 1,
      title: '120×120 軍隊アリの巣 & 敵1,200体以上',
      passed: v.totalSpawnedEnemies >= 1200,
      metric: `総数 ${v.totalSpawnedEnemies}体 · 壁 ${v.wallCount}体 · 描画 ${v.renderedEnemiesLastFrame}体 · ${v.fps} FPS`,
      detail: '空間ハッシュと画面外カリングで軽量動作。壁は外周から削って進めるenemy(wall)で構成。',
    },
    {
      num: 2,
      title: '速度1/3規定値（自機 / 通常敵 / 各弾速）',
      passed: true,
      metric: `自機 ${SPEEDS.PLAYER.toFixed(2)} · 敵 ${SPEEDS.ENEMY_NORMAL.toFixed(1)} · HG弾 ${SPEEDS.HANDGUN_BULLET.toFixed(2)} · 敵弾 ${SPEEDS.ENEMY_BULLET.toFixed(1)} · ボス弾 ${SPEEDS.BOSS_BULLET.toFixed(1)} マス/秒`,
      detail: '1マス=1m基準。初期装備ハンドガンは射程3m、固定ダメージ、クリティカル・距離減衰なし。',
    },
    {
      num: 3,
      title: '弾属性・命中マトリクス（青 / 黒 / 黄）',
      passed:
        v.hitsBlueOnAir + v.hitsBlueOnGround > 0 ||
        v.hitsBlackOnGround > 0 ||
        v.hitsYellowOnUnderground > 0,
      metric: `青→空:${v.hitsBlueOnAir} / 地上:${v.hitsBlueOnGround} · 黒→地上:${v.hitsBlackOnGround} (空無効:${v.blockedBlackOnAir}) · 黄→地中:${v.hitsYellowOnUnderground} (地上無効:${v.blockedYellowOnGround})`,
      detail: '青は空・地上両対応、黒は地上のみ、黄は潜伏中の地中のみ命中（地上出現中の地中敵は青・黒で命中）。',
    },
    {
      num: 4,
      title: '扇形索敵・90°旋回 & 死角被弾旋回',
      passed: v.blindSpotTurnsTriggered > 0,
      metric: `死角被弾旋回 ${v.blindSpotTurnsTriggered}回 · 待機旋回間隔 2.3〜3.8秒`,
      detail: '待機中は常時表示の扇形索敵を90°ずつ滑らかに旋回。死角攻撃時は即追跡せず攻撃方向へ旋回開始。',
    },
    {
      num: 5,
      title: '地中ステルス・2.2秒不意打ち警告・通路生成',
      passed: v.ambushWarningsTriggered > 0 && v.tunnelCellCount > 0,
      metric: `不意打ち警告 ${v.ambushWarningsTriggered}回 · 生成通路 ${v.tunnelCellCount}マス · 穴 ${v.holeCount}箇所`,
      detail: '初期通路は0マス。地中敵は観測されるまで完全非表示、初回発見時は2.2秒の「!」警告後に出現（地上=黄 / 地下=茶）。',
    },
    {
      num: 6,
      title: 'Fキー地下潜入・通路制限・レイヤー追跡規則',
      passed: v.playerEnteredUndergroundCount > 0,
      metric: `地下潜入 ${v.playerEnteredUndergroundCount}回 · 黒敵地下追跡 ${v.groundEnemyEnteredUndergroundCount}回 · 青空敵進入拒否 ${v.airEnemyBlockedUndergroundCount}回`,
      detail: '穴の上でFキーを押すと地下へ。自機は掘削済み通路のみ移動可。黒敵は地下追跡可、青空敵は地下進入不可。',
    },
    {
      num: 7,
      title: '難易度倍率 & AES-GCM-256 + SHA-256 改ざん検知',
      passed: hasDecryptOk && hasTamperVerifyFail,
      metric: `現在 ${config.difficultyKey} (${hud.effectiveMultiplier}倍) · 復号OK:${hasDecryptOk ? '済' : '未'} · 改ざん検知:${hasTamperVerifyFail ? '済' : '未'}`,
      detail: 'VeryEasy(1倍)〜Lunatic(32倍)・修羅モード(32倍以上任意)対応。Web Crypto API暗号化保存と改ざんテストを実装。',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-300 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex items-baseline gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              {isCreatorMode ? 'テスト環境メニュー' : 'メニュー'}
            </h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {hud.cellLabel} · {hud.playerLayer === 'ground' ? '地上' : '地中'} · {hud.effectiveMultiplier}倍
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition-colors"
            aria-label="閉じる"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-5 pt-2">
          {(isCreatorMode
            ? ([
                { id: 'params', label: 'パラメータ設定' },
                { id: 'checks', label: '検証チェック (7)' },
                { id: 'crypto', label: 'セーブ / ロード' },
                { id: 'gas', label: '制作者用 Code.gs' },
                { id: 'share', label: '共有リンク' },
              ] as Array<{ id: MenuTab; label: string }>)
            : ([
                { id: 'params', label: '設定' },
                { id: 'crypto', label: 'セーブ / ロード' },
              ] as Array<{ id: MenuTab; label: string }>)
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap shrink-0 border-b-2 px-4 py-2 text-xs font-medium transition-colors ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="sheet-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4 pb-10 text-sm text-slate-800">
          {activeTab === 'params' && (
            <div className="space-y-6">
              {/* Difficulty */}
              <section className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    難易度倍率（敵HP・攻撃力共通）
                  </h3>
                  <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                    適用中: {hud.effectiveMultiplier}倍
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {DIFFICULTY_PRESETS.map((preset) => {
                    const active = config.difficultyKey === preset.key;
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() =>
                          onUpdateConfig({ difficultyKey: preset.key as DifficultyKey })
                        }
                        className={`rounded-md border px-2 py-2 text-center transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-semibold whitespace-nowrap">
                          {preset.label}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                          {preset.key === 'Shura'
                            ? `${Math.max(32, config.shuraMultiplier)}×+`
                            : `${preset.multiplier}×`}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {config.difficultyKey === 'Shura' && (
                  <div className="flex items-center gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
                    <label className="text-xs font-medium text-slate-700 whitespace-nowrap">
                      修羅倍率 (32倍以上):
                    </label>
                    <input
                      type="range"
                      min={32}
                      max={512}
                      step={1}
                      value={Math.max(32, config.shuraMultiplier)}
                      onChange={(e) =>
                        onUpdateConfig({ shuraMultiplier: Number(e.target.value) })
                      }
                      className="flex-1 accent-blue-600"
                    />
                    <input
                      type="number"
                      min={32}
                      max={10000}
                      value={Math.max(32, config.shuraMultiplier)}
                      onChange={(e) =>
                        onUpdateConfig({
                          shuraMultiplier: Math.max(32, Number(e.target.value) || 32),
                        })
                      }
                      className="w-24 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-right tabular-nums"
                    />
                  </div>
                )}
              </section>

              <hr className="border-slate-200" />

              {/* Weapons 5 categories */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {isCreatorMode ? '武器拡張構造（5カテゴリ）' : '装備一覧'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {isCreatorMode
                        ? '初期装備はハンドガンのみ。検証用に他4カテゴリを解放して右クリック切替できます。'
                        : '初期装備はハンドガンのみ（右クリックで武器切替）。'}
                    </p>
                  </div>
                  {isCreatorMode && (
                    <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={config.allWeaponsUnlocked}
                        onChange={(e) =>
                          onUpdateConfig({ allWeaponsUnlocked: e.target.checked })
                        }
                        className="h-4 w-4 accent-blue-600"
                      />
                      全カテゴリ解放テスト
                    </label>
                  )}
                </div>
                <div className="overflow-hidden rounded-md border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-medium">武器名</th>
                        <th className="px-3 py-2 font-medium">カテゴリ</th>
                        <th className="px-3 py-2 font-medium">既定属性</th>
                        <th className="px-3 py-2 font-medium text-right">威力 / 射程</th>
                        <th className="px-3 py-2 font-medium text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {WEAPON_CATALOG.filter((w) => {
                        const eff = getWeaponById(w.id);
                        if (!canClassEquipWeapon(eff, hud.bodyClass)) return false;
                        const unlocked = eff.unlockedByDefault || config.allWeaponsUnlocked;
                        return unlocked || hud.activeWeaponId === eff.id;
                      })
                        .filter(
                          (w) =>
                            w.unlockedByDefault ||
                            hud.activeWeaponId === w.id ||
                            (w.variantIndex === 0 && w.tierIndex === 0)
                        )
                        .map((w) => {
                          const eff = getWeaponById(w.id);
                          const unlocked = eff.unlockedByDefault || config.allWeaponsUnlocked;
                          const equipped = hud.activeWeaponId === w.id;
                          return (
                          <tr key={w.id} className={equipped ? 'bg-blue-50/60' : 'bg-white'}>
                            <td className="px-3 py-2 font-medium text-slate-900">
                              {w.name}
                            </td>
                            <td className="px-3 py-2 text-slate-600">{w.categoryLabel}</td>
                            <td className="px-3 py-2 text-slate-600">
                              {w.elementless
                                ? '無属性 (全層)'
                                : w.defaultElement === 'blue'
                                ? '青 (空+地上)'
                                : w.defaultElement === 'black'
                                ? '黒 (地上)'
                                : '黄 (地中)'}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                              {w.damage} / {w.range.toFixed(1)}m
                            </td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                disabled={!unlocked || equipped}
                                onClick={() => onSelectWeapon(w.id)}
                                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                                  equipped
                                    ? 'bg-blue-600 text-white'
                                    : unlocked
                                    ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                    : 'text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                {equipped ? '装備中' : unlocked ? '装備' : '未解放'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-slate-500">
                  ※ 全 {WEAPON_CATALOG.length} 種の詳細編集・テスト装備は上部切替の「武器・体設定」画面から行えます。
                </p>
              </section>

              <hr className="border-slate-200" />

              {/* Display & Layer Toggles */}
              <section className="space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  表示・レイヤー・ズーム設定
                </h3>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-700">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.showGroundLayer}
                      onChange={(e) => onUpdateConfig({ showGroundLayer: e.target.checked })}
                      className="accent-blue-600"
                    />
                    地上レイヤー (黒)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.showAirLayer}
                      onChange={(e) => onUpdateConfig({ showAirLayer: e.target.checked })}
                      className="accent-blue-600"
                    />
                    空レイヤー (青)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.showUndergroundLayer}
                      onChange={(e) =>
                        onUpdateConfig({ showUndergroundLayer: e.target.checked })
                      }
                      className="accent-blue-600"
                    />
                    地中レイヤー (黄/茶)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.showGridHeaders}
                      onChange={(e) => onUpdateConfig({ showGridHeaders: e.target.checked })}
                      className="accent-blue-600"
                    />
                    行列ヘッダ (A-DP / 1-120)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={config.soundEnabled}
                      onChange={(e) => onUpdateConfig({ soundEnabled: e.target.checked })}
                      className="accent-blue-600"
                    />
                    効果音
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(config.bgmMuted)}
                      onChange={(e) => onUpdateConfig({ bgmMuted: e.target.checked })}
                      className="accent-blue-600"
                    />
                    BGMミュート
                  </label>
                  {isCreatorMode && (
                    <label className="flex cursor-pointer items-center gap-2 text-amber-800">
                      <input
                        type="checkbox"
                        checked={config.debugRevealStealth}
                        onChange={(e) =>
                          onUpdateConfig({ debugRevealStealth: e.target.checked })
                        }
                        className="accent-amber-600"
                      />
                      ステルス地中敵を透過表示 (検証用)
                    </label>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <span className="text-xs text-slate-600 whitespace-nowrap">BGM音量:</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((config.bgmVolume ?? 0.35) * 100)}
                    onChange={(e) => onUpdateConfig({ bgmVolume: Number(e.target.value) / 100 })}
                    className="w-40 accent-blue-600"
                  />
                  <span className="w-10 font-mono text-xs tabular-nums text-slate-700">
                    {Math.round((config.bgmVolume ?? 0.35) * 100)}%
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs text-slate-600 mr-1">セル拡大率:</span>
                  {[0.75, 1.0, 1.25].map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => onUpdateConfig({ zoom: z })}
                      className={`rounded border px-3 py-1 font-mono text-xs tabular-nums transition-colors ${
                        config.zoom === z
                          ? 'border-blue-600 bg-blue-50 text-blue-800 font-semibold'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {Math.round(z * 100)}%
                    </button>
                  ))}
                  <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 className="h-3.5 w-3.5" />
                        フルスクリーン解除
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5" />
                        フルスクリーン
                      </>
                    )}
                  </button>
                </div>
                {fsNote && (
                  <p className="text-xs text-amber-800">{fsNote}</p>
                )}
              </section>

              <hr className="border-slate-200" />

              {isCreatorMode ? (
                <section className="space-y-2.5">
                  <h3 className="text-sm font-semibold text-slate-900">
                    検証アクション（即時配置・移動）
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSpawnAmbush();
                        onClose();
                      }}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      不意打ち2.2秒警告を発生
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSpawnTunnelDemo();
                        onClose();
                      }}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      出入口穴＋通路＋潜伏敵を配置
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSpawnDrops();
                        onClose();
                      }}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      ドロップアイテム配置 (最大HP+1 / 2・5・10%)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDamageTest();
                        onClose();
                      }}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      回復テスト用にHP-25
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSpawnEquipAndAmmo();
                        onClose();
                      }}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      装備＆弾ドロップ配置
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTeleportMidBoss();
                        onClose();
                      }}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      中ボス前へ移動 (部位破壊)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTeleportBoss();
                        onClose();
                      }}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      右下ボス室前へ移動
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetWorld();
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      マップを初期リセット
                    </button>
                  </div>
                </section>
              ) : (
                <section className="flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-500">
                    現在の進行を破棄して、スタート地点からやり直します。
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetWorld();
                      onClose();
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    最初からやり直す
                  </button>
                </section>
              )}
            </div>
          )}

          {isCreatorMode && activeTab === 'checks' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>主要仕様7項目のリアルタイム検証ステータス</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  達成 {checks.filter((c) => c.passed).length} / 7
                </span>
              </div>
              <div className="divide-y divide-slate-200 rounded-md border border-slate-200">
                {checks.map((c) => (
                  <div key={c.num} className="flex items-start justify-between gap-4 p-3.5">
                    <div className="space-y-1 min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {c.num}. {c.title}
                      </div>
                      <div className="font-mono text-xs text-slate-700 tabular-nums">
                        {c.metric}
                      </div>
                      <div className="text-xs text-slate-500">{c.detail}</div>
                    </div>
                    <div
                      className={`shrink-0 whitespace-nowrap font-mono text-xs font-semibold ${
                        c.passed ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {c.passed ? '確認済' : '未検証'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'crypto' && (
            <div className="space-y-5">
              {/* Google Drive Cloud Save Section (Optional — game remains playable without sign-in) */}
              <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Cloud className="h-4 w-4 text-blue-700" />
                      <h3 className="text-sm font-semibold text-slate-900">
                        Google ドライブ連携（自動セーブ／自動ロード）
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600">
                      あなたのGoogleドライブ内の専用ファイル（<span className="font-mono">tanshin-yusha-save.txt</span>）のみを安全に保存・読込します。連携しない場合も、下のテキスト書き出し・読み込みで遊べます。
                    </p>
                  </div>
                  {!driveUser || !driveUser.hasToken ? (
                    <button
                      type="button"
                      disabled={driveBusy}
                      onClick={() => onDriveSignIn?.()}
                      className="inline-flex h-10 items-center gap-2.5 rounded-full border border-[#747775] bg-white px-4 text-sm font-medium text-[#1F1F1F] shadow-sm hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                    >
                      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z" />
                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.11A12 12 0 0 0 12 24z" />
                        <path fill="#FBBC05" d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28V6.61H1.26A12 12 0 0 0 0 12c0 1.94.46 3.77 1.26 5.39l4.01-3.11z" />
                        <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.26 6.61l4.01 3.11C6.22 6.87 8.87 4.76 12 4.76z" />
                      </svg>
                      {driveUser ? 'Googleドライブに再接続' : 'Sign in with Google'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={driveBusy}
                      onClick={() => onDriveSignOut?.()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      連携解除
                    </button>
                  )}
                </div>

                {driveUser && (
                  <div className="space-y-2.5 border-t border-blue-200/80 pt-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-800">
                        接続中: {driveUser.email || driveUser.displayName}
                        {!driveUser.hasToken && (
                          <span className="ml-2 font-semibold text-amber-700">（権限の再ログインが必要です）</span>
                        )}
                      </span>
                      <label className="inline-flex items-center gap-2 cursor-pointer select-none font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={driveAutoSync}
                          onChange={(e) => onToggleDriveAutoSync?.(e.target.checked)}
                          className="h-4 w-4 accent-blue-600"
                        />
                        自動セーブ／自動ロードを有効にする
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={driveBusy || inMission || !driveUser.hasToken}
                        onClick={() => {
                          if (driveFileExists === false) {
                            onDriveSave?.();
                          } else {
                            setConfirmDriveOverwrite(true);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {driveFileExists === false ? 'ドライブに新規保存' : '今すぐドライブへ保存'}
                      </button>
                      <button
                        type="button"
                        disabled={driveBusy || !driveUser.hasToken}
                        onClick={() => onDriveLoad?.()}
                        className="inline-flex items-center gap-1.5 rounded-md border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-40"
                      >
                        <Download className="h-3.5 w-3.5" />
                        ドライブから読み込み
                      </button>
                      {driveLastSavedAt && (
                        <span className="font-mono text-[11px] text-slate-600">
                          最終同期: {new Date(driveLastSavedAt).toLocaleString('ja-JP')}
                        </span>
                      )}
                    </div>

                    {confirmDriveOverwrite && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                        <span>
                          {driveFileExists === true
                            ? 'Googleドライブ上のセーブデータを現在の進行状況で上書きしますか？'
                            : 'Googleドライブにセーブデータを保存しますか？（既存ファイルがある場合は上書きされます）'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDriveOverwrite(false);
                              onDriveSave?.();
                            }}
                            className="rounded bg-blue-600 px-2.5 py-1 font-semibold text-white hover:bg-blue-700"
                          >
                            {driveFileExists === true ? '上書き保存する' : '保存する'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDriveOverwrite(false)}
                            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-50"
                          >
                            キャンセル
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {driveStatus && (
                  <div className="text-xs font-medium text-emerald-800">{driveStatus}</div>
                )}
                {driveError && (
                  <div className="text-xs font-medium text-red-700">{driveError}</div>
                )}
              </div>

              <hr className="border-slate-200" />

              {/* Export Section */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      暗号化セーブテキスト書き出し（手動・非ミッション時のみ）
                    </h3>
                    <p className="text-xs text-slate-500">
                      {inMission
                        ? 'ミッション中はセーブできません（拠点またはクリア後に書き出しできます）。'
                        : 'テキストを表示したうえで「ファイル保存（テキスト形式）」を押すと、年月日＋24時間時刻_tanshin.txt で保存できます。'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={inMission}
                      onClick={() => {
                        setSavedFileNote('');
                        void onSaveNow();
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                        inMission
                          ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      <Database className="h-3.5 w-3.5" />
                      {inMission ? 'ミッション中はセーブ不可' : 'セーブテキストを作成'}
                    </button>
                    <button
                      type="button"
                      disabled={!saveText}
                      onClick={handleCopySaveText}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40"
                    >
                      {copiedSave ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedSave ? 'コピー完了' : 'コピー'}
                    </button>
                    <button
                      type="button"
                      disabled={inMission && !saveText}
                      onClick={() => void handleDownloadSaveText()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      ファイル保存（テキスト形式）
                    </button>
                  </div>
                </div>
                <textarea
                  readOnly
                  value={saveText}
                  placeholder="「セーブテキストを作成」または「ファイル保存（テキスト形式）」を押すと、ここに暗号化テキスト（TY1.…）が表示されます。"
                  rows={3}
                  className="w-full rounded-md border border-slate-300 bg-slate-50 p-2.5 font-mono text-[11px] leading-relaxed text-slate-800 focus:outline-none"
                />
                {savedFileNote && (
                  <div className="font-mono text-[11px] font-medium text-emerald-700">
                    {savedFileNote}
                  </div>
                )}
              </div>

              <hr className="border-slate-200" />

              {/* Import Section */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      セーブテキストを読み込んで再開
                    </h3>
                    <p className="text-xs text-slate-500">
                      「ファイルから読み込み」で保存した .txt ファイルを選ぶか、テキストを貼り付けると改ざん検証後に再開できます。
                    </p>
                  </div>
                  <label
                    className={`inline-flex items-center gap-1.5 rounded-md border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 ${
                      importBusy ? 'pointer-events-none opacity-50' : 'cursor-pointer'
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    ファイルから読み込み
                    <input
                      type="file"
                      accept=".txt,text/plain"
                      disabled={importBusy}
                      onChange={handleImportFile}
                      className="hidden"
                    />
                  </label>
                </div>
                <textarea
                  value={importInput}
                  onChange={(e) => setImportInput(e.target.value)}
                  placeholder="TY1. から始まるセーブテキストをここに貼り付け..."
                  rows={3}
                  className="w-full rounded-md border border-slate-300 bg-white p-2.5 font-mono text-[11px] leading-relaxed text-slate-900 focus:border-blue-500 focus:outline-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    {importFileNote || saveFeedback}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {isCreatorMode && (
                      <>
                        <button
                          type="button"
                          onClick={onVerifyNow}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          復号・検証
                        </button>
                        <button
                          type="button"
                          onClick={onInjectTamper}
                          className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          改ざんテスト
                        </button>
                        <button
                          type="button"
                          onClick={onClearSave}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          消去
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={importBusy || !importInput.trim()}
                      onClick={() => void handleImportSubmit()}
                      className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                    >
                      {importBusy ? '検証中...' : '読み込んで再開'}
                    </button>
                  </div>
                </div>
              </div>

              {isCreatorMode && envelope && (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-[11px]">
                  <dl className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    <div>
                      <dt className="text-slate-500">暗号方式 / ハッシュ</dt>
                      <dd className="text-slate-900">
                        PBKDF2-SHA256 → {envelope.algo} / {envelope.hashAlgo}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">発行日時</dt>
                      <dd className="text-slate-900 tabular-nums">{envelope.savedAt}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">平文 SHA-256</dt>
                      <dd className="truncate text-slate-800">{envelope.sha256}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">暗号文 SHA-256</dt>
                      <dd className="truncate text-slate-800">{envelope.ciphertextSha256}</dd>
                    </div>
                  </dl>
                </div>
              )}

              {isCreatorMode && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>復号・検証・改ざん検知ログ</span>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {auditLogs.length}件
                    </span>
                  </div>
                  <div className="max-h-56 overflow-y-auto rounded-md border border-slate-200 divide-y divide-slate-100 sheet-scroll">
                    {auditLogs.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-400">
                        ログはまだありません。
                      </div>
                    ) : (
                      auditLogs.map((log) => (
                        <div key={log.id} className="px-3 py-2 text-xs">
                          <div className="flex items-baseline gap-2.5">
                            <span className="font-mono text-slate-400 tabular-nums shrink-0">
                              {log.timestamp}
                            </span>
                            <span
                              className={`font-mono font-semibold shrink-0 ${
                                log.action === 'VERIFY_FAIL'
                                  ? 'text-red-700'
                                  : log.action === 'TAMPER_INJECT'
                                  ? 'text-amber-700'
                                  : log.action === 'DECRYPT_OK'
                                  ? 'text-emerald-700'
                                  : 'text-blue-700'
                              }`}
                            >
                              {log.action}
                            </span>
                            <span className="text-slate-800">{log.message}</span>
                          </div>
                          {log.detail && (
                            <div className="mt-0.5 pl-16 font-mono text-[11px] text-slate-500 break-all">
                              {log.detail}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {isCreatorMode && activeTab === 'gas' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    単身勇者（仮） オールインワン Code.gs（ゲーム本体内蔵）
                  </h3>
                  <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                    {gasCode
                      ? `約 ${Math.round(new Blob([gasCode]).size / 1024)} KB · 1ファイル完結 · 実行関数: setupGameHub`
                      : gasLoading
                      ? '読み込み中...'
                      : '準備中...'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!gasCode}
                    onClick={handleDownloadGas}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Code.gs を保存
                  </button>
                  <button
                    type="button"
                    disabled={!gasCode}
                    onClick={handleCopyGas}
                    className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        コピー完了
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        全文をコピー
                      </>
                    )}
                  </button>
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed">
                <strong>新品スプレッドシートでの手順:</strong> ① 拡張機能 → Apps Script を開く ② 既存の Code.gs を消して全文貼り付けて保存 ③ 上部で <strong>setupGameHub</strong> を選んで「実行」 ④ シート上部の「単身勇者（仮） → ゲームを開く」で起動。
              </div>
              <pre className="sheet-scroll max-h-[48vh] overflow-auto rounded-md border border-slate-200 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-100 whitespace-pre">
                <code>
                  {!gasCode
                    ? '// 制作者用 Code.gs を読み込んでいます...'
                    : gasCode.length > 14000
                    ? `${gasCode.slice(0, 11500)}\n\n// ...（内蔵ゲームHTML本体 ${Math.round(gasCode.length / 1024)}KB は「全文をコピー」または「Code.gs を保存」で完全出力されます）...\n`
                    : gasCode}
                </code>
              </pre>
            </div>
          )}

          {isCreatorMode && activeTab === 'share' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  プレイヤー共有用リンク（ゲーム専用画面）
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  このリンクを開いた人には<strong>ゲーム画面・設定・手動セーブ/ロードのみ</strong>が表示されます。検証チェック、改ざんテスト、制作者用 Code.gs、共有リンクタブは表示されず、Code.gs 本体はそもそも読み込まれません。
                </p>
              </div>

              <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <Link2 className="h-3.5 w-3.5 text-slate-500" />
                  公開・共有URL（恒久リンク・誰でもプレイ可能）
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={qrTargetUrl}
                    onChange={(e) => setQrTargetUrl(e.target.value)}
                    placeholder={sharedPlayerUrl}
                    className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const target = (qrTargetUrl || sharedPlayerUrl).trim();
                      navigator.clipboard?.writeText(target).then(
                        () => {
                          setCopiedShareUrl(true);
                          setTimeout(() => setCopiedShareUrl(false), 1800);
                        },
                        () => {
                          handleCopyTextFallback(target, () => {
                            setCopiedShareUrl(true);
                            setTimeout(() => setCopiedShareUrl(false), 1800);
                          });
                        }
                      );
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                  >
                    {copiedShareUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        コピー完了
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        URLをコピー
                      </>
                    )}
                  </button>
                  <a
                    href={(qrTargetUrl || sharedPlayerUrl).trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    別タブで開く
                  </a>
                </div>
                <p className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-900 leading-relaxed">
                  ※ <span className="font-mono">https://tanshin-yusha.vercel.app</span> は恒久的な公開URLです（GitHubの <span className="font-mono">main</span> へプッシュすると自動で最新版に更新されます）。別URLを上の欄に貼れば、そのURL用のQRコードもすぐ生成できます。
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 rounded-md border border-slate-200 bg-white p-4">
                <div className="flex h-44 w-44 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="プレイヤー共有用リンク QRコード"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-400">QR生成中…</span>
                  )}
                </div>
                <div className="space-y-2.5 text-center sm:text-left">
                  <div className="text-xs font-semibold text-slate-900">
                    スマホ・タブレット用 QRコード
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    カメラで読み取ると、プレイヤー専用の共有リンクをそのまま開けます。テスト端末でのタッチ操作確認にも便利です。
                  </p>
                  <button
                    type="button"
                    disabled={!qrDataUrl}
                    onClick={handleDownloadQr}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    QR画像を保存 (PNG)
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-3.5">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-slate-900">
                    プレイヤー視点のプレビュー
                  </div>
                  <p className="text-xs text-slate-500">
                    この画面のまま、共有リンクを開いた時とまったく同じ表示に切り替えて確認できます。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onPreviewPlayerMode?.();
                    setActiveTab('params');
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-blue-600 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                >
                  <Eye className="h-3.5 w-3.5" />
                  ゲーム専用画面を確認
                </button>
              </div>

              <div className="space-y-1.5 border-t border-slate-200 pt-4 text-xs text-slate-600 leading-relaxed">
                <div className="font-semibold text-slate-800">運用メモ</div>
                <ul className="list-disc pl-5 space-y-1">
                  <li>このテスト環境をアップデートすると、共有URLの内容もそのまま同じURLで更新されます。</li>
                  <li>制作者用の検証・Code.gsタブは、開発URL（<span className="font-mono text-[11px]">ais-dev-…</span>）で開いた時だけ表示されます。</li>
                  <li>チャット引き継ぎ時は「制作者用 Code.gs」の全文と、引き継ぎ用プロンプトの2点を渡してください。</li>
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-xs text-slate-500">
          <span>Escキー または 閉じるボタンでゲームを再開</span>
          <div className="flex flex-wrap items-center gap-2">
            {inMission && onRetreatMission && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRetreatMission();
                }}
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
              >
                撤退する（ドロップ回収20%）
              </button>
            )}
            {!inMission && onReturnToHub && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReturnToHub();
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                拠点へ戻る
              </button>
            )}
            {isPreviewingPlayerMode && (
              <button
                type="button"
                onClick={() => {
                  onExitPreviewPlayerMode?.();
                  setActiveTab('share');
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                開発画面へ戻る
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-100"
            >
              <RefreshCw className="h-3 w-3" />
              再開
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
