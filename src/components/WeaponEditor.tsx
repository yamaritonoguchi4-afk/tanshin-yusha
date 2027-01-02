import { useMemo, useState } from 'react';
import { Copy, RotateCcw, Search, Swords } from 'lucide-react';
import {
  BODY_CLASS_LABELS,
  DROP_DIFFICULTY_LEVELS,
  getAllEffectiveArmors,
  getAllEffectiveWeapons,
  getHigherTierDropChances,
  TIER_DEFS,
  WEAPON_ARCHETYPE_LIST,
} from '../game/catalog';
import {
  clearAllArmorOverrides,
  clearAllWeaponOverrides,
  clearArmorOverride,
  clearWeaponOverride,
  getArmorOverrides,
  getWeaponOverrides,
  setArmorOverride,
  setWeaponOverride,
} from '../game/editorStore';
import type { ArmorDef, BodyClass, ChargeEffectType, TestRangeConfig, WeaponArchetypeId, WeaponDef } from '../game/types';
import { computeWeapon30sDps, WITCH_MAX_MP } from '../game/weaponStats';
import { DpsTestLab } from './DpsTestLab';
import { WeaponIconSvg } from './WeaponIconSvg';

interface WeaponEditorProps {
  onEquipAndTest?: (weaponId: string) => void;
  onLaunchTestRange?: (cfg: TestRangeConfig) => void;
  onChanged?: () => void;
}

const CHARGE_EFFECT_LABELS: Record<ChargeEffectType, string> = {
  none: 'なし（即射）',
  throw_distance: '投擲距離延長',
  magic_power_area: '魔法威力＆効果範囲',
  power_range: '威力＆射程増幅',
  slam_blast: '衝撃波＆吹飛し強化',
  beam_power: 'ビーム威力＆幅増幅',
};

const ALL_CLASSES: BodyClass[] = ['knight', 'witch', 'tank', 'thief'];

