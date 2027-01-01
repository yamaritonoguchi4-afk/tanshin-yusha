import { useEffect, useMemo, useState } from 'react';
import { Play, Plus, Trash2, X } from 'lucide-react';
import {
  BODY_CLASS_BASE,
  canClassEquipWeapon,
  getAllEffectiveArmors,
  getAllEffectiveWeapons,
  getResearchBonusPct,
  SPECIAL_CATALOG,
  TIER_DEFS,
  WEAPON_ARCHETYPE_LIST,
  WeaponDef,
} from '../game/catalog';
import { getEffectiveRoleStats } from '../game/mapGen';
import type { BodyClass, PlayerProfile, TestRangeConfig } from '../game/types';
import {
  ALL_ENEMY_TEST_TARGETS,
  canElementHitLayer,
  computeWeapon30sDps,
  IMMORTAL_DUMMY_TARGET,
  TestTargetDef,
} from '../game/weaponStats';
import { WeaponIconSvg } from './WeaponIconSvg';

interface DpsTestLabProps {
  mode: 'creator' | 'player';
  profile?: PlayerProfile;
  initialWeaponId?: string;
  initialArmorId?: string;
  initialClass?: BodyClass;
  onChangedTick?: number;
  onLaunchTestRange?: (cfg: TestRangeConfig) => void;
}

const ALL_CLASSES: BodyClass[] = ['knight', 'witch', 'tank', 'thief'];

