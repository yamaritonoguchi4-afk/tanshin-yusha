import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Play, Save, Trash2 } from 'lucide-react';
import { deleteCustomMap, getCustomMap, saveCustomMap } from '../game/editorStore';
import { generateAntNestWorld } from '../game/mapGen';
import {
  BOSS_CELL,
  CustomMapData,
  CustomMapEntity,
  EnemyRole,
  Layer,
  MAP_SIZE,
  MID_BOSS_CELL,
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

  const loadFromAntNestPreset = useCallback((sid: number) => {
    const world = generateAntNestWorld(1, 20261227 + sid * 97);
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
    setStartPos({ ...START_CELL });
    setMapName(sid === 1 ? '軍隊アリの巣・外縁' : `ステージ ${sid} カスタム`);
    setStatusMsg(`プリセット読込完了 (黒壁:${wSet.size} / 青壁:${hwSet.size} / 敵:${eMap.size})`);
  }, []);

  // Load saved custom map (or preset for Stage 1) when stageId changes
  useEffect(() => {
    const saved = getCustomMap(stageId);
    if (saved) {
      setMapName(saved.name);
      setStartPos({ x: saved.startX, y: saved.startY });
      setWalls(new Set(saved.walls));
      setHighWalls(new Set(saved.highWalls || []));
      const eMap = new Map<number, CustomMapEntity>();
      for (const ent of saved.entities) {
        const gx = Math.floor(ent.x);
        const gy = Math.floor(ent.y);
        eMap.set(gy * MAP_SIZE + gx, ent);
      }
      setEntities(eMap);
      setStatusMsg(`保存済みマップを読込 (Stage ${stageId})`);
    } else if (stageId === 1) {
      loadFromAntNestPreset(1);
    } else {
      // Minimal blank framed arena
      const wSet = new Set<number>();
      for (let i = 1; i < MAP_SIZE - 1; i++) {
        wSet.add(1 * MAP_SIZE + i);
        wSet.add((MAP_SIZE - 2) * MAP_SIZE + i);
        wSet.add(i * MAP_SIZE + 1);
        wSet.add(i * MAP_SIZE + (MAP_SIZE - 2));
      }
      const eMap = new Map<number, CustomMapEntity>();
      eMap.set(MID_BOSS_CELL.y * MAP_SIZE + MID_BOSS_CELL.x, {
        id: 1,
        role: 'mid_boss',
        homeLayer: 'ground',
        x: MID_BOSS_CELL.x + 0.5,
        y: MID_BOSS_CELL.y + 0.5,
      });
      eMap.set(BOSS_CELL.y * MAP_SIZE + BOSS_CELL.x, {
        id: 2,
        role: 'boss',
        homeLayer: 'ground',
        x: BOSS_CELL.x + 0.5,
        y: BOSS_CELL.y + 0.5,
      });
      setWalls(wSet);
      setEntities(eMap);
      setStartPos({ ...START_CELL });
      setMapName(`ステージ ${stageId}`);
      setStatusMsg(`新規空白マップ (Stage ${stageId})`);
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

    ctx.fillStyle = '#ffffff';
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

    // Start marker
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(startPos.x * cellPx, startPos.y * cellPx, cellPx, cellPx);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(startPos.x * cellPx, startPos.y * cellPx, cellPx, cellPx);
  }, [walls, highWalls, entities, startPos, cellPx]);

  const applyBrushAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = Math.floor((clientX - rect.left) / cellPx);
    const cy = Math.floor((clientY - rect.top) / cellPx);
    if (cx < 0 || cy < 0 || cx >= MAP_SIZE || cy >= MAP_SIZE) return;

    if (brush === 'start') {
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
      const updateWallSets = () => {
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
              lowNext.add(k);
              highNext.delete(k);
            } else if (brush === 'wall_high') {
              if (gx === startPos.x && gy === startPos.y) continue;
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
      };
      updateWallSets();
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
    startX: startPos.x,
    startY: startPos.y,
    walls: Array.from(walls),
    highWalls: Array.from(highWalls),
    entities: Array.from(entities.values()),
    updatedAt: new Date().toISOString(),
  });

  const handleSave = () => {
    saveCustomMap(buildData());
    setStatusMsg(`Stage ${stageId} を保存しました（黒壁:${walls.size} / 青壁:${highWalls.size} / 敵:${entities.size}）`);
  };

  const handleTestPlay = () => {
    saveCustomMap(buildData());
    onTestPlayStage(stageId);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(buildData()));
      setStatusMsg('マップJSONをコピーしました');
    } catch {
      setStatusMsg('コピー失敗');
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
          <button
            type="button"
            onClick={() => loadFromAntNestPreset(stageId)}
            className="rounded border border-slate-300 bg-slate-100 px-2 py-1 font-medium hover:bg-slate-200"
          >
            アリの巣生成
          </button>
          <button
            type="button"
            onClick={() => {
              setWalls(new Set());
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
              setStatusMsg(`Stage ${stageId} のカスタム保存を削除しました`);
            }}
            className="flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            保存削除
          </button>
        </div>

        <div className="flex items-center gap-2">
          {statusMsg && <span className="font-mono text-[11px] text-emerald-700">{statusMsg}</span>}
          <button
            type="button"
            onClick={handleCopyJson}
            className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" />
            JSON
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

      {/* Main editor area */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Palette */}
        <div className="w-52 shrink-0 overflow-y-auto border-r border-slate-300 bg-white p-3 text-xs space-y-4">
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

          <div className="rounded border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] text-slate-600 space-y-1">
            <div>サイズ: 120×120</div>
            <div>壁ユニット: {walls.size}</div>
            <div>移動敵: {entities.size}</div>
            <div>START: ({startPos.x}, {startPos.y})</div>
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
