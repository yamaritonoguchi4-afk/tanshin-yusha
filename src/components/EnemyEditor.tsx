import { useMemo, useState } from 'react';
import { Copy, Play, RotateCcw } from 'lucide-react';
import {
  clearAllEnemyOverrides,
  clearEnemyRoleOverride,
  getEnemyOverrides,
  setEnemyRoleOverride,
} from '../game/editorStore';
import { DEFAULT_ROLE_STATS, getEffectiveRoleStats } from '../game/mapGen';
import type { EnemyRole, EnemyRoleStats } from '../game/types';

interface EnemyEditorProps {
  onApplyAndPlay: () => void;
}

const ROLE_META: Array<{ role: EnemyRole; label: string; desc: string }> = [
  { role: 'wall', label: '壁ユニット (wall)', desc: '破壊可能な1×1の壁敵。重量9999で固定。' },
  { role: 'normal', label: '一般敵 (normal)', desc: '地上・地中の標準ユニット。爆風で吹き飛ぶ。' },
  { role: 'gun', label: '銃敵 (gun)', desc: '遠距離射撃を行う軽量ユニット。' },
  { role: 'sword', label: '剣敵 (sword)', desc: '高速接近してくる近接ユニット。' },
  { role: 'shield', label: '盾敵 (shield)', desc: '重装・高HP。重いため吹き飛びにくい。' },
  { role: 'mid_boss', label: '中ボス (mid_boss)', desc: 'ドロップ減衰30%。弱点＆部位破壊あり。' },
  { role: 'boss', label: 'ボス (boss)', desc: 'ドロップ減衰0%・装備2個確定。弱点＆部位破壊あり。' },
];