export function DpsTestLab({
  mode,
  profile,
  initialWeaponId,
  initialArmorId,
  initialClass,
  onChangedTick = 0,
  onLaunchTestRange,
}: DpsTestLabProps) {
  const effectiveWeapons = useMemo(() => getAllEffectiveWeapons(), [onChangedTick]);
  const effectiveArmors = useMemo(() => getAllEffectiveArmors(), [onChangedTick]);
  const weaponMap = useMemo(
    () => new Map(effectiveWeapons.map((w) => [w.id, w])),
    [effectiveWeapons]
  );
  // Precompute 30s base DPS once per weapon catalog revision to keep rendering instant
  const baseDpsMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of effectiveWeapons) {
      m.set(w.id, computeWeapon30sDps(w, { durationSec: 30 }).dps);
    }
    return m;
  }, [effectiveWeapons]);

  const [bodyClass, setBodyClass] = useState<BodyClass>(
    mode === 'player' && profile ? profile.bodyClass : initialClass || 'knight'
  );
  const [archFilter, setArchFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [selectedWeaponId, setSelectedWeaponId] = useState<string>(
    initialWeaponId || (mode === 'player' && profile ? profile.equippedWeaponIds[0] : 'handgun')
  );
  const [selectedArmorId, setSelectedArmorId] = useState<string>(
    initialArmorId || (mode === 'player' && profile ? profile.equippedArmorId : 'knight_mail')
  );
  const [selectedSpecialId, setSelectedSpecialId] = useState<string>(
    mode === 'player' && profile ? profile.equippedSpecialId || '' : ''
  );

  // Multi-weapon sortie loadout (unlimited slots as long as weight allows; duplicates allowed)
  const [loadoutWeaponIds, setLoadoutWeaponIds] = useState<string[]>(() => {
    if (mode === 'player' && profile && profile.equippedWeaponIds.length > 0) {
      return [...profile.equippedWeaponIds];
    }
    return [initialWeaponId || 'handgun'];
  });
  const [targetKey, setTargetKey] = useState<string>('dummy');
  const [enemyMult, setEnemyMult] = useState<number>(1);
  const [targetMove, setTargetMove] = useState<boolean>(false);
  const [distanceM, setDistanceM] = useState<number>(3.0);
  const [hitRatioPct, setHitRatioPct] = useState<number>(100);
  const [loadoutNote, setLoadoutNote] = useState<string>('');

  // Sync player class if profile updates in player mode
  useEffect(() => {
    if (mode === 'player' && profile) {
      setBodyClass(profile.bodyClass);
    }
  }, [mode, profile?.bodyClass]);

  const availableArmors = useMemo(() => {
    return effectiveArmors.filter((a) => {
      if (a.bodyClass !== bodyClass) return false;
      if (mode === 'player' && profile && !(profile.ownedArmors[a.id] > 0)) return false;
      return true;
    });
  }, [effectiveArmors, bodyClass, mode, profile]);

  const selectedArmor =
    availableArmors.find((a) => a.id === selectedArmorId) || availableArmors[0];
  const weightLimit = selectedArmor?.weightLimit ?? BODY_CLASS_BASE[bodyClass].weightLimit;

  const classLegalWeapons = useMemo(() => {
    return effectiveWeapons.filter((w) => {
      if (!canClassEquipWeapon(w, bodyClass)) return false;
      if (w.weight > weightLimit + 1e-6) return false;
      if (mode === 'player' && profile && !(profile.ownedWeapons[w.id] > 0)) return false;
      return true;
    });
  }, [effectiveWeapons, bodyClass, weightLimit, mode, profile]);

  const availableArchetypes = useMemo(() => {
    const set = new Set(classLegalWeapons.map((w) => w.archetype));
    return WEAPON_ARCHETYPE_LIST.filter((a) => set.has(a.id));
  }, [classLegalWeapons]);

  const availableTiers = useMemo(() => {
    const set = new Set(classLegalWeapons.map((w) => w.tierIndex));
    return TIER_DEFS.map((t, i) => ({ t, i })).filter(({ i }) => set.has(i));
  }, [classLegalWeapons]);

  useEffect(() => {
    if (archFilter !== 'all' && !availableArchetypes.some((a) => a.id === archFilter)) {
      setArchFilter('all');
    }
  }, [archFilter, availableArchetypes]);

  useEffect(() => {
    if (tierFilter !== 'all' && !availableTiers.some(({ i }) => String(i) === tierFilter)) {
      setTierFilter('all');
    }
  }, [tierFilter, availableTiers]);

  const availableWeapons = useMemo(() => {
    return classLegalWeapons.filter((w) => {
      if (archFilter !== 'all' && w.archetype !== archFilter) return false;
      if (tierFilter !== 'all' && String(w.tierIndex) !== tierFilter) return false;
      return true;
    });
  }, [classLegalWeapons, archFilter, tierFilter]);

  const availableSpecials = useMemo(() => {
    return SPECIAL_CATALOG.filter((s) => {
      if (!s.allowedClasses.includes(bodyClass)) return false;
      if (s.weight > weightLimit + 1e-6) return false;
      if (mode === 'player' && profile && !(profile.ownedSpecials[s.id] > 0)) return false;
      return true;
    });
  }, [bodyClass, weightLimit, mode, profile]);

  // Creator sees all targets; Player sees dummy + defeated enemy types only
  const availableTargets: TestTargetDef[] = useMemo(() => {
    if (mode === 'creator') {
      return [IMMORTAL_DUMMY_TARGET, ...ALL_ENEMY_TEST_TARGETS];
    }
    const defeated = new Set(profile?.defeatedEnemyKeys || []);
    return [
      IMMORTAL_DUMMY_TARGET,
      ...ALL_ENEMY_TEST_TARGETS.filter((t) => defeated.has(t.key)),
    ];
  }, [mode, profile?.defeatedEnemyKeys]);

  const selectedWeapon: WeaponDef | undefined =
    availableWeapons.find((w) => w.id === selectedWeaponId) ||
    classLegalWeapons.find((w) => w.id === selectedWeaponId) ||
    availableWeapons[0] ||
    classLegalWeapons[0];
  const selectedSpecial = availableSpecials.find((s) => s.id === selectedSpecialId) || null;
  const selectedTarget =
    availableTargets.find((t) => t.key === targetKey) || IMMORTAL_DUMMY_TARGET;

  useEffect(() => {
    setLoadoutWeaponIds((prev) => {
      const legal = prev.filter((id) => {
        const w = weaponMap.get(id);
        if (!w) return false;
        if (!canClassEquipWeapon(w, bodyClass)) return false;
        if (w.weight > weightLimit + 1e-6) return false;
        if (mode === 'player' && profile && !(profile.ownedWeapons[id] > 0)) return false;
        return true;
      });
      if (legal.length === prev.length) return prev;
      return legal;
    });
  }, [bodyClass, weightLimit, mode, profile, weaponMap]);

  useEffect(() => {
    if (selectedSpecialId && !availableSpecials.some((s) => s.id === selectedSpecialId)) {
      setSelectedSpecialId('');
    }
  }, [availableSpecials, selectedSpecialId]);

  useEffect(() => {
    if (selectedWeapon && selectedWeapon.id !== selectedWeaponId) {
      setSelectedWeaponId(selectedWeapon.id);
    }
  }, [selectedWeapon, selectedWeaponId]);

  useEffect(() => {
    if (selectedArmor && selectedArmor.id !== selectedArmorId) {
      setSelectedArmorId(selectedArmor.id);
    }
  }, [selectedArmor, selectedArmorId]);

  const loadoutWeapons = useMemo(
    () =>
      loadoutWeaponIds
        .map((id) => weaponMap.get(id))
        .filter((w): w is WeaponDef => Boolean(w)),
    [loadoutWeaponIds, weaponMap]
  );
  const weaponsTotalWeight = loadoutWeapons.reduce((sum, w) => sum + w.weight, 0);
  const totalLoadoutWeight = Number((weaponsTotalWeight + (selectedSpecial?.weight || 0)).toFixed(1));
  const remainingWeight = Number((weightLimit - totalLoadoutWeight).toFixed(1));
  const weightPct = Math.min(100, Math.max(0, (totalLoadoutWeight / Math.max(1, weightLimit)) * 100));
  const isOverweight = totalLoadoutWeight > weightLimit + 1e-6;
  const overweightPct = isOverweight
    ? Math.round(((totalLoadoutWeight - weightLimit) / Math.max(1, weightLimit)) * 100)
    : 0;

  const addableWeapons = useMemo(() => {
    return availableWeapons.filter((w) => totalLoadoutWeight + w.weight <= weightLimit + 1e-6);
  }, [availableWeapons, totalLoadoutWeight, weightLimit]);

  const handleAddWeaponToLoadout = (w: WeaponDef) => {
    if (!canClassEquipWeapon(w, bodyClass)) return;
    if (totalLoadoutWeight + w.weight > weightLimit + 1e-6) {
      setLoadoutNote(
        `重量上限オーバーのため「${w.name}」(重量${w.weight}) は追加できません（残り ${Math.max(0, remainingWeight)}）`
      );
      return;
    }
    setLoadoutWeaponIds((prev) => [...prev, w.id]);
    setSelectedWeaponId(w.id);
    setLoadoutNote(`「${w.name}」を出撃枠 #${loadoutWeaponIds.length + 1} に追加しました`);
  };

  const handleRemoveWeaponAt = (index: number) => {
    setLoadoutWeaponIds((prev) => prev.filter((_, i) => i !== index));
    setLoadoutNote('');
  };

  const handleLaunch = () => {
    if (!onLaunchTestRange || !selectedArmor) return;
    if (loadoutWeaponIds.length === 0) {
      setLoadoutNote('出撃する武器を1本以上追加してください');
      return;
    }
    onLaunchTestRange({
      bodyClass,
      armorId: selectedArmor.id,
      weaponIds: [...loadoutWeaponIds],
      specialId: selectedSpecial?.id || null,
      targetKey: selectedTarget.key,
      enemyMultiplier: enemyMult,
      targetMove,
      sourceTab: mode === 'creator' ? 'creator_weapons' : 'player_hub',
    });
  };

  const targetMaxHp = useMemo(() => {
    if (selectedTarget.infiniteHp || selectedTarget.role === 'dummy') return Infinity;
    const stats = getEffectiveRoleStats(selectedTarget.role);
    return Math.max(1, Math.round(stats.baseHp * enemyMult));
  }, [selectedTarget, enemyMult]);

  const researchBonusPct =
    mode === 'player' && profile && selectedWeapon
      ? getResearchBonusPct(profile.ownedWeapons[selectedWeapon.id] || 0)
      : 0;
  const armorBonusPct = selectedArmor?.damageBonusPct || 0;
  const totalDmgMult = (1 + armorBonusPct / 100) * (1 + researchBonusPct / 100);

  const hitsLayer = selectedWeapon
    ? canElementHitLayer(
        selectedWeapon.defaultElement,
        selectedWeapon.elementless,
        selectedWeapon.aoeRadius,
        selectedTarget.layer
      )
    : false;
  const inRange = selectedWeapon ? distanceM <= selectedWeapon.range + 0.35 : false;
  const effectiveHitRatio = hitsLayer && inRange ? hitRatioPct / 100 : 0;

  const rawDpsResult = useMemo(
    () =>
      selectedWeapon
        ? computeWeapon30sDps(selectedWeapon, { durationSec: 30, damageMultiplier: 1, hitRatio: 1 })
        : null,
    [selectedWeapon]
  );

  const effDpsResult = useMemo(
    () =>
      selectedWeapon
        ? computeWeapon30sDps(selectedWeapon, {
            durationSec: 30,
            damageMultiplier: totalDmgMult,
            hitRatio: effectiveHitRatio,
            recordTimeline: true,
          })
        : null,
    [selectedWeapon, totalDmgMult, effectiveHitRatio]
  );

  const ttkSec =
    !selectedTarget.infiniteHp && effDpsResult && effDpsResult.dps > 0 && Number.isFinite(targetMaxHp)
      ? targetMaxHp / effDpsResult.dps
      : null;

  const chartPoints = effDpsResult?.timeline || [];
  const maxChartDmg = Math.max(100, ...chartPoints.map((p) => p.dmg));
  const svgPts = chartPoints
    .map((p) => `${(p.t / 30) * 280},${64 - (p.dmg / maxChartDmg) * 56}`)
    .join(' ');

  return (
    <div className="flex flex-col gap-3 p-4 text-xs text-slate-900">
      {/* Multi-weapon loadout builder + Real-Map Test Launch */}
      <div className="rounded-lg border-2 border-blue-200 bg-white p-3 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-slate-900">
              実戦テスト出撃セットアップ（複数武器・重量上限まで自由編成）
            </div>
            <div className="text-[11px] text-slate-600">
              通常の120×120ミッション画面で移動・ダッシュ・飛翔（青色表示）・遮蔽物・地中穴・武器切替（Q / 右クリック / 数字キー）を試せます。セーブデータは上書きされません。
            </div>
          </div>
          {onLaunchTestRange && (
            <button
              type="button"
              onClick={handleLaunch}
              disabled={loadoutWeaponIds.length === 0 || !selectedArmor}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
            >
              <Play className="h-4 w-4 fill-current" />
              実戦マップでテスト出撃（武器{loadoutWeaponIds.length}本）
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block">
            <span className="font-semibold text-slate-600">職（体クラス）</span>
            <select
              value={bodyClass}
              disabled={mode === 'player'}
              onChange={(e) => setBodyClass(e.target.value as BodyClass)}
              className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 disabled:bg-slate-100 disabled:text-slate-600"
            >
              {ALL_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {BODY_CLASS_BASE[c].label} (上限 {BODY_CLASS_BASE[c].weightLimit})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="font-semibold text-slate-600">体装備</span>
            <select
              value={selectedArmor?.id || ''}
              onChange={(e) => setSelectedArmorId(e.target.value)}
              className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
            >
              {availableArmors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} (火力+{a.damageBonusPct}% / 上限{a.weightLimit})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="font-semibold text-slate-600">特殊兵装</span>
            <select
              value={selectedSpecialId}
              onChange={(e) => setSelectedSpecialId(e.target.value)}
              className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
            >
              <option value="">なし</option>
              {availableSpecials.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name} (重量 {sp.weight})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="font-semibold text-slate-600">
              テスト対象{mode === 'player' ? '（撃破済み）' : '（全種）'}
            </span>
            <select
              value={selectedTarget.key}
              onChange={(e) => setTargetKey(e.target.value)}
              className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
            >
              {availableTargets.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end gap-2">
            {!selectedTarget.infiniteHp && (
              <label className="block w-20">
                <span className="font-semibold text-slate-600">敵倍率</span>
                <select
                  value={enemyMult}
                  onChange={(e) => setEnemyMult(Number(e.target.value))}
                  className="mt-0.5 w-full rounded border border-slate-300 bg-white px-1.5 py-1 font-mono"
                >
                  {[1, 2, 4, 8, 16, 32, 64].map((m) => (
                    <option key={m} value={m}>
                      {m}×
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block flex-1">
              <span className="font-semibold text-slate-600">敵の動き</span>
              <select
                value={targetMove ? 'move' : 'stop'}
                disabled={selectedTarget.infiniteHp}
                onChange={(e) => setTargetMove(e.target.value === 'move')}
                className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 disabled:bg-slate-100 disabled:text-slate-500"
              >
                <option value="stop">動かない・反撃なし</option>
                <option value="move">実戦AI・反撃あり</option>
              </select>
            </label>
          </div>
        </div>

        {/* Multi-weapon Loadout Bar + Weight Meter */}
        <div className="rounded border border-slate-200 bg-slate-50 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-slate-800">
              <span>出撃武器スロット（{loadoutWeaponIds.length}本）</span>
              <span
                className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                  isOverweight
                    ? 'bg-red-100 text-red-800'
                    : 'bg-blue-100 text-blue-900'
                }`}
              >
                重量 {totalLoadoutWeight} / {weightLimit}
                {isOverweight ? `（超過-${overweightPct}%）` : `（残り ${remainingWeight}）`}
              </span>
            </div>
            {loadoutWeaponIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setLoadoutWeaponIds([]);
                  setLoadoutNote('出撃武器スロットを空にしました');
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
              >
                <Trash2 className="h-3 w-3" />
                全解除
              </button>
            )}
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full transition-all duration-150 ${
                isOverweight ? 'bg-red-500' : weightPct > 85 ? 'bg-amber-500' : 'bg-blue-600'
              }`}
              style={{ width: `${weightPct}%` }}
            />
          </div>

          {loadoutWeapons.length === 0 ? (
            <div className="py-1 text-[11px] text-slate-500">
              下の一覧から「＋追加」ボタンを押して、重量上限まで武器を自由に組み合わせてください（同じ武器の複数持ちも可能）。
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {loadoutWeapons.map((w, idx) => (
                <div
                  key={`${w.id}-${idx}`}
                  onClick={() => setSelectedWeaponId(w.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2 py-1 text-[11px] transition-colors ${
                    selectedWeapon?.id === w.id
                      ? 'border-blue-600 bg-blue-50 text-blue-950'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <span className="font-mono font-bold text-slate-500">#{idx + 1}</span>
                  <WeaponIconSvg
                    iconType={w.iconType}
                    size={13}
                    accent={w.elementless ? '#c026d3' : '#2563eb'}
                  />
                  <span className="font-semibold">{w.name}</span>
                  <span className="font-mono text-[10px] text-slate-500">w{w.weight}</span>
                  <button
                    type="button"
                    aria-label={`${w.name}を外す`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveWeaponAt(idx);
                    }}
                    className="ml-0.5 rounded p-0.5 text-slate-400 hover:bg-red-100 hover:text-red-700"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {loadoutNote && (
            <div className="text-[11px] font-medium text-blue-800">{loadoutNote}</div>
          )}
        </div>

        {/* Weapon Browser for Adding Multiple Weapons */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-700">
              追加できる武器（{addableWeapons.length}種）
            </span>
            <select
              value={archFilter}
              onChange={(e) => setArchFilter(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px]"
            >
              <option value="all">全武器種</option>
              {availableArchetypes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
            {mode === 'creator' && (
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px]"
              >
                <option value="all">全難易度</option>
                {availableTiers.map(({ t, i }) => (
                  <option key={t.key} value={String(i)}>
                    {t.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="max-h-60 overflow-auto rounded border border-slate-200">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead className="sticky top-0 bg-slate-100 text-slate-700">
                <tr>
                  <th className="border-b border-slate-200 px-2 py-1">武器名</th>
                  <th className="border-b border-slate-200 px-2 py-1 text-right">威力</th>
                  <th className="border-b border-slate-200 px-2 py-1 text-right">30s DPS</th>
                  <th className="border-b border-slate-200 px-2 py-1 text-right">重量</th>
                  <th className="border-b border-slate-200 px-2 py-1 text-right">MP</th>
                  <th className="border-b border-slate-200 px-2 py-1 text-center w-20">編成</th>
                </tr>
              </thead>
              <tbody>
                {addableWeapons.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-3 text-center text-[11px] text-slate-500">
                      現在の残り重量（{Math.max(0, remainingWeight)}）で装備できる武器がありません。上のスロットから武器を外すと表示されます。
                    </td>
                  </tr>
                ) : (
                  addableWeapons.map((w) => {
                    const dps = baseDpsMap.get(w.id) ?? 0;
                    const isSel = selectedWeapon?.id === w.id;
                    return (
                      <tr
                        key={w.id}
                        onClick={() => setSelectedWeaponId(w.id)}
                        className={`cursor-pointer border-b border-slate-100 ${
                          isSel ? 'bg-blue-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-2 py-1">
                          <div className="flex items-center gap-1.5">
                            <WeaponIconSvg
                              iconType={w.iconType}
                              size={14}
                              accent={w.elementless ? '#c026d3' : '#2563eb'}
                            />
                            <span className="font-medium text-slate-900">{w.name}</span>
                          </div>
                        </td>
                        <td className="px-2 py-1 text-right font-mono">{w.damage}</td>
                        <td className="px-2 py-1 text-right font-mono font-semibold text-blue-800">{dps}</td>
                        <td className="px-2 py-1 text-right font-mono">{w.weight}</td>
                        <td className="px-2 py-1 text-right font-mono text-fuchsia-800">
                          {w.mpCost > 0 ? w.mpCost : '-'}
                        </td>
                        <td className="px-2 py-1 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddWeaponToLoadout(w);
                            }}
                            className="inline-flex items-center gap-0.5 rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-700"
                          >
                            <Plus className="h-3 w-3" />
                            追加
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Lightweight instant 30s DPS reference (no animation loop) */}
      {rawDpsResult && effDpsResult && selectedWeapon && (
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-slate-800">
              選択武器の30秒継続火力（DPS）：{selectedWeapon.name}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <label className="flex items-center gap-2">
                <span className="font-semibold text-slate-600">想定距離 {distanceM.toFixed(1)}m</span>
                <input
                  type="range"
                  min={1}
                  max={11}
                  step={0.5}
                  value={distanceM}
                  onChange={(e) => setDistanceM(Number(e.target.value))}
                  className="w-24"
                />
              </label>
              <label className="flex items-center gap-2">
                <span className="font-semibold text-slate-600">想定命中 {hitRatioPct}%</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={10}
                  value={hitRatioPct}
                  onChange={(e) => setHitRatioPct(Number(e.target.value))}
                  className="w-24"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
              <div className="rounded border border-blue-200 bg-blue-50 p-2">
                <div className="font-sans text-[10px] font-semibold text-blue-800">単体基準DPS</div>
                <div className="text-base font-bold text-blue-950">{rawDpsResult.dps}/秒</div>
                <div className="text-[10px] text-blue-800">{rawDpsResult.totalDamage} dmg</div>
              </div>
              <div className="rounded border border-emerald-200 bg-emerald-50 p-2">
                <div className="font-sans text-[10px] font-semibold text-emerald-800">実効DPS</div>
                <div className="text-base font-bold text-emerald-950">{effDpsResult.dps}/秒</div>
                <div className="text-[10px] text-emerald-800">
                  {!inRange ? '射程外' : !hitsLayer ? '属性無効' : `×${totalDmgMult.toFixed(2)}`}
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-2">
                <div className="font-sans text-[10px] text-slate-500">1発全弾 / 制限</div>
                <div className="font-bold">{effDpsResult.perShotDamage} dmg</div>
                <div className="text-[10px] text-slate-600">
                  {rawDpsResult.limitedBy === 'ammo'
                    ? '総弾数切れ'
                    : rawDpsResult.limitedBy === 'mp'
                    ? 'MP不足'
                    : `リロード${rawDpsResult.reloadCount}回`}
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-2">
                <div className="font-sans text-[10px] text-slate-500">撃破目安(TTK)</div>
                <div className="font-bold">
                  {selectedTarget.infiniteHp
                    ? '∞'
                    : ttkSec !== null
                    ? `${ttkSec.toFixed(1)} 秒`
                    : '撃破不可'}
                </div>
                {selectedWeapon.mpCost > 0 && (
                  <div className="text-[10px] text-fuchsia-800">{rawDpsResult.damagePerMp} dmg/MP</div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 rounded border border-slate-200 bg-slate-50 p-2">
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-slate-600">
                <span>30秒累積ダメージ推移（実効・非チャージ）</span>
                <span className="font-mono">最大 {Math.round(maxChartDmg)} dmg</span>
              </div>
              <svg viewBox="0 0 280 70" className="h-14 w-full overflow-visible">
                <line x1="0" y1="64" x2="280" y2="64" stroke="#cbd5e1" strokeWidth="1" />
                <polyline
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="2"
                  points={svgPts}
                />
                <text x="0" y="70" fontSize="8" fill="#64748b">0s</text>
                <text x="135" y="70" fontSize="8" fill="#64748b">15s</text>
                <text x="266" y="70" fontSize="8" fill="#64748b">30s</text>
              </svg>
            </div>
          </div>

          {mode === 'player' && availableTargets.length === 1 && (
            <p className="text-[11px] text-slate-500">
              ※ ミッションで敵を撃破すると、倒したことがある敵ユニットがテスト対象に追加されます。
            </p>
          )}
        </div>
      )}
    </div>
  );
}
