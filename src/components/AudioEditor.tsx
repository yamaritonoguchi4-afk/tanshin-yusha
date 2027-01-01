import { useEffect, useMemo, useState } from 'react';
import { Music, Play, RotateCcw, Sliders, Square, Volume2, VolumeX } from 'lucide-react';
import { SE_CATALOG, SeId, SePersistedState, soundFX } from '../game/audio';
import { BGM_50_TRACKS, BgmSlotKind, bgmFX } from '../game/bgm';
import { GameConfig } from '../game/types';

interface AudioEditorProps {
  config: GameConfig;
  onUpdateConfig: (partial: Partial<GameConfig>) => void;
}

type AudioSection = 'bgm' | 'se' | 'other';

const DISTRICT_SHORT_LABELS = [
  '1.沖縄',
  '2.九州',
  '3.中国',
  '4.四国',
  '5.近畿',
  '6.中部',
  '7.東北',
  '8.北海道',
  '9.関東',
  '10.東京',
];

export function AudioEditor({ config, onUpdateConfig }: AudioEditorProps) {
  const [section, setSection] = useState<AudioSection>('bgm');
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [districtFilter, setDistrictFilter] = useState<number>(0); // 0 = all 40, 1..10 = specific district
  const [slotFilter, setSlotFilter] = useState<'all' | BgmSlotKind>('all');
  const [undergroundPreview, setUndergroundPreview] = useState<boolean>(() => bgmFX.isUnderground());
  const [drumLevel, setDrumLevel] = useState<number>(() => bgmFX.getDrumLevel());
  const [seState, setSeState] = useState<SePersistedState>(() => soundFX.getState());
  const [lastPreviewSe, setLastPreviewSe] = useState<string>('');

  useEffect(() => {
    setSeState(soundFX.getState());
  }, []);

  const bgmVolume = config.bgmVolume ?? 0.7;
  const bgmMuted = Boolean(config.bgmMuted);

  const filteredTracks = useMemo(() => {
    return BGM_50_TRACKS.filter((t) => {
      if (districtFilter !== 0 && t.districtId !== districtFilter) return false;
      if (slotFilter !== 'all' && t.slotKind !== slotFilter) return false;
      return true;
    });
  }, [districtFilter, slotFilter]);

  const handleToggleTrack = (trackId: string, tempoScale = 1.0) => {
    if (playingTrackId === trackId) {
      bgmFX.stop();
      setPlayingTrackId(null);
      return;
    }
    bgmFX.setSettings(true, bgmVolume, false);
    bgmFX.previewTrackById(trackId, undergroundPreview, tempoScale);
    setPlayingTrackId(trackId);
    if (bgmMuted) {
      onUpdateConfig({ bgmMuted: false });
    }
  };

  const handleStopBgm = () => {
    bgmFX.stop();
    setPlayingTrackId(null);
  };

  const handleToggleUnderground = (next: boolean) => {
    setUndergroundPreview(next);
    bgmFX.setUnderground(next);
  };

  const handleDrumLevelChange = (val: number) => {
    setDrumLevel(val);
    bgmFX.setDrumLevel(val);
  };

  const handleSeMasterVolume = (val: number) => {
    soundFX.setMasterVolume(val);
    setSeState(soundFX.getState());
  };

  const handleSeItemToggle = (id: SeId, enabled: boolean) => {
    soundFX.setItemConfig(id, { enabled });
    setSeState(soundFX.getState());
  };

  const handleSeItemVolume = (id: SeId, volume: number) => {
    soundFX.setItemConfig(id, { volume });
    setSeState(soundFX.getState());
  };

  const handlePreviewSe = (id: SeId, label: string) => {
    soundFX.previewSe(id);
    setLastPreviewSe(label);
  };

  const handleResetSe = () => {
    const next = soundFX.resetDefaults();
    setSeState(next);
    setLastPreviewSe('初期設定にリセットしました');
  };

  const categories = ['攻撃', '命中・撃破', '環境・警報', '回収・結果'] as const;

  const slotBadgeColor = (kind: BgmSlotKind) => {
    switch (kind) {
      case 'intel':
        return 'bg-teal-100 text-teal-900';
      case 'defense':
        return 'bg-indigo-100 text-indigo-900';
      case 'approach':
        return 'bg-sky-100 text-sky-900';
      case 'assault':
        return 'bg-amber-100 text-amber-900';
      case 'boss':
        return 'bg-rose-100 text-rose-900';
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-slate-50 text-slate-900 overflow-hidden">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-4 py-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-white">
            <Volume2 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">音源設定（全50曲BGM / SE / その他の音）</h2>
            <p className="text-[11px] text-slate-500">
              10自治区×各5曲（計50曲・独立作曲）を滑らかなレガート＆残響エンジンで試聴・調整できます
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-0.5 text-xs">
          {(
            [
              { id: 'bgm', label: '曲（全50曲）', icon: Music },
              { id: 'se', label: 'SE（効果音）', icon: Volume2 },
              { id: 'other', label: 'その他の音', icon: Sliders },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = section === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                  active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Scrollable body */}
      <div className="sheet-scroll flex-1 min-h-0 overflow-y-auto px-4 py-5 pb-20">
        <div className="mx-auto max-w-5xl space-y-5">
          {/* Quick status strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>BGM（曲）</span>
                <span className="font-mono text-slate-500">
                  {!bgmMuted ? `${Math.round(bgmVolume * 100)}%` : 'ミュート中'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(bgmVolume * 100)}
                onChange={(e) => {
                  const vol = Number(e.target.value) / 100;
                  onUpdateConfig({ bgmVolume: vol });
                  bgmFX.setSettings(!bgmMuted, vol, bgmMuted);
                }}
                className="mt-2 w-full accent-blue-600"
              />
              <div className="mt-2 flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const next = !bgmMuted;
                    onUpdateConfig({ bgmMuted: next });
                    bgmFX.setSettings(!next, bgmVolume, next);
                  }}
                  className={`inline-flex items-center gap-1 rounded border px-2.5 py-0.5 font-medium ${
                    bgmMuted ? 'border-red-500 bg-red-50 text-red-700' : 'border-blue-600 bg-blue-50 text-blue-800'
                  }`}
                >
                  {bgmMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                  {bgmMuted ? 'BGM OFF（ミュート）' : 'BGM ON'}
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>SE（効果音全体）</span>
                <span className="font-mono text-slate-500">
                  {config.soundEnabled ? `${Math.round(seState.masterVolume * 100)}%` : 'OFF'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(seState.masterVolume * 100)}
                onChange={(e) => handleSeMasterVolume(Number(e.target.value) / 100)}
                className="mt-2 w-full accent-slate-900"
              />
              <div className="mt-2 flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const next = !config.soundEnabled;
                    onUpdateConfig({ soundEnabled: next });
                    soundFX.enabled = next;
                  }}
                  className={`rounded border px-2 py-0.5 font-medium ${
                    config.soundEnabled ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-600'
                  }`}
                >
                  SE {config.soundEnabled ? 'ON' : 'OFF'}
                </button>
                <span className="text-slate-500">移動時SE：なし</span>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>その他の音（リズム・反響）</span>
                <span className="font-mono text-slate-500">ドラム {Math.round(drumLevel * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={150}
                value={Math.round(drumLevel * 100)}
                onChange={(e) => handleDrumLevelChange(Number(e.target.value) / 100)}
                className="mt-2 w-full accent-amber-600"
              />
              <div className="mt-2 flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleToggleUnderground(false)}
                  className={`rounded border px-2 py-0.5 font-medium ${
                    !undergroundPreview ? 'border-amber-600 bg-amber-50 text-amber-900' : 'border-slate-300 bg-white text-slate-600'
                  }`}
                >
                  地上（明瞭）
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleUnderground(true)}
                  className={`rounded border px-2 py-0.5 font-medium ${
                    undergroundPreview ? 'border-amber-700 bg-amber-700 text-white' : 'border-slate-300 bg-white text-slate-600'
                  }`}
                >
                  地中（750Hz）
                </button>
              </div>
            </div>
          </div>

          {/* Section: BGM (50 individual tracks) */}
          {section === 'bgm' && (
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    全50曲ライブラリ（10自治区 × 各5曲・独立作曲）
                  </h3>
                  <p className="text-xs text-slate-500">
                    1〜2話（コンセプト）／3話（防衛）／4〜5話（接近・高揚）／6〜9話（強襲）／10話（ボス決戦）のすべてに専用曲を収録しています。
                  </p>
                </div>
                {playingTrackId !== null && (
                  <button
                    type="button"
                    onClick={handleStopBgm}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                  >
                    <Square className="h-3.5 w-3.5" />
                    試聴を停止
                  </button>
                )}
              </div>

              {/* District filter */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setDistrictFilter(0)}
                    className={`rounded border px-2.5 py-1 font-semibold transition-colors ${
                      districtFilter === 0
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    全自治区（50曲）
                  </button>
                  {DISTRICT_SHORT_LABELS.map((label, i) => {
                    const id = i + 1;
                    const active = districtFilter === id;
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setDistrictFilter(id)}
                        className={`rounded border px-2 py-1 font-medium transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* Role filter */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {(
                    [
                      { id: 'all', label: '全役割' },
                      { id: 'intel', label: '1〜2話：潜入' },
                      { id: 'defense', label: '3話：防衛' },
                      { id: 'approach', label: '4〜5話：接近・高揚' },
                      { id: 'assault', label: '6〜9話：強襲' },
                      { id: 'boss', label: '10話：ボス' },
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSlotFilter(r.id)}
                      className={`rounded-md border px-2.5 py-1 font-medium transition-colors ${
                        slotFilter === r.id
                          ? 'border-slate-700 bg-slate-700 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                  <span className="ml-auto font-mono text-[10px] text-slate-500">
                    表示中: {filteredTracks.length}曲
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {filteredTracks.map((track) => {
                  const isPlayingThis = playingTrackId === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`flex flex-col justify-between gap-2 rounded-md border p-3 transition-colors ${
                        isPlayingThis ? 'border-blue-500 bg-blue-50/70' : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${slotBadgeColor(track.slotKind)}`}>
                              {track.roleLabel}
                            </span>
                            <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                              {track.bpm} BPM
                            </span>
                            <span className="font-mono text-[10px] text-slate-500">{track.keyLabel}</span>
                          </div>
                          <div className="mt-1 text-sm font-bold text-slate-900">
                            {track.title}
                          </div>
                          <div className="text-[11px] font-medium text-slate-600">
                            {track.districtName}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">{track.mood}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleTrack(track.id)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                            isPlayingThis
                              ? 'bg-blue-600 text-white hover:bg-blue-700'
                              : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          {isPlayingThis ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                          {isPlayingThis ? '停止' : '試聴'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Section: SE */}
          {section === 'se' && (
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">SE（効果音）個別設定</h3>
                  <p className="text-xs text-slate-500">
                    効果音ごとにON/OFFと音量を変更・試聴できます。移動時（歩行）のSEは鳴らない設定です。
                    {lastPreviewSe && <span className="ml-2 font-medium text-blue-700">直近試聴: {lastPreviewSe}</span>}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetSe}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  初期設定に戻す
                </button>
              </div>

              <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <strong>移動・歩行時のSE：なし（無効）</strong> — 歩いて移動している間は効果音を再生しません。また、地中接近時の警報音も初期値OFFにしています。
              </div>

              {categories.map((cat) => {
                const list = SE_CATALOG.filter((s) => s.category === cat);
                return (
                  <div key={cat} className="space-y-2">
                    <div className="text-xs font-bold text-slate-700 border-b border-slate-200 pb-1">
                      {cat}（{list.length}種）
                    </div>
                    <div className="space-y-2">
                      {list.map((meta) => {
                        const item = seState.items[meta.id];
                        return (
                          <div
                            key={meta.id}
                            className={`flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2.5 ${
                              item.enabled ? 'border-slate-200 bg-slate-50/60' : 'border-slate-200 bg-slate-100/80 opacity-75'
                            }`}
                          >
                            <div className="min-w-[180px] flex-1">
                              <div className="text-xs font-semibold text-slate-900">{meta.label}</div>
                              <div className="text-[11px] text-slate-500">{meta.detail}</div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                              <div className="flex items-center gap-2">
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  value={Math.round(item.volume * 100)}
                                  onChange={(e) => handleSeItemVolume(meta.id, Number(e.target.value) / 100)}
                                  className="w-24 accent-slate-900"
                                />
                                <span className="w-9 text-right font-mono text-[11px] text-slate-600 tabular-nums">
                                  {Math.round(item.volume * 100)}%
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleSeItemToggle(meta.id, !item.enabled)}
                                className={`w-12 rounded border py-1 text-[11px] font-semibold ${
                                  item.enabled
                                    ? 'border-blue-600 bg-blue-600 text-white'
                                    : 'border-slate-300 bg-white text-slate-600'
                                }`}
                              >
                                {item.enabled ? 'ON' : 'OFF'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePreviewSe(meta.id, meta.label)}
                                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                              >
                                <Play className="h-3 w-3" />
                                試聴
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* Section: Other sounds */}
          {section === 'other' && (
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">その他の音（残響・環境フィルター・ドラム・静音仕様）</h3>
                <p className="text-xs text-slate-500">
                  曲とSE以外の音響要素をまとめて確認・調整できます。
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900">地中潜入ローパスフィルター（750Hz）</div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    地下層に入るとBGMがこもった響き（750Hzローパス）に自動切替され、ドラム音量も自動で下がります。試聴しながら聴き比べできます。
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleToggleUnderground(false)}
                      className={`rounded border px-3 py-1.5 text-xs font-semibold ${
                        !undergroundPreview ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      地上モード（明瞭）
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleUnderground(true)}
                      className={`rounded border px-3 py-1.5 text-xs font-semibold ${
                        undergroundPreview ? 'border-amber-700 bg-amber-700 text-white' : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      地下モード（750Hz）
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleTrack(playingTrackId ?? 'bgm_1_1')}
                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      {playingTrackId !== null ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                      {playingTrackId !== null ? '試聴停止' : 'BGMで聴き比べ'}
                    </button>
                  </div>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900">ドラム／打楽器レイヤー</div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    打楽器が気になる場合は、このスライダーでドラムだけ小さく（または0%で完全にオフ）にできます。
                  </p>
                  <div className="flex items-center gap-3 pt-1">
                    <input
                      type="range"
                      min={0}
                      max={150}
                      value={Math.round(drumLevel * 100)}
                      onChange={(e) => handleDrumLevelChange(Number(e.target.value) / 100)}
                      className="flex-1 accent-amber-600"
                    />
                    <span className="w-12 text-right font-mono text-xs font-semibold text-slate-800 tabular-nums">
                      {Math.round(drumLevel * 100)}%
                    </span>
                  </div>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-1.5 md:col-span-2">
                  <div className="text-xs font-bold text-slate-900">聞き心地改善・静音仕様</div>
                  <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1">
                    <li>ハードウェア音声クロックによる先読み再生（リズムのヨレ・ぶつ切りを解消）</li>
                    <li>レガート持続エンベロープ＋小節をまたぐ重ね和音＋自然な残響リバーブを内蔵</li>
                    <li>移動・歩行・ダッシュ時の足音SE：<strong>実装なし（常に無音）</strong></li>
                    <li>地中接近時の自動警告ビープ／地上・地下切替音：<strong>初期値OFF</strong>（SEタブで変更可）</li>
                  </ul>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