export function WeaponEditor({ onEquipAndTest, onLaunchTestRange, onChanged }: WeaponEditorProps) {
  const [subTab, setSubTab] = useState<'weapons' | 'armors' | 'drops' | 'test'>('weapons');
  const [rev, setRev] = useState(0);
  const [query, setQuery] = useState('');
  const [archetypeFilter, setArchetypeFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [variantFilter, setVariantFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [onlyModified, setOnlyModified] = useState(false);
  const [selectedWeaponId, setSelectedWeaponId] = useState<string>('handgun');
  const [selectedArmorId, setSelectedArmorId] = useState<string>('knight_mail');
  const [copiedMsg, setCopiedMsg] = useState('');

  const weapons = useMemo(() => getAllEffectiveWeapons(), [rev]);
  const weaponDpsMap = useMemo(() => {
    const m = new Map<string, ReturnType<typeof computeWeapon30sDps>>();
    for (const w of weapons) {
      m.set(w.id, computeWeapon30sDps(w));
    }
    return m;
  }, [weapons]);
  const armors = useMemo(() => getAllEffectiveArmors(), [rev]);
  const wOverrides = useMemo(() => getWeaponOverrides(), [rev]);
  const aOverrides = useMemo(() => getArmorOverrides(), [rev]);

  const bump = () => {
    setRev((r) => r + 1);
    onChanged?.();
  };

  const filteredWeapons = useMemo(() => {
    const q = query.trim().toLowerCase();
    return weapons.filter((w) => {
      if (archetypeFilter !== 'all' && w.archetype !== archetypeFilter) return false;
      if (tierFilter !== 'all' && String(w.tierIndex) !== tierFilter) return false;
      if (variantFilter !== 'all' && String(w.variantIndex) !== variantFilter) return false;
      if (classFilter !== 'all' && !w.allowedClasses.includes(classFilter as BodyClass)) return false;
      if (onlyModified && !wOverrides[w.id]) return false;
      if (q && !w.name.toLowerCase().includes(q) && !w.id.toLowerCase().includes(q) && !w.archetypeLabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [weapons, query, archetypeFilter, tierFilter, variantFilter, classFilter, onlyModified, wOverrides]);

  const filteredArmors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return armors.filter((a) => {
      if (classFilter !== 'all' && a.bodyClass !== classFilter) return false;
      if (tierFilter !== 'all' && String(a.tierIndex) !== tierFilter) return false;
      if (variantFilter !== 'all' && String(a.variantIndex) !== variantFilter) return false;
      if (onlyModified && !aOverrides[a.id]) return false;
      if (q && !a.name.toLowerCase().includes(q) && !a.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [armors, query, classFilter, tierFilter, variantFilter, onlyModified, aOverrides]);

  const selectedWeapon = useMemo(
    () => weapons.find((w) => w.id === selectedWeaponId) || weapons[0],
    [weapons, selectedWeaponId]
  );
  const selectedArmor = useMemo(
    () => armors.find((a) => a.id === selectedArmorId) || armors[0],
    [armors, selectedArmorId]
  );

  const editWeapon = <K extends keyof WeaponDef>(id: string, key: K, value: WeaponDef[K]) => {
    setWeaponOverride(id, { [key]: value });
    bump();
  };

  const editArmor = <K extends keyof ArmorDef>(id: string, key: K, value: ArmorDef[K]) => {
    setArmorOverride(id, { [key]: value });
    bump();
  };

  const toggleWeaponClass = (w: WeaponDef, cls: BodyClass) => {
    if (w.mpCost > 0 && cls !== 'witch') return;
    const has = w.allowedClasses.includes(cls);
    const next = has ? w.allowedClasses.filter((c) => c !== cls) : [...w.allowedClasses, cls];
    if (next.length === 0) return;
    editWeapon(w.id, 'allowedClasses', next);
  };

  const handleCopyJson = async () => {
    const payload =
      subTab === 'weapons'
        ? { weaponOverrides: wOverrides }
        : subTab === 'armors'
        ? { armorOverrides: aOverrides }
        : { dropDifficultyLevels: DROP_DIFFICULTY_LEVELS };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedMsg('JSONをコピーしました');
      setTimeout(() => setCopiedMsg(''), 2000);
    } catch {
      setCopiedMsg('コピー失敗');
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-slate-50 text-slate-900">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-4 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('weapons')}
            className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'weapons' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            武器設定 ({weapons.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('armors')}
            className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'armors' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            体装備設定 ({armors.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('drops')}
            className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'drops' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            ドロップ難易度 (100段階)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('test')}
            className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'test' ? 'bg-blue-700 text-white' : 'bg-blue-50 text-blue-800 hover:bg-blue-100'
            }`}
          >
            テスト環境 (DPS検証)
          </button>
          <span className="ml-2 text-xs text-slate-500">
            特殊兵装は現在保留 · 変更は即座にゲームへ反映＆自動保存
          </span>
        </div>

        <div className="flex items-center gap-2">
          {copiedMsg && <span className="text-xs font-medium text-emerald-700">{copiedMsg}</span>}
          <button
            type="button"
            onClick={handleCopyJson}
            className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" />
            変更JSONコピー
          </button>
          {subTab === 'weapons' && Object.keys(wOverrides).length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearAllWeaponOverrides();
                bump();
              }}
              className="flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              全武器を初期値に戻す ({Object.keys(wOverrides).length})
            </button>
          )}
          {subTab === 'armors' && Object.keys(aOverrides).length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearAllArmorOverrides();
                bump();
              }}
              className="flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              全防具を初期値に戻す ({Object.keys(aOverrides).length})
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      {subTab !== 'drops' && subTab !== 'test' && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-100 px-4 py-2 text-xs">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="名前・ID検索..."
              className="w-44 rounded border border-slate-300 bg-white py-1 pl-7 pr-2 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>
          {subTab === 'weapons' && (
            <select
              value={archetypeFilter}
              onChange={(e) => setArchetypeFilter(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2 py-1"
            >
              <option value="all">武器種: すべて (21)</option>
              {WEAPON_ARCHETYPE_LIST.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          )}
          <select
            value={variantFilter}
            onChange={(e) => setVariantFilter(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2 py-1"
          >
            <option value="all">特徴: すべて (5)</option>
            <option value="0">1. 標準型</option>
            <option value="1">2. 速射/軽量・特化</option>
            <option value="2">3. 重撃/爆風・耐久</option>
            <option value="3">4. 長射程/精密</option>
            <option value="4">5. 過負荷/特殊</option>
          </select>
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2 py-1"
          >
            <option value="all">難易度: すべて (6段階)</option>
            {TIER_DEFS.map((t, i) => (
              <option key={t.key} value={String(i)}>
                {t.label} ({t.suffix})
              </option>
            ))}
          </select>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2 py-1"
          >
            <option value="all">職: すべて</option>
            {ALL_CLASSES.map((c) => (
              <option key={c} value={c}>
                {BODY_CLASS_LABELS[c]}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700">
            <input
              type="checkbox"
              checked={onlyModified}
              onChange={(e) => setOnlyModified(e.target.checked)}
            />
            変更済みのみ
          </label>
          <span className="ml-auto font-mono text-slate-500">
            表示: {subTab === 'weapons' ? filteredWeapons.length : filteredArmors.length} 件
          </span>
        </div>
      )}

      {/* Body */}
      {subTab === 'weapons' && (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Spreadsheet Table */}
          <div className="sheet-scroll flex-1 overflow-auto border-r border-slate-300 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-300 bg-slate-100 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="px-2 py-1.5 w-10 text-center">絵</th>
                  <th className="px-2 py-1.5">武器名</th>
                  <th className="px-2 py-1.5">種別/特徴</th>
                  <th className="px-2 py-1.5">難易度</th>
                  <th className="px-2 py-1.5 text-right">攻撃力</th>
                  <th className="px-2 py-1.5 text-right text-blue-700">30s DPS</th>
                  <th className="px-2 py-1.5 text-right">射程</th>
                  <th className="px-2 py-1.5 text-right">リロード</th>
                  <th className="px-2 py-1.5 text-right">弾数</th>
                  <th className="px-2 py-1.5 text-right">吹飛し</th>
                  <th className="px-2 py-1.5 text-right">溜め</th>
                  <th className="px-2 py-1.5 text-right">重量</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {filteredWeapons.map((w) => {
                  const isSel = selectedWeapon.id === w.id;
                  const modified = Boolean(wOverrides[w.id]);
                  const dpsInfo = weaponDpsMap.get(w.id) ?? computeWeapon30sDps(w);
                  return (
                    <tr
                      key={w.id}
                      onClick={() => setSelectedWeaponId(w.id)}
                      className={`cursor-pointer hover:bg-blue-50 ${
                        isSel ? 'bg-blue-100/80' : modified ? 'bg-amber-50/70' : ''
                      }`}
                    >
                      <td className="px-2 py-1 text-center">
                        <div className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-slate-50">
                          <WeaponIconSvg
                            iconType={w.iconType}
                            size={18}
                            accent={w.elementless ? '#c026d3' : '#2563eb'}
                          />
                        </div>
                      </td>
                      <td className="px-2 py-1 font-sans font-medium text-slate-900">
                        {w.name}
                        {modified && <span className="ml-1 text-[10px] font-bold text-amber-700">★変更</span>}
                      </td>
                      <td className="px-2 py-1 font-sans text-[11px] text-slate-600">
                        {w.archetypeLabel} / {w.variantLabel}
                      </td>
                      <td className="px-2 py-1 text-[11px] text-slate-700">{w.tierLabel}</td>
                      <td className="px-2 py-1 text-right font-semibold text-slate-900">{w.damage}</td>
                      <td className="px-2 py-1 text-right font-semibold text-blue-700">{dpsInfo.dps}</td>
                      <td className="px-2 py-1 text-right text-slate-700">{w.range}m</td>
                      <td className="px-2 py-1 text-right text-slate-700">{w.reloadTime > 0 ? `${w.reloadTime}s` : '—'}</td>
                      <td className="px-2 py-1 text-right text-slate-700">{w.maxUses === null ? '∞' : w.maxUses}</td>
                      <td className="px-2 py-1 text-right text-orange-700">{w.knockback}</td>
                      <td className="px-2 py-1 text-right text-fuchsia-700">{w.chargeTime > 0 ? `${w.chargeTime}s` : '—'}</td>
                      <td className="px-2 py-1 text-right text-slate-600">{w.weight}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Right Inspector Panel */}
          <div className="sheet-scroll w-96 shrink-0 overflow-y-auto bg-slate-50 p-4">
            <div className="mb-3 flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-slate-300 bg-white shadow-sm">
                  <WeaponIconSvg
                    iconType={selectedWeapon.iconType}
                    size={36}
                    accent={selectedWeapon.elementless ? '#c026d3' : '#2563eb'}
                  />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">{selectedWeapon.name}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {selectedWeapon.id} · {selectedWeapon.tierLabel} · {selectedWeapon.elementless ? '無属性魔法' : '属性対応'}
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-3 flex gap-2">
              {onEquipAndTest && (
                <button
                  type="button"
                  onClick={() => onEquipAndTest(selectedWeapon.id)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Swords className="h-3.5 w-3.5" />
                  装備してテスト
                </button>
              )}
              {wOverrides[selectedWeapon.id] && (
                <button
                  type="button"
                  onClick={() => {
                    clearWeaponOverride(selectedWeapon.id);
                    bump();
                  }}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  初期値に戻す
                </button>
              )}
            </div>

            <div className="space-y-2.5 text-xs">
              <label className="block">
                <span className="font-semibold text-slate-700">武器名</span>
                <input
                  type="text"
                  value={selectedWeapon.name}
                  onChange={(e) => editWeapon(selectedWeapon.id, 'name', e.target.value)}
                  className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                />
              </label>

              {(() => {
                const selDps = computeWeapon30sDps(selectedWeapon);
                return (
                  <div className="rounded border border-blue-200 bg-blue-50/80 p-2 font-mono text-[11px] space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="font-sans font-bold text-blue-900">30秒継続火力 (DPS)</span>
                      <span className="text-sm font-bold text-blue-950">{selDps.dps} / 秒</span>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-2 text-[10px] text-blue-800">
                      <span>30s計: {selDps.totalDamage} ({selDps.shotsFired}発 / リロ{selDps.reloadCount})</span>
                      <span>
                        制限: {selDps.limitedBy === 'ammo' ? '総弾数' : selDps.limitedBy === 'mp' ? 'MP' : '時間'}
                      </span>
                    </div>
                    {selectedWeapon.mpCost > 0 && (
                      <div className="text-[10px] font-semibold text-fuchsia-800">
                        消費MP効率: {selDps.damagePerMp} dmg/MP（{WITCH_MAX_MP}MP最大 {selDps.maxMpPoolDamage} dmg）
                      </div>
                    )}
                  </div>
                );
              })()}
              <div className="grid grid-cols-2 gap-2">
                <NumField label="攻撃力 (基本威力)" value={selectedWeapon.damage} step={1} min={1} onChange={(v) => editWeapon(selectedWeapon.id, 'damage', v)} />
                <NumField label="射程 / 攻撃範囲 (m)" value={selectedWeapon.range} step={0.1} min={0.5} onChange={(v) => editWeapon(selectedWeapon.id, 'range', v)} />
                <NumField label="連射間隔 (秒)" value={selectedWeapon.fireCooldown} step={0.02} min={0.04} onChange={(v) => editWeapon(selectedWeapon.id, 'fireCooldown', v)} />
                <NumField label="リロード時間 (秒)" value={selectedWeapon.reloadTime} step={0.1} min={0} onChange={(v) => editWeapon(selectedWeapon.id, 'reloadTime', v)} />
                <NumField label="マガジン弾数 (0=不要)" value={selectedWeapon.magSize} step={1} min={0} onChange={(v) => editWeapon(selectedWeapon.id, 'magSize', Math.round(v))} />
                <div>
                  <span className="font-semibold text-slate-700">総弾数 (∞=空欄)</span>
                  <div className="mt-0.5 flex gap-1">
                    <input
                      type="number"
                      min={1}
                      placeholder="∞"
                      value={selectedWeapon.maxUses ?? ''}
                      onChange={(e) =>
                        editWeapon(
                          selectedWeapon.id,
                          'maxUses',
                          e.target.value === '' ? null : Math.max(1, Math.round(Number(e.target.value)))
                        )
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => editWeapon(selectedWeapon.id, 'maxUses', null)}
                      className="rounded border border-slate-300 bg-slate-100 px-2 font-mono text-[11px] hover:bg-slate-200"
                    >
                      ∞
                    </button>
                  </div>
                </div>
                <NumField label="ノックバック (爆風)" value={selectedWeapon.knockback} step={0.5} min={-30} onChange={(v) => editWeapon(selectedWeapon.id, 'knockback', v)} />
                <NumField label="効果範囲 AoE (m)" value={selectedWeapon.aoeRadius} step={0.1} min={0} onChange={(v) => editWeapon(selectedWeapon.id, 'aoeRadius', v)} />
                <NumField label="弾速 (マス/秒)" value={selectedWeapon.bulletSpeed} step={0.5} min={0} onChange={(v) => editWeapon(selectedWeapon.id, 'bulletSpeed', v)} />
                <NumField label="重量" value={selectedWeapon.weight} step={0.5} min={0} onChange={(v) => editWeapon(selectedWeapon.id, 'weight', v)} />
                <NumField
                  label="消費MP (ウィッチ専用)"
                  value={selectedWeapon.mpCost}
                  step={1}
                  min={0}
                  onChange={(v) => {
                    const nextMp = Math.max(0, Math.round(v));
                    editWeapon(selectedWeapon.id, 'mpCost', nextMp);
                    if (nextMp > 0) {
                      editWeapon(selectedWeapon.id, 'allowedClasses', ['witch']);
                    }
                  }}
                />
                <NumField label="同時発射数" value={selectedWeapon.spreadCount} step={1} min={1} onChange={(v) => editWeapon(selectedWeapon.id, 'spreadCount', Math.round(v))} />
              </div>

              <div className="rounded border border-fuchsia-200 bg-fuchsia-50/70 p-2.5 space-y-2">
                <div className="text-[11px] font-bold text-fuchsia-900">溜め（チャージ）設定</div>
                <div className="grid grid-cols-2 gap-2">
                  <NumField label="溜め時間 (秒)" value={selectedWeapon.chargeTime} step={0.05} min={0} onChange={(v) => editWeapon(selectedWeapon.id, 'chargeTime', v)} />
                  <label className="block">
                    <span className="font-semibold text-slate-700">溜め効果</span>
                    <select
                      value={selectedWeapon.chargeEffect}
                      onChange={(e) => editWeapon(selectedWeapon.id, 'chargeEffect', e.target.value as ChargeEffectType)}
                      className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                    >
                      {Object.entries(CHARGE_EFFECT_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <input
                  type="text"
                  value={selectedWeapon.chargeDescription}
                  onChange={(e) => editWeapon(selectedWeapon.id, 'chargeDescription', e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="font-semibold text-slate-700">右手アイコン</span>
                  <select
                    value={selectedWeapon.iconType}
                    onChange={(e) => editWeapon(selectedWeapon.id, 'iconType', e.target.value as WeaponArchetypeId)}
                    className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                  >
                    {WEAPON_ARCHETYPE_LIST.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-1.5 pt-4 select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedWeapon.elementless)}
                    onChange={(e) => editWeapon(selectedWeapon.id, 'elementless', e.target.checked)}
                  />
                  <span>無属性（魔法・全層）</span>
                </label>
              </div>

              <div>
                <div className="mb-1 font-semibold text-slate-700">
                  装備可能体クラス{selectedWeapon.mpCost > 0 ? '（MP武器はウィッチ専用）' : ''}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_CLASSES.map((cls) => {
                    const active = selectedWeapon.allowedClasses.includes(cls);
                    const lockedByMp = selectedWeapon.mpCost > 0 && cls !== 'witch';
                    return (
                      <button
                        key={cls}
                        type="button"
                        disabled={lockedByMp}
                        onClick={() => toggleWeaponClass(selectedWeapon, cls)}
                        className={`rounded border px-2 py-1 text-[11px] font-medium ${
                          lockedByMp
                            ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                            : active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {BODY_CLASS_LABELS[cls]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <span className="font-semibold text-slate-700">説明文</span>
                <textarea
                  rows={2}
                  value={selectedWeapon.description}
                  onChange={(e) => editWeapon(selectedWeapon.id, 'description', e.target.value)}
                  className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {subTab === 'armors' && (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="sheet-scroll flex-1 overflow-auto border-r border-slate-300 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-300 bg-slate-100 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="px-2 py-1.5">体装備名</th>
                  <th className="px-2 py-1.5">職</th>
                  <th className="px-2 py-1.5">特徴</th>
                  <th className="px-2 py-1.5">難易度</th>
                  <th className="px-2 py-1.5 text-right">重量上限</th>
                  <th className="px-2 py-1.5 text-right">HP補正</th>
                  <th className="px-2 py-1.5 text-right">火力%</th>
                  <th className="px-2 py-1.5 text-right">飛翔%</th>
                  <th className="px-2 py-1.5 text-right">遠耐性%</th>
                  <th className="px-2 py-1.5 text-right">正面%</th>
                  <th className="px-2 py-1.5 text-right">回避%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {filteredArmors.map((a) => {
                  const isSel = selectedArmor.id === a.id;
                  const modified = Boolean(aOverrides[a.id]);
                  return (
                    <tr
                      key={a.id}
                      onClick={() => setSelectedArmorId(a.id)}
                      className={`cursor-pointer hover:bg-blue-50 ${
                        isSel ? 'bg-blue-100/80' : modified ? 'bg-amber-50/70' : ''
                      }`}
                    >
                      <td className="px-2 py-1 font-sans font-medium text-slate-900">
                        {a.name}
                        {modified && <span className="ml-1 text-[10px] font-bold text-amber-700">★変更</span>}
                      </td>
                      <td className="px-2 py-1 font-sans">{BODY_CLASS_LABELS[a.bodyClass]}</td>
                      <td className="px-2 py-1 font-sans text-[11px] text-slate-600">{a.variantLabel}</td>
                      <td className="px-2 py-1 text-[11px]">{a.tierLabel}</td>
                      <td className="px-2 py-1 text-right">{a.weightLimit}</td>
                      <td className="px-2 py-1 text-right">+{a.hpBonus}</td>
                      <td className="px-2 py-1 text-right">{a.damageBonusPct}%</td>
                      <td className="px-2 py-1 text-right">{a.flightDurationPct}%</td>
                      <td className="px-2 py-1 text-right">{a.rangedResistPct}%</td>
                      <td className="px-2 py-1 text-right">{a.frontResistPct}%</td>
                      <td className="px-2 py-1 text-right">{a.evasionPct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="sheet-scroll w-96 shrink-0 overflow-y-auto bg-slate-50 p-4 text-xs space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div>
                <div className="text-sm font-bold text-slate-900">{selectedArmor.name}</div>
                <div className="font-mono text-[11px] text-slate-500">
                  {selectedArmor.id} · {BODY_CLASS_LABELS[selectedArmor.bodyClass]} · {selectedArmor.tierLabel}
                </div>
              </div>
              {aOverrides[selectedArmor.id] && (
                <button
                  type="button"
                  onClick={() => {
                    clearArmorOverride(selectedArmor.id);
                    bump();
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] hover:bg-slate-100"
                >
                  初期値
                </button>
              )}
            </div>
            <label className="block">
              <span className="font-semibold text-slate-700">体装備名</span>
              <input
                type="text"
                value={selectedArmor.name}
                onChange={(e) => editArmor(selectedArmor.id, 'name', e.target.value)}
                className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <NumField label="装備可能重量" value={selectedArmor.weightLimit} step={1} min={5} onChange={(v) => editArmor(selectedArmor.id, 'weightLimit', v)} />
              <NumField label="HPボーナス" value={selectedArmor.hpBonus} step={5} min={0} onChange={(v) => editArmor(selectedArmor.id, 'hpBonus', v)} />
              <NumField label="移動速度倍率" value={selectedArmor.speedMult} step={0.02} min={0.5} onChange={(v) => editArmor(selectedArmor.id, 'speedMult', v)} />
              <NumField label="火力補正 (%)" value={selectedArmor.damageBonusPct} step={1} min={0} onChange={(v) => editArmor(selectedArmor.id, 'damageBonusPct', v)} />
              <NumField label="飛翔効率 (%)" value={selectedArmor.flightDurationPct} step={1} min={0} onChange={(v) => editArmor(selectedArmor.id, 'flightDurationPct', v)} />
              <NumField label="遠距離耐性 (%)" value={selectedArmor.rangedResistPct} step={1} min={0} onChange={(v) => editArmor(selectedArmor.id, 'rangedResistPct', v)} />
              <NumField label="正面軽減 (%)" value={selectedArmor.frontResistPct} step={1} min={0} onChange={(v) => editArmor(selectedArmor.id, 'frontResistPct', v)} />
              <NumField label="ダッシュ補正 (%)" value={selectedArmor.dashBonusPct} step={1} min={0} onChange={(v) => editArmor(selectedArmor.id, 'dashBonusPct', v)} />
              <NumField label="回避率 (%)" value={selectedArmor.evasionPct} step={1} min={0} onChange={(v) => editArmor(selectedArmor.id, 'evasionPct', v)} />
            </div>
            <label className="block">
              <span className="font-semibold text-slate-700">説明文</span>
              <textarea
                rows={2}
                value={selectedArmor.description}
                onChange={(e) => editArmor(selectedArmor.id, 'description', e.target.value)}
                className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
              />
            </label>
          </div>
        </div>
      )}

      {subTab === 'drops' && (
        <div className="sheet-scroll flex-1 overflow-auto bg-white p-4">
          <div className="mb-3 space-y-1 rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            <div>
              <strong>基本レア度上限:</strong> 選択した敵倍率に応じて ★1（VeryEasy）〜★6（Lunatic）の基準レア度上限が決まります。
              ボスは基準上限が中心（装備2個確定）、中ボスは上限付近、一般敵は下位レア中心で抽選されます。
            </div>
            <div>
              <strong>60ステージ以降の上位ドロップ:</strong> 60話以降は選択難易度より <strong>+1段上のレア度</strong> が稀にドロップし、
              80話以降は <strong>+2段上</strong> も極稀にドロップします（100話に向けて確率が緩やかに上昇）。
            </div>
            <div>
              <strong>武器種の制限:</strong> ドロップする武器は<strong>現在装備中の体装備（ナイト / ウィッチ / タンク / シーフ）で装備できる武器種のみ</strong>が抽選されます。
            </div>
          </div>
          <table className="w-full max-w-5xl border-collapse border border-slate-300 text-left text-xs">
            <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold text-slate-700">
              <tr>
                <th className="border border-slate-300 px-2 py-1.5 text-center">Lv/話</th>
                <th className="border border-slate-300 px-2 py-1.5">難易度帯</th>
                <th className="border border-slate-300 px-2 py-1.5 text-right">推奨敵倍率</th>
                <th className="border border-slate-300 px-2 py-1.5 text-center">基準上限</th>
                <th className="border border-slate-300 px-2 py-1.5 text-right">一般 +1段</th>
                <th className="border border-slate-300 px-2 py-1.5 text-right">中ボス +1段</th>
                <th className="border border-slate-300 px-2 py-1.5 text-right">ボス +1段</th>
                <th className="border border-slate-300 px-2 py-1.5 text-right">ボス +2段</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {DROP_DIFFICULTY_LEVELS.map((d) => {
                const nOdds = getHigherTierDropChances(d.level, 'normal');
                const mOdds = getHigherTierDropChances(d.level, 'mid_boss');
                const bOdds = getHigherTierDropChances(d.level, 'boss');
                const isOverZone = d.level >= 60;
                return (
                  <tr
                    key={d.level}
                    className={isOverZone ? 'bg-amber-50/40 hover:bg-amber-50' : 'hover:bg-slate-50'}
                  >
                    <td className="border border-slate-200 px-2 py-1 text-center font-semibold">
                      Lv.{d.level}
                    </td>
                    <td className="border border-slate-200 px-2 py-1 font-sans">{d.tierName}</td>
                    <td className="border border-slate-200 px-2 py-1 text-right">{d.enemyMultiplier}×</td>
                    <td className="border border-slate-200 px-2 py-1 text-center">★{d.rarityCap}</td>
                    <td className="border border-slate-200 px-2 py-1 text-right">
                      {nOdds.plusOneChance > 0 ? `${(nOdds.plusOneChance * 100).toFixed(1)}%` : '—'}
                    </td>
                    <td className="border border-slate-200 px-2 py-1 text-right">
                      {mOdds.plusOneChance > 0 ? `${(mOdds.plusOneChance * 100).toFixed(1)}%` : '—'}
                    </td>
                    <td className="border border-slate-200 px-2 py-1 text-right">
                      {bOdds.plusOneChance > 0 ? `${(bOdds.plusOneChance * 100).toFixed(1)}%` : '—'}
                    </td>
                    <td className="border border-slate-200 px-2 py-1 text-right">
                      {bOdds.plusTwoChance > 0 ? `${(bOdds.plusTwoChance * 100).toFixed(1)}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'test' && (
        <div className="sheet-scroll flex-1 overflow-auto bg-slate-100">
          <DpsTestLab
            mode="creator"
            initialWeaponId={selectedWeapon.id}
            initialArmorId={selectedArmor.id}
            initialClass={selectedWeapon.mpCost > 0 ? 'witch' : selectedWeapon.allowedClasses[0]}
            onChangedTick={rev}
            onLaunchTestRange={onLaunchTestRange}
          />
        </div>
      )}
    </div>
  );
}

function NumField({
  label,
  value,
  step,
  min,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  min?: number;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block">
      <span className="font-semibold text-slate-700">{label}</span>
      <input
        type="number"
        step={step}
        min={min}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (!Number.isNaN(n)) onChange(n);
        }}
        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono"
      />
    </label>
  );
}