export function EnemyEditor({ onApplyAndPlay }: EnemyEditorProps) {
  const [rev, setRev] = useState(0);
  const [testKnockback, setTestKnockback] = useState(14);
  const [copiedMsg, setCopiedMsg] = useState('');

  const overrides = useMemo(() => getEnemyOverrides(), [rev]);
  const rows = useMemo(
    () =>
      ROLE_META.map((m) => ({
        ...m,
        stats: getEffectiveRoleStats(m.role),
        modified: Boolean(overrides[m.role]),
      })),
    [rev, overrides]
  );

  const edit = <K extends keyof EnemyRoleStats>(role: EnemyRole, key: K, val: number) => {
    setEnemyRoleOverride(role, { [key]: val });
    setRev((r) => r + 1);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ enemyOverrides: overrides }, null, 2));
      setCopiedMsg('JSONをコピーしました');
      setTimeout(() => setCopiedMsg(''), 2000);
    } catch {
      setCopiedMsg('コピー失敗');
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-slate-50 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-4 py-2">
        <div>
          <span className="text-sm font-bold text-slate-900">敵ステータス設定（重さ・HP・速度・索敵）</span>
          <span className="ml-3 text-xs text-slate-500">
            ノックバック初速 = 武器の爆風力 ÷ 敵の重さ（壁は固定）
          </span>
        </div>
        <div className="flex items-center gap-2">
          {copiedMsg && <span className="text-xs font-medium text-emerald-700">{copiedMsg}</span>}
          <button
            type="button"
            onClick={handleCopyJson}
            className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" />
            JSONコピー
          </button>
          {Object.keys(overrides).length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearAllEnemyOverrides();
                setRev((r) => r + 1);
              }}
              className="flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              すべて初期値
            </button>
          )}
          <button
            type="button"
            onClick={onApplyAndPlay}
            className="flex items-center gap-1 rounded bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5" />
            再生成してゲーム画面へ
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 border-b border-slate-200 bg-orange-50/70 px-4 py-2 text-xs">
        <span className="font-semibold text-orange-900">爆風ノックバック計算シミュレータ:</span>
        <label className="flex items-center gap-2">
          <span>武器の爆風力</span>
          <input
            type="range"
            min={0}
            max={30}
            step={1}
            value={testKnockback}
            onChange={(e) => setTestKnockback(Number(e.target.value))}
          />
          <span className="font-mono font-bold text-orange-800">{testKnockback}</span>
        </label>
        <span className="text-slate-600">（各行右端に初速プレビューを表示）</span>
      </div>

      <div className="sheet-scroll flex-1 overflow-auto p-4">
        <div className="overflow-x-auto rounded-lg border border-slate-300 bg-white shadow-sm">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-300 bg-slate-100 text-[11px] font-semibold text-slate-700">
              <tr>
                <th className="px-3 py-2">敵種別</th>
                <th className="px-2 py-2 text-right">基本HP</th>
                <th className="px-2 py-2 text-right">攻撃力</th>
                <th className="px-2 py-2 text-right">移動速度</th>
                <th className="px-2 py-2 text-right text-orange-800">重さ (weight)</th>
                <th className="px-2 py-2 text-right">半径</th>
                <th className="px-2 py-2 text-right">索敵距離</th>
                <th className="px-2 py-2 text-right">攻撃間隔(秒)</th>
                <th className="px-2 py-2 text-right text-orange-800">吹飛初速</th>
                <th className="px-2 py-2 text-center">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {rows.map(({ role, label, desc, stats, modified }) => {
                const impulse =
                  role === 'wall' || stats.weight >= 500
                    ? 0
                    : Math.min(18, testKnockback / Math.max(0.2, stats.weight));
                const def = DEFAULT_ROLE_STATS[role];
                return (
                  <tr key={role} className={modified ? 'bg-amber-50/70' : 'hover:bg-slate-50'}>
                    <td className="px-3 py-2 font-sans">
                      <div className="font-semibold text-slate-900">
                        {label}
                        {modified && <span className="ml-1.5 text-[10px] font-bold text-amber-700">★変更</span>}
                      </div>
                      <div className="text-[11px] text-slate-500">{desc}</div>
                    </td>
                    <CellNum value={stats.baseHp} step={5} min={1} onChange={(v) => edit(role, 'baseHp', v)} />
                    <CellNum value={stats.baseDamage} step={1} min={0} onChange={(v) => edit(role, 'baseDamage', v)} />
                    <CellNum value={stats.speed} step={0.1} min={0} onChange={(v) => edit(role, 'speed', v)} />
                    <CellNum value={stats.weight} step={0.1} min={0.2} highlight onChange={(v) => edit(role, 'weight', v)} />
                    <CellNum value={stats.radius} step={0.05} min={0.15} onChange={(v) => edit(role, 'radius', v)} />
                    <CellNum value={stats.coneRange} step={0.2} min={0} onChange={(v) => edit(role, 'coneRange', v)} />
                    <CellNum value={stats.attackInterval} step={0.05} min={0.2} onChange={(v) => edit(role, 'attackInterval', v)} />
                    <td className="px-2 py-2 text-right font-semibold text-orange-700">
                      {role === 'wall' ? '固定' : `${impulse.toFixed(1)} m/s`}
                    </td>
                    <td className="px-2 py-2 text-center">
                      {modified ? (
                        <button
                          type="button"
                          onClick={() => {
                            clearEnemyRoleOverride(role);
                            setRev((r) => r + 1);
                          }}
                          className="rounded border border-slate-300 bg-white px-2 py-0.5 font-sans text-[11px] hover:bg-slate-100"
                        >
                          戻す({def.weight})
                        </button>
                      ) : (
                        <span className="font-sans text-[11px] text-slate-400">初期</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
          <strong className="text-slate-900">補足:</strong>{' '}
          「中ボス」「ボス」の弱点部位・部位破壊パーツのHPは基本倍率に応じて自動生成されます。
          ドロップレア度減衰率は「一般80%」「中ボス30%」「ボス0%（装備2個確定）」です。
        </div>
      </div>
    </div>
  );
}

function CellNum({
  value,
  step,
  min,
  highlight,
  onChange,
}: {
  value: number;
  step: number;
  min: number;
  highlight?: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <td className="px-2 py-2 text-right">
      <input
        type="number"
        step={step}
        min={min}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (!Number.isNaN(n) && n >= min) onChange(n);
        }}
        className={`w-20 rounded border px-1.5 py-1 text-right font-mono text-xs ${
          highlight
            ? 'border-orange-300 bg-orange-50/70 font-semibold text-orange-900'
            : 'border-slate-300 bg-white'
        }`}
      />
    </td>
  );
}
