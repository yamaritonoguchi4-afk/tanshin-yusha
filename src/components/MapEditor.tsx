import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Play, RefreshCw, Save, Trash2, Upload } from 'lucide-react';
import { deleteCustomMap, getCustomMap, saveCustomMap } from '../game/editorStore';
import { generateAntNestWorld, getEffectiveRoleStats } from '../game/mapGen';
import { getStageIntel } from '../game/regions';
import {
  CustomMapData,
  CustomMapEntity,
  DataServerObjective,
  EnemyRole,
  Layer,
  MAP_SIZE,
  NpcUnit,
  START_CELL,
} from '../game/types';

interface MapEditorProps {
  onTestPlayStage: (stageId: number) => void;
}

type BrushId =
  | 'erase'
  | 'wall'
  | 'wall_high'
  | 'start'
  | 'normal'
  | 'gun'
  | 'sword'
  | 'shield'
  | 'air_normal'
  | 'underground_normal'
  | 'mid_boss'
  | 'boss';

const BRUSHES: Array<{ id: BrushId; label: string; color: string; short: string }> = [
  { id: 'wall', label: '黒壁(低)', color: '#1e293b', short: '低' },
  { id: 'wall_high', label: '青壁(高・4倍硬)', color: '#2563eb', short: '高' },
  { id: 'erase', label: '消しゴム', color: '#e2e8f0', short: '消' },
  { id: 'start', label: '開始地点', color: '#16a34a', short: 'S' },
  { id: 'normal', label: '地上・一般', color: '#111827', short: '地' },
  { id: 'gun', label: '地上・銃', color: '#0f172a', short: '銃' },
  { id: 'sword', label: '地上・剣', color: '#374151', short: '剣' },
  { id: 'shield', label: '地上・盾', color: '#4b5563', short: '盾' },
  { id: 'air_normal', label: '空・敵', color: '#3b82f6', short: '空' },
  { id: 'underground_normal', label: '地中・敵', color: '#a16207', short: '潜' },
  { id: 'mid_boss', label: '中ボス', color: '#ea580c', short: '中' },
  { id: 'boss', label: 'ボス', color: '#dc2626', short: 'B' },
];

const DEFENSE_WAVE_SUMMARY: Record<number, string> = {
  0: '歩兵のみ（1体/4s・飛び道具なし・飛行なし）',
  1: '歩兵・近接（4体/波・地上のみ）',
  2: '歩兵・近接・高速型（4体/波・地上のみ）',
  3: '歩兵・高速・盾（5体/波・地上のみ）',
  4: '歩兵・剣・高速・盾（5体/波・地上のみ）',
  5: '歩兵・剣・高速・盾（6体/波・地上のみ）',
  6: '剣・高速・盾（6体/波・地上のみ）',
  7: '剣・高速・盾・不動（7体/波・地上のみ）',
  8: '高速・盾・不動（8体/波・地上のみ）',
  9: '盾・高速・不動（9体/波・地上のみ）',
};

function buildAuthoritativeDefenseServer(): DataServerObjective {
  return {
    x: 60.5,
    y: 60.5,
    radius: 8.0,
    progress: 0,
    targetTime: 90,
    mode: 'defend',
    completed: false,
    label: '防衛サーバー',
    lockPercent: 0,
    touchingEnemies: 0,
    playerTooFar: false,
  };
}

