import React from 'react';
import { getStageIntel } from '../../game/regions';
import type { PlayerProfile } from '../../game/types';

interface HubRankingPanelProps {
  profile: PlayerProfile;
}

export const HubRankingPanel: React.FC<HubRankingPanelProps> = ({ profile }) => {
  const scores = profile.stageScores || {};
  const entries = Object.entries(scores)
    .map(([sid, rec]) => ({ stageId: Number(sid), rec }))
    .sort((a, b) => b.rec.bestScore - a.rec.bestScore || a.stageId - b.stageId);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-300 bg-white p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">成績・ステージランキング</h2>
            <p className="text-xs text-slate-500">
              クリア時間・被弾・発見回数・ボーナス取得状況が反映されます（TY1セーブに保存）。
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-slate-700">
            記録ステージ数: {entries.length} / 100
          </span>
        </div>

        {entries.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
            まだクリア記録がありません。ミッションをクリアするとここに成績とランキングが表示されます。
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-3 py-2 font-semibold">ステージ</th>
                  <th className="px-3 py-2 font-semibold">形式</th>
                  <th className="px-3 py-2 font-semibold">最高ランク</th>
                  <th className="px-3 py-2 font-semibold text-right">ハイスコア</th>
                  <th className="px-3 py-2 font-semibold text-right">最速タイム</th>
                  <th className="px-3 py-2 font-semibold text-right">最少撃破</th>
                  <th className="px-3 py-2 font-semibold text-right">挑戦回数</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map(({ stageId, rec }) => {
                  const info = getStageIntel(stageId);
                  const rankCls =
                    rec.bestRank === 'S'
                      ? 'bg-amber-100 text-amber-800 border-amber-300'
                      : rec.bestRank === 'A'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : rec.bestRank === 'B'
                      ? 'bg-blue-100 text-blue-800 border-blue-300'
                      : 'bg-slate-100 text-slate-700 border-slate-300';
                  return (
                    <tr key={stageId} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono font-bold text-slate-900">
                        #{stageId} {info.region.themeLabel}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{info.phaseLabel}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${rankCls}`}
                        >
                          {rec.bestRank}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {rec.bestScore.toLocaleString()} pt
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums">
                        {rec.bestTimeSec.toFixed(1)} 秒
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-700 tabular-nums">
                        {rec.minKills} 体
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-500 tabular-nums">
                        {rec.plays} 回
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
