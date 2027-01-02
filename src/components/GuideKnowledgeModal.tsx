import React, { useMemo, useState } from 'react';
import { BookOpen, Compass, Shield, Sparkles, Swords, Users } from 'lucide-react';
import {
  buildClassManualEntries,
  buildEnemyManualEntries,
  buildStageGuideEntries,
  buildWeaponManualEntries,
} from '../game/guideData';
import { THIEF_DASH_CONFIG, WITCH_FLIGHT_CONFIG } from '../game/classRules';

interface GuideKnowledgePanelProps {
  maxUnlockedStageId: number;
}

type GuideTab = 'stages' | 'manual';
type ManualSubTab = 'classes' | 'weapons' | 'enemies' | 'other';

export const GuideKnowledgePanel: React.FC<GuideKnowledgePanelProps> = ({
  maxUnlockedStageId,
}) => {
  const [tab, setTab] = useState<GuideTab>('stages');
  const [manualSub, setManualSub] = useState<ManualSubTab>('classes');
  const [selectedStageId, setSelectedStageId] = useState<number>(maxUnlockedStageId);

  const stageEntries = useMemo(
    () => buildStageGuideEntries(maxUnlockedStageId),
    [maxUnlockedStageId]
  );
  const classEntries = useMemo(() => buildClassManualEntries(), []);
  const weaponEntries = useMemo(() => buildWeaponManualEntries(), []);
  const enemyEntries = useMemo(
    () => buildEnemyManualEntries(maxUnlockedStageId),
    [maxUnlockedStageId]
  );

  const activeStage =
    stageEntries.find((s) => s.stageId === selectedStageId) ||
    stageEntries[stageEntries.length - 1];

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">攻略知識</h2>
            <p className="text-xs text-slate-500">
              {tab === 'stages'
                ? `現在挑戦できる最新任務（#${maxUnlockedStageId}）までの戦場記録・分析メモを閲覧できます。`
                : '職業・武装・既知の敵勢力・基本規定を確認できます。'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('stages')}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'stages'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              ステージ攻略
            </button>
            <button
              type="button"
              onClick={() => setTab('manual')}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'manual'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              説明書
            </button>
          </div>
        </div>

        {tab === 'stages' ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
            {/* Stage selector (only up to latest playable stage) */}
            <div className="max-h-[420px] space-y-1 overflow-y-auto rounded-md border border-slate-200 bg-slate-50 p-2">
              {stageEntries.map((entry) => {
                const active = activeStage?.stageId === entry.stageId;
                return (
                  <button
                    key={entry.stageId}
                    type="button"
                    onClick={() => setSelectedStageId(entry.stageId)}
                    className={`flex w-full items-center justify-between gap-2 rounded px-2.5 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'bg-slate-900 text-white font-semibold'
                        : 'bg-white text-slate-800 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono mr-1.5">#{entry.stageId}</span>
                      {entry.regionName}
                    </span>
                    <span
                      className={`shrink-0 text-[10px] ${
                        active ? 'text-blue-200' : 'text-slate-500'
                      }`}
                    >
                      {entry.recommendedClassLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active stage in-world report */}
            {activeStage && (
              <div className="space-y-4 rounded-md border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">
                      #{activeStage.stageId} · {activeStage.regionName} · {activeStage.phaseLabel}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      現場分析レポート
                    </h3>
                  </div>
                  <div className="rounded border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900">
                    推奨適性: {activeStage.recommendedClassLabel}
                  </div>
                </div>

                <div className="space-y-3 text-xs leading-relaxed">
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                    <div className="mb-1 text-[10px] font-bold tracking-wide text-slate-500">
                      記録メモ（自身）
                    </div>
                    <p className="text-slate-800">{activeStage.fieldMemo}</p>
                  </div>

                  <div className="rounded-md border border-blue-200 bg-blue-50/60 p-3">
                    <div className="mb-1 text-[10px] font-bold tracking-wide text-blue-700">
                      オペレーター通信
                    </div>
                    <p className="text-slate-800">{activeStage.operatorReport}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-slate-200 p-3">
                    <div className="mb-1.5 text-[11px] font-bold text-slate-700">
                      有効と見込まれる武装
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeStage.recommendedWeapons.map((w) => (
                        <span
                          key={w}
                          className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-800"
                        >
                          {w}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-md border border-slate-200 p-3">
                    <div className="mb-1.5 text-[11px] font-bold text-slate-700">
                      確認された敵戦力
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeStage.enemyTypes.map((e) => (
                        <span
                          key={e}
                          className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-800"
                        >
                          {e}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
              {(
                [
                  { id: 'classes', label: 'ア）職業ごとの特徴', icon: Shield },
                  { id: 'weapons', label: 'イ）武器種ごとの特徴', icon: Swords },
                  { id: 'enemies', label: 'ウ）敵の種類（遭遇済）', icon: Users },
                  { id: 'other', label: 'エ）その他・規定', icon: Sparkles },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setManualSub(id)}
                  className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                    manualSub === id
                      ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {manualSub === 'classes' && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {classEntries.map((c) => (
                  <div
                    key={c.bodyClass}
                    className="rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-2"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{c.label}</h3>
                      <span className="font-mono text-[11px] text-slate-600">
                        重量 {c.weightLimit} · HP {c.baseHp} · 速度 {c.speedPct}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-800">{c.resourceNote}</p>
                    <p className="text-[11px] text-slate-600">{c.summary}</p>
                  </div>
                ))}
              </div>
            )}

            {manualSub === 'weapons' && (
              <div className="overflow-x-auto rounded-md border border-slate-200">
                <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                  <thead className="bg-slate-100 text-[11px] font-semibold text-slate-700">
                    <tr>
                      <th className="border-b border-slate-200 px-2.5 py-2">武器種</th>
                      <th className="border-b border-slate-200 px-2.5 py-2">区分</th>
                      <th className="border-b border-slate-200 px-2.5 py-2">装備可能職</th>
                      <th className="border-b border-slate-200 px-2.5 py-2">重量</th>
                      <th className="border-b border-slate-200 px-2.5 py-2">射程</th>
                      <th className="border-b border-slate-200 px-2.5 py-2">溜め特性</th>
                      <th className="border-b border-slate-200 px-2.5 py-2">シーフ溜めダッシュ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {weaponEntries.map((w) => (
                      <tr key={w.archetype} className="hover:bg-slate-50">
                        <td className="px-2.5 py-2 font-semibold text-slate-900 whitespace-nowrap">
                          {w.label}
                        </td>
                        <td className="px-2.5 py-2 text-slate-600 whitespace-nowrap">
                          {w.categoryLabel}
                        </td>
                        <td className="px-2.5 py-2 text-slate-700 whitespace-nowrap">
                          {w.allowedClassesLabel}
                        </td>
                        <td className="px-2.5 py-2 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {w.weightRange}
                        </td>
                        <td className="px-2.5 py-2 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {w.rangeText}
                        </td>
                        <td className="px-2.5 py-2 text-slate-700">{w.chargeText}</td>
                        <td className="px-2.5 py-2 text-slate-600">{w.thiefDashNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {manualSub === 'enemies' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  現在解放済みのステージ（#{maxUnlockedStageId}）までに登場する敵のみ表示されます。数値は「敵設定」と連動しています。
                </p>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {enemyEntries.map((e) => (
                    <div
                      key={e.role}
                      className="rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{e.label}</h3>
                        <span className="font-mono text-[10px] text-slate-500">
                          初出 #{e.firstAppearsStage}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-700 tabular-nums">
                        HP {e.hp} · 攻撃 {e.damage} · 速度 {e.speed} · 索敵 {e.coneRange}m · 間隔 {e.attackInterval}s
                      </div>
                      <p className="text-xs text-slate-700">{e.threatNote}</p>
                      <p className="text-[11px] text-blue-900 bg-blue-50/70 rounded px-2 py-1 border border-blue-100">
                        対処: {e.tactics}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {manualSub === 'other' && (
              <div className="space-y-3 text-xs text-slate-800">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                  <h3 className="font-bold text-slate-900">ウィッチ飛翔（魔法溜め連動）</h3>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Shiftキーでの飛翔は廃止。魔法（ホウキ／ツバサ）の溜め中に自動飛翔。</li>
                    <li>
                      MP {WITCH_FLIGHT_CONFIG.maxMp} / 最大飛翔 {WITCH_FLIGHT_CONFIG.maxFlightSec}秒（全回復 {WITCH_FLIGHT_CONFIG.regenSec}秒）。
                    </li>
                    <li>
                      飛び始めと着地前の各 {WITCH_FLIGHT_CONFIG.takeoffSec}秒は地上判定（黒）・速度1.0〜2.0倍。完全飛翔中（青）は地上近接攻撃を無効化。
                    </li>
                    <li>
                      青状態なら黒壁の上へ着地可能。待機中は青扱いとなり、飛翔動作をしないと降りられない（離陸時の0.5秒待機は不要）。
                    </li>
                    <li>
                      MPを使い切ると全快するまでMP消費不可。残量50%未満で武器が黄色、20%未満（または枯渇中）で赤色に変化。
                    </li>
                    <li>
                      永続HP+補正はナイト・シーフと比較して半分（切り上げ）で適用されます。
                    </li>
                  </ul>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                  <h3 className="font-bold text-slate-900">シーフ高速移動（溜め連動）</h3>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Shiftキーでのダッシュは廃止。どの武器でも溜め行動中に自動で高速移動（+30%）。</li>
                    <li>
                      ST {THIEF_DASH_CONFIG.maxStamina} / 全回復 {THIEF_DASH_CONFIG.regenSec}秒。
                    </li>
                    <li>
                      シーフ専用以外（ナイフ・地雷・鋼線以外）のダッシュ時間は一律 {THIEF_DASH_CONFIG.defaultNonExclusiveDashSec}秒。スナイパーライフルのみ武器の溜め時間に準拠。
                    </li>
                    <li>
                      スタミナ枯渇時は武器ごとのペナルティ（専用以外・スナイパーはST全快まで溜め不可／通常攻撃は可）。
                    </li>
                  </ul>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                  <h3 className="font-bold text-slate-900">スコア・HP成長・その他規定</h3>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>3層構造: 青弾（空中＋地上）／黒弾（地上）／黄弾（地中）／無属性魔法（全層）。</li>
                    <li>クリア時スコア1,000点ごとに恒久HP+1（タンクは実質+2）。失敗時・マイナス時のペナルティ増加なし。</li>
                    <li>装備重量超過時は超過割合に応じて移動速度低下。裏スロットでもリロード進行。</li>
                    <li>スナイパーライフルはナイト・シーフ専用。盾はタンク専用。</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