export function MapEditor({ onTestPlayStage }: MapEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stageId, setStageId] = useState(1);
  const [mapName, setMapName] = useState('軍隊アリの巣・カスタム');
  const [brush, setBrush] = useState<BrushId>('wall');
  const [brushSize, setBrushSize] = useState<1 | 3 | 5>(1);
  const [cellPx, setCellPx] = useState(8);
  const [walls, setWalls] = useState<Set<number>>(() => new Set());
  const [highWalls, setHighWalls] = useState<Set<number>>(() => new Set());
  const [entities, setEntities] = useState<Map<number, CustomMapEntity>>(() => new Map());
  const [startPos, setStartPos] = useState<{ x: number; y: number }>({ ...START_CELL });
  const [statusMsg, setStatusMsg] = useState('');
  const [isDrawing, setIsDrawing] = useState(false);
  const [previewNpcs, setPreviewNpcs] = useState<NpcUnit[]>([]);
  const [previewServer, setPreviewServer] = useState<DataServerObjective | null>(null);
  const [isSavedCustom, setIsSavedCustom] = useState(false);
  const [savedUpdatedAt, setSavedUpdatedAt] = useState<string | null>(null);
  const [showJsonImport, setShowJsonImport] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const intel = getStageIntel(stageId);
  const isDefenseStage = intel.phase === 'defense';
  const defenseTier = Math.max(0, Math.min(9, Math.floor((stageId - 1) / 10)));

  const loadFromAntNestPreset = useCallback((sid: number, customNotice?: string) => {
    const world = generateAntNestWorld(1, 20261227 + sid * 97, sid);
    const stageInfo = getStageIntel(sid);
    const wSet = new Set<number>();
    const hwSet = new Set<number>();
    const eMap = new Map<number, CustomMapEntity>();
    let eid = 1;
    for (const e of world.enemies) {
      if (e.role === 'wall') {
        const k = e.wallGridY * MAP_SIZE + e.wallGridX;
        if (e.wallHeight === 'high') hwSet.add(k);
        else wSet.add(k);
      } else {
        const gx = Math.floor(e.x);
        const gy = Math.floor(e.y);
        const key = gy * MAP_SIZE + gx;
        eMap.set(key, {
          id: eid++,
          role: e.role,
          homeLayer: e.homeLayer,
          x: gx + 0.5,
          y: gy + 0.5,
          angle: e.angle,
        });
      }
    }
    setWalls(wSet);
    setHighWalls(hwSet);
    setEntities(eMap);
    setStartPos({ ...world.startPos });
    setPreviewNpcs(world.npcs);
    setPreviewServer(world.dataServer);
    setIsSavedCustom(false);
    setSavedUpdatedAt(null);
    setMapName(`${stageInfo.region.themeLabel} #${sid}（${stageInfo.phaseLabel}）`);
    setStatusMsg(
      customNotice ||
        `Stage ${sid} 最新プリセット読込 (低壁:${wSet.size} / 高壁:${hwSet.size} / 敵:${eMap.size}${
          world.npcs.length ? ` / NPC:${world.npcs.length}` : ''
        }${
          world.dataServer
            ? world.dataServer.mode === 'defend'
              ? ' / 防衛サーバー(90s・半径8マス・爆風判定あり)'
              : ' / 収集サーバー'
            : ''
        })`
    );
  }, []);

  // Load saved custom map or real concept-generated map for ALL 100 stages (#1..#100),
  // while always reflecting the latest authoritative server / defense rules.
  useEffect(() => {
    const saved = getCustomMap(stageId);
    const stageInfo = getStageIntel(stageId);
    if (saved) {
      const preset = generateAntNestWorld(1, 20261227 + stageId * 97, stageId);
      setMapName(saved.name);
      setStartPos(
        stageInfo.phase === 'defense' ? { x: 62, y: 60 } : { x: saved.startX, y: saved.startY }
      );
      setWalls(new Set(saved.walls));
      setHighWalls(new Set(saved.highWalls || []));
      const eMap = new Map<number, CustomMapEntity>();
      for (const ent of saved.entities) {
        if (
          stageInfo.phase === 'defense' &&
          (ent.role === 'gun' || ent.homeLayer === 'air' || getEffectiveRoleStats(ent.role).coneRange > 0)
        ) {
          continue;
        }
        const gx = Math.floor(ent.x);
        const gy = Math.floor(ent.y);
        eMap.set(gy * MAP_SIZE + gx, ent);
      }
      setEntities(eMap);
      setPreviewNpcs(preset.npcs);
      setPreviewServer(
        stageInfo.phase === 'defense' ? buildAuthoritativeDefenseServer() : preset.dataServer
      );
      setIsSavedCustom(true);
      setSavedUpdatedAt(saved.updatedAt || null);
      setStatusMsg(
        stageInfo.phase === 'defense'
          ? `保存済みカスタム読込 (Stage ${stageId}) — 防衛サーバー・開始位置・8マス範囲は最新ルール反映済み`
          : `保存済みカスタムマップを読込 (Stage ${stageId})`
      );
    } else {
      loadFromAntNestPreset(stageId);
    }
  }, [stageId, loadFromAntNestPreset]);

  // Draw 120x120 grid canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const total = MAP_SIZE * cellPx;
    canvas.width = total;
    canvas.height = total;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Bright daylight canvas for defense stages
    ctx.fillStyle = isDefenseStage ? '#f8fafc' : '#ffffff';
    ctx.fillRect(0, 0, total, total);

    // Subtle spreadsheet grid lines
    ctx.strokeStyle = cellPx >= 6 ? '#e2e8f0' : '#f1f5f9';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= MAP_SIZE; i++) {
      const p = i * cellPx + 0.5;
      ctx.moveTo(p, 0);
      ctx.lineTo(p, total);
      ctx.moveTo(0, p);
      ctx.lineTo(total, p);
    }
    ctx.stroke();

    // Server radius perimeter ring (drawn behind walls/entities for readability)
    if (previewServer) {
      const scx = previewServer.x * cellPx;
      const scy = previewServer.y * cellPx;
      const rPx = previewServer.radius * cellPx;
      const isDefend = previewServer.mode === 'defend';
      ctx.save();
      ctx.fillStyle = isDefend ? 'rgba(245, 158, 11, 0.08)' : 'rgba(6, 182, 212, 0.08)';
      ctx.beginPath();
      ctx.arc(scx, scy, rPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isDefend ? '#d97706' : '#0891b2';
      ctx.lineWidth = Math.max(1.5, cellPx * 0.2);
      ctx.setLineDash([Math.max(4, cellPx * 0.7), Math.max(3, cellPx * 0.45)]);
      ctx.beginPath();
      ctx.arc(scx, scy, rPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (cellPx >= 5) {
        ctx.fillStyle = isDefend ? '#b45309' : '#0e7490';
        ctx.font = `bold ${Math.max(10, Math.min(13, cellPx + 3))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(
          isDefend
            ? `防衛範囲 半径${previewServer.radius}マス（90s / 爆風判定あり）`
            : `収集範囲 半径${previewServer.radius}マス`,
          scx,
          scy - rPx - 6
        );
      }
      ctx.restore();
    }

    // Black Low Walls
    ctx.fillStyle = '#1e293b';
    walls.forEach((key) => {
      const gx = key % MAP_SIZE;
      const gy = Math.floor(key / MAP_SIZE);
      ctx.fillRect(gx * cellPx, gy * cellPx, cellPx, cellPx);
    });
    // Blue High Walls
    ctx.fillStyle = '#2563eb';
    highWalls.forEach((key) => {
      const gx = key % MAP_SIZE;
      const gy = Math.floor(key / MAP_SIZE);
      ctx.fillRect(gx * cellPx, gy * cellPx, cellPx, cellPx);
    });

    // Entities
    entities.forEach((ent) => {
      const gx = Math.floor(ent.x);
      const gy = Math.floor(ent.y);
      const px = gx * cellPx;
      const py = gy * cellPx;
      if (ent.role === 'boss') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(px - cellPx * 0.5, py - cellPx * 0.5, cellPx * 2, cellPx * 2);
      } else if (ent.role === 'mid_boss') {
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(px - cellPx * 0.25, py - cellPx * 0.25, cellPx * 1.5, cellPx * 1.5);
      } else if (ent.homeLayer === 'air') {
        ctx.fillStyle = '#3b82f6';
        ctx.beginPath();
        ctx.arc(px + cellPx / 2, py + cellPx / 2, cellPx * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (ent.homeLayer === 'underground') {
        ctx.fillStyle = '#a16207';
        ctx.beginPath();
        ctx.arc(px + cellPx / 2, py + cellPx / 2, cellPx * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = ent.role === 'shield' ? '#475569' : '#0f172a';
        ctx.fillRect(px + 1, py + 1, Math.max(2, cellPx - 2), Math.max(2, cellPx - 2));
      }
    });

    // Data Server / Data Center objective preview marker
    if (previewServer) {
      const scx = previewServer.x * cellPx;
      const scy = previewServer.y * cellPx;
      const box = Math.max(10, cellPx * 1.8);
      const isDefend = previewServer.mode === 'defend';
      ctx.fillStyle = isDefend ? '#f59e0b' : '#06b6d4';
      ctx.fillRect(scx - box / 2, scy - box / 2, box, box);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(scx - box / 2, scy - box / 2, box, box);
      if (cellPx >= 6) {
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${Math.max(8, Math.min(11, Math.floor(box * 0.42)))}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isDefend ? 'SRV' : 'DB', scx, scy);
        ctx.textBaseline = 'alphabetic';
      }
    }

    // Resident NPC preview markers (amber for optional bonus dialogue units)
    for (const npc of previewNpcs) {
      const nx = npc.x * cellPx;
      const ny = npc.y * cellPx;
      const isBonus = Boolean(npc.bonusPoints);
      ctx.fillStyle = isBonus ? '#f59e0b' : '#10b981';
      ctx.beginPath();
      ctx.arc(nx, ny, Math.max(3, cellPx * 0.65), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (isBonus && cellPx >= 6) {
        ctx.fillStyle = '#92400e';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`+${npc.bonusPoints}`, nx, ny - cellPx * 0.9);
      }
    }

    // Start marker
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(startPos.x * cellPx, startPos.y * cellPx, cellPx, cellPx);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(startPos.x * cellPx, startPos.y * cellPx, cellPx, cellPx);
    if (cellPx >= 8) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.max(8, cellPx - 2)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', startPos.x * cellPx + cellPx / 2, startPos.y * cellPx + cellPx / 2 + 0.5);
      ctx.textBaseline = 'alphabetic';
    }
  }, [walls, highWalls, entities, startPos, cellPx, previewNpcs, previewServer, isDefenseStage]);

  const applyBrushAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = Math.floor((clientX - rect.left) / cellPx);
    const cy = Math.floor((clientY - rect.top) / cellPx);
    if (cx < 0 || cy < 0 || cx >= MAP_SIZE || cy >= MAP_SIZE) return;

    if (brush === 'start') {
      if (isDefenseStage) {
        setStatusMsg('防衛戦の開始位置はサーバー隣接 (62, 60) で固定されています');
        return;
      }
      setStartPos({ x: cx, y: cy });
      setWalls((prev) => {
        const next = new Set(prev);
        next.delete(cy * MAP_SIZE + cx);
        return next;
      });
      setHighWalls((prev) => {
        const next = new Set(prev);
        next.delete(cy * MAP_SIZE + cx);
        return next;
      });
      return;
    }

    const half = Math.floor(brushSize / 2);
    if (brush === 'wall' || brush === 'wall_high' || brush === 'erase') {
      const lowNext = new Set(walls);
      const highNext = new Set(highWalls);
      for (let dy = -half; dy <= half; dy++) {
        for (let dx = -half; dx <= half; dx++) {
          const gx = cx + dx;
          const gy = cy + dy;
          if (gx < 0 || gy < 0 || gx >= MAP_SIZE || gy >= MAP_SIZE) continue;
          const k = gy * MAP_SIZE + gx;
          if (brush === 'wall') {
            if (gx === startPos.x && gy === startPos.y) continue;
            if (isDefenseStage && previewServer && Math.hypot(gx + 0.5 - previewServer.x, gy + 0.5 - previewServer.y) < 1.2) {
              continue;
            }
            lowNext.add(k);
            highNext.delete(k);
          } else if (brush === 'wall_high') {
            if (gx === startPos.x && gy === startPos.y) continue;
            if (isDefenseStage && previewServer && Math.hypot(gx + 0.5 - previewServer.x, gy + 0.5 - previewServer.y) < 1.2) {
              continue;
            }
            highNext.add(k);
            lowNext.delete(k);
          } else {
            lowNext.delete(k);
            highNext.delete(k);
          }
        }
      }
      setWalls(lowNext);
      setHighWalls(highNext);
      if (brush === 'erase') {
        setEntities((prev) => {
          const next = new Map(prev);
          for (let dy = -half; dy <= half; dy++) {
            for (let dx = -half; dx <= half; dx++) {
              const gx = cx + dx;
              const gy = cy + dy;
              if (gx < 0 || gy < 0 || gx >= MAP_SIZE || gy >= MAP_SIZE) continue;
              next.delete(gy * MAP_SIZE + gx);
            }
          }
          return next;
        });
      }
      return;
    }

    // Place entity
    const roleLayer: { role: EnemyRole; layer: Layer } =
      brush === 'air_normal'
        ? { role: 'normal', layer: 'air' }
        : brush === 'underground_normal'
        ? { role: 'normal', layer: 'underground' }
        : { role: brush as EnemyRole, layer: 'ground' };

    setEntities((prev) => {
      const next = new Map(prev);
      const key = cy * MAP_SIZE + cx;
      next.set(key, {
        id: key + 1,
        role: roleLayer.role,
        homeLayer: roleLayer.layer,
        x: cx + 0.5,
        y: cy + 0.5,
      });
      return next;
    });
    if (roleLayer.layer !== 'air') {
      setWalls((prev) => {
        if (!prev.has(cy * MAP_SIZE + cx)) return prev;
        const next = new Set(prev);
        next.delete(cy * MAP_SIZE + cx);
        return next;
      });
    }
  };

  const buildData = (): CustomMapData => ({
    stageId,
    name: mapName.trim() || `ステージ ${stageId}`,
    startX: isDefenseStage ? 62 : startPos.x,
    startY: isDefenseStage ? 60 : startPos.y,
    walls: Array.from(walls),
    highWalls: Array.from(highWalls),
    entities: Array.from(entities.values()),
    updatedAt: new Date().toISOString(),
  });

  const handleSave = () => {
    const data = buildData();
    saveCustomMap(data);
    setIsSavedCustom(true);
    setSavedUpdatedAt(data.updatedAt);
    setStatusMsg(`Stage ${stageId} を保存しました（黒壁:${walls.size} / 青壁:${highWalls.size} / 敵:${entities.size}）`);
  };

  const handleTestPlay = () => {
    const data = buildData();
    saveCustomMap(data);
    setIsSavedCustom(true);
    setSavedUpdatedAt(data.updatedAt);
    onTestPlayStage(stageId);
  };

  const handleCopyJson = async () => {
    const base = buildData();
    const exportObj = {
      ...base,
      phase: intel.phase,
      phaseLabel: intel.phaseLabel,
      server: previewServer
        ? {
            mode: previewServer.mode,
            x: previewServer.x,
            y: previewServer.y,
            radius: previewServer.radius,
            targetTime: previewServer.targetTime,
            explosiveHit: previewServer.mode === 'defend',
          }
        : null,
    };
    const jsonText = JSON.stringify(exportObj);
    try {
      await navigator.clipboard.writeText(jsonText);
      setStatusMsg('マップJSONをコピーしました（サーバー情報付き）');
    } catch {
      setJsonInput(jsonText);
      setShowJsonImport(true);
      setStatusMsg('クリップボードに書けなかったため下に表示しました');
    }
  };

  const handleApplyJson = () => {
    try {
      const parsed = JSON.parse(jsonInput.trim()) as Partial<CustomMapData>;
      if (
        !Array.isArray(parsed.walls) ||
        !Array.isArray(parsed.entities) ||
        typeof parsed.startX !== 'number' ||
        typeof parsed.startY !== 'number'
      ) {
        setStatusMsg('JSON形式が不正です（startX/startY/walls/entities が必要）');
        return;
      }
      const nextStageId =
        typeof parsed.stageId === 'number' && parsed.stageId >= 1 && parsed.stageId <= 100
          ? Math.floor(parsed.stageId)
          : stageId;
      const stageInfo = getStageIntel(nextStageId);
      const cleanHighWalls = Array.isArray(parsed.highWalls)
        ? parsed.highWalls.filter((n): n is number => typeof n === 'number' && Number.isInteger(n))
        : [];
      const cleanData: CustomMapData = {
        stageId: nextStageId,
        name:
          typeof parsed.name === 'string' && parsed.name.trim()
            ? parsed.name.trim()
            : `ステージ ${nextStageId}`,
        startX: stageInfo.phase === 'defense' ? 62 : Math.floor(parsed.startX),
        startY: stageInfo.phase === 'defense' ? 60 : Math.floor(parsed.startY),
        walls: parsed.walls.filter((n): n is number => typeof n === 'number' && Number.isInteger(n)),
        highWalls: cleanHighWalls,
        entities: parsed.entities.filter(
          (ent): ent is CustomMapEntity =>
            Boolean(ent) &&
            typeof ent.x === 'number' &&
            typeof ent.y === 'number' &&
            typeof ent.role === 'string' &&
            typeof ent.homeLayer === 'string' &&
            !(
              stageInfo.phase === 'defense' &&
              (ent.role === 'gun' ||
                ent.homeLayer === 'air' ||
                getEffectiveRoleStats(ent.role).coneRange > 0)
            )
        ),
        updatedAt: new Date().toISOString(),
      };
      saveCustomMap(cleanData);
      if (nextStageId !== stageId) {
        setStageId(nextStageId);
      } else {
        const preset = generateAntNestWorld(1, 20261227 + nextStageId * 97, nextStageId);
        setMapName(cleanData.name);
        setStartPos({ x: cleanData.startX, y: cleanData.startY });
        setWalls(new Set(cleanData.walls));
        setHighWalls(new Set(cleanHighWalls));
        const eMap = new Map<number, CustomMapEntity>();
        for (const ent of cleanData.entities) {
          const gx = Math.floor(ent.x);
          const gy = Math.floor(ent.y);
          eMap.set(gy * MAP_SIZE + gx, ent);
        }
        setEntities(eMap);
        setPreviewNpcs(preset.npcs);
        setPreviewServer(
          stageInfo.phase === 'defense' ? buildAuthoritativeDefenseServer() : preset.dataServer
        );
        setIsSavedCustom(true);
        setSavedUpdatedAt(cleanData.updatedAt);
      }
      setShowJsonImport(false);
      setStatusMsg(
        `JSONを読み込み保存しました (Stage ${nextStageId} / 黒壁:${cleanData.walls.length} / 青壁:${cleanHighWalls.length} / 敵:${cleanData.entities.length})`
      );
    } catch {
      setStatusMsg('JSONの解析に失敗しました。構文をご確認ください。');
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-slate-50 text-slate-900">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 font-semibold">
            Stage
            <select
              value={stageId}
              onChange={(e) => setStageId(Number(e.target.value))}
              className="rounded border border-slate-300 bg-white px-2 py-1 font-mono"
            >
              {Array.from({ length: 100 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <input
            type="text"
            value={mapName}
            onChange={(e) => setMapName(e.target.value)}
            className="w-48 rounded border border-slate-300 bg-white px-2 py-1"
            placeholder="マップ名"
          />
          <span className="rounded border border-slate-200 bg-slate-100 px-2 py-1 font-bold text-slate-700">
            {intel.region.themeLabel} / 第{intel.episodeInRegion}話：{intel.phaseLabel}
          </span>
          <button
            type="button"
            onClick={() => loadFromAntNestPreset(stageId)}
            className="flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 font-semibold text-amber-900 hover:bg-amber-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            最新マップ読込
          </button>
          <button
            type="button"
            onClick={() => {
              setWalls(new Set());
              setHighWalls(new Set());
              setEntities(new Map());
              setStatusMsg('マップを空にしました');
            }}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-600 hover:bg-slate-100"
          >
            全消去
          </button>
          <button
            type="button"
            onClick={() => {
              deleteCustomMap(stageId);
              loadFromAntNestPreset(stageId, `Stage ${stageId} のカスタム保存を削除し、最新マップへ戻しました`);
            }}
            className="flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            保存削除
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {statusMsg && <span className="font-mono text-[11px] text-emerald-700">{statusMsg}</span>}
          <button
            type="button"
            onClick={handleCopyJson}
            className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" />
            JSONコピー
          </button>
          <button
            type="button"
            onClick={() => setShowJsonImport((v) => !v)}
            className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            JSON読込
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-3 py-1 font-semibold text-white hover:bg-slate-900"
          >
            <Save className="h-3.5 w-3.5" />
            保存
          </button>
          <button
            type="button"
            onClick={handleTestPlay}
            className="flex items-center gap-1 rounded bg-blue-600 px-3 py-1 font-semibold text-white hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5" />
            このマップでテスト出撃
          </button>
        </div>
      </div>

      {/* Inline JSON paste/import bar */}
      {showJsonImport && (
        <div className="border-b border-slate-300 bg-slate-100 px-4 py-2 text-xs">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-semibold text-slate-700">
              マップJSONを貼り付けて読み込み・保存できます（stageIdが含まれる場合はそのステージへ反映）
            </span>
            <button
              type="button"
              onClick={() => setShowJsonImport(false)}
              className="text-slate-500 hover:text-slate-800"
            >
              閉じる
            </button>
          </div>
          <div className="flex gap-2">
            <textarea
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              rows={3}
              placeholder='{"stageId":3,"name":"...","startX":62,"startY":60,"walls":[...],"highWalls":[...],"entities":[...]}'
              className="flex-1 rounded border border-slate-300 bg-white p-2 font-mono text-[11px]"
            />
            <button
              type="button"
              onClick={handleApplyJson}
              className="shrink-0 self-end rounded bg-slate-800 px-3 py-2 font-semibold text-white hover:bg-slate-900"
            >
              読込して保存
            </button>
          </div>
        </div>
      )}

      {/* Main editor area */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Palette */}
        <div className="w-56 shrink-0 overflow-y-auto border-r border-slate-300 bg-white p-3 text-xs space-y-4">
          <div>
            <div className="mb-1.5 font-bold text-slate-700">配置パレット</div>
            <div className="grid grid-cols-1 gap-1">
              {BRUSHES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBrush(b.id)}
                  className={`flex items-center gap-2 rounded border px-2 py-1.5 text-left transition-colors ${
                    brush === b.id
                      ? 'border-blue-600 bg-blue-50 font-semibold text-blue-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[9px] font-bold text-white"
                    style={{ backgroundColor: b.color, color: b.id === 'erase' ? '#334155' : '#ffffff' }}
                  >
                    {b.short}
                  </span>
                  <span>{b.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 font-bold text-slate-700">ブラシサイズ（壁/消去）</div>
            <div className="flex gap-1">
              {([1, 3, 5] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setBrushSize(sz)}
                  className={`flex-1 rounded border py-1 font-mono ${
                    brushSize === sz
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  {sz}×{sz}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 font-bold text-slate-700">拡大倍率</div>
            <div className="flex gap-1">
              {[5, 8, 12].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setCellPx(z)}
                  className={`flex-1 rounded border py-1 font-mono ${
                    cellPx === z
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  {z}px
                </button>
              ))}
            </div>
          </div>

          <div className="rounded border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] text-slate-700 space-y-1">
            <div className="font-bold text-slate-900">
              {isSavedCustom ? '状態: 保存済みカスタム' : '状態: 最新プリセット'}
            </div>
            {savedUpdatedAt && (
              <div className="text-[10px] text-slate-500">
                更新: {new Date(savedUpdatedAt).toLocaleString('ja-JP')}
              </div>
            )}
            <div>サイズ: 120×120</div>
            <div>形式: {intel.phaseLabel}</div>
            <div>低壁: {walls.size} / 高壁: {highWalls.size}</div>
            <div>固定敵: {entities.size} / NPC: {previewNpcs.length}</div>
            <div>START: ({startPos.x}, {startPos.y})</div>
            {previewServer ? (
              <div className="mt-1 border-t border-slate-200 pt-1 text-[10px] space-y-0.5">
                <div className="font-bold text-amber-800">
                  サーバー: {previewServer.mode === 'defend' ? '防衛 (SRV)' : '収集 (DB)'}
                </div>
                <div>座標: ({previewServer.x}, {previewServer.y})</div>
                <div>範囲: 半径{previewServer.radius}マス</div>
                {previewServer.mode === 'defend' ? (
                  <>
                    <div>勝利: 90秒耐久 / ロック100%未満</div>
                    <div>離脱: +10%/秒・接触: +1%/0.1s</div>
                    <div>波状: 5秒毎出現</div>
                    <div className="font-semibold text-red-700">爆発当たり判定: あり</div>
                    <div className="text-slate-600">編成: {DEFENSE_WAVE_SUMMARY[defenseTier]}</div>
                  </>
                ) : (
                  <div>収集時間: {previewServer.targetTime}秒</div>
                )}
              </div>
            ) : (
              <div>サーバー: なし</div>
            )}
          </div>
        </div>

        {/* Scrollable 120x120 Canvas */}
        <div className="sheet-scroll flex-1 overflow-auto bg-slate-200 p-4">
          <div className="inline-block border border-slate-400 bg-white shadow">
            <canvas
              ref={canvasRef}
              onMouseDown={(e) => {
                setIsDrawing(true);
                applyBrushAt(e.clientX, e.clientY);
              }}
              onMouseMove={(e) => {
                if (isDrawing) applyBrushAt(e.clientX, e.clientY);
              }}
              onMouseUp={() => setIsDrawing(false)}
              onMouseLeave={() => setIsDrawing(false)}
              className="cursor-crosshair block"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
