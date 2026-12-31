import { useEffect, useState } from 'react';
import { Music, Play, RotateCcw, Sliders, Square, Volume2, VolumeX } from 'lucide-react';
import { SE_CATALOG, SeId, SePersistedState, soundFX } from '../game/audio';
import {
  BGM_ARRANGEMENT_LIST,
  BGM_TRACK_LIST,
  BgmArrangement,
  bgmFX,
} from '../game/bgm';
import { GameConfig } from '../game/types';

interface AudioEditorProps {
  config: GameConfig;
  onUpdateConfig: (partial: Partial<GameConfig>) => void;
}

type AudioSection = 'bgm' | 'se' | 'other';

export function AudioEditor({ config, onUpdateConfig }: AudioEditorProps) {
  const [section, setSection] = useState<AudioSection>('bgm');
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [selectedArrangement, setSelectedArrangement] = useState<BgmArrangement>('concept');
  const [undergroundPreview, setUndergroundPreview] = useState<boolean>(() => bgmFX.isUnderground());
  const [drumLevel, setDrumLevel] = useState<number>(() => bgmFX.getDrumLevel());
  const [seState, setSeState] = useState<SePersistedState>(() => soundFX.getState());
  const [lastPreviewSe, setLastPreviewSe] = useState<string>('');

  useEffect(() => {
    setSeState(soundFX.getState());
  }, []);

  const bgmVolume = config.bgmVolume ?? 0.7;
  const bgmMuted = Boolean(config.bgmMuted);

  const handleToggleTrack = (idx: number, arr: BgmArrangement = selectedArrangement) => {
    const key = `${idx}:${arr}`;
    if (playingKey === key) {
      bgmFX.stop();
      setPlayingKey(null);
      return;
    }
    setSelectedArrangement(arr);
    bgmFX.setSettings(true, bgmVolume, false);
    bgmFX.previewTrack(idx, undergroundPreview, arr);
    setPlayingKey(key);
    if (bgmMuted) {
      onUpdateConfig({ bgmMuted: false });
    }
  };

  const handleSelectArrangement = (arr: BgmArrangement) => {
    setSelectedArrangement(arr);
    if (playingKey) {
      const idx = Number(playingKey.split(':')[0]);
      if (Number.isFinite(idx)) {
        bgmFX.previewTrack(idx, undergroundPreview, arr);
        setPlayingKey(`${idx}:${arr}`);
      }
    }
  };

  const handleStopBgm = () => {
    bgmFX.stop();
    setPlayingKey(null);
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

  return (
    <div className="flex h-full w-full flex-col bg-slate-50 text-slate-900 overflow-hidden">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-white px-4 py-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-white">
            <Volume2 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">音源設定（BGM / SE / その他の音）</h2>
            <p className="text-[11px] text-slate-500">
              全10自治区のコンセプト曲×5段階アレンジ・SE・環境フィルターを分けて試聴・調整できます（移動時の足音SEなし）
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-0.5 text-xs">
          {(
            [
              { id: 'bgm', label: '曲（BGM）', icon: Music },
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

          {/* Section: BGM */}
          {section === 'bgm' && (
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    5段階フェーズ楽曲 × 10自治区モチーフ（4小節構成・不協和音なし）
                  </h3>
                  <p className="text-xs text-slate-500">
                    {BGM_ARRANGEMENT_LIST.find((a) => a.id === selectedArrangement)?.detail}
                  </p>
                </div>
                {playingKey !== null && (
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

              {/* 5-stage arrangement selector */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                {BGM_ARRANGEMENT_LIST.map((arr) => {
                  const active = selectedArrangement === arr.id;
                  return (
                    <button
                      key={arr.id}
                      type="button"
                      onClick={() => handleSelectArrangement(arr.id)}
                      className={`rounded-md border px-2.5 py-2 text-left transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono opacity-85">
                        <span>{arr.stageRange}</span>
                      </div>
                      <div className="mt-0.5 text-xs font-bold leading-snug">{arr.label}</div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {BGM_TRACK_LIST.map((track) => {
                  const isPlayingThis = playingKey?.startsWith(`${track.index}:`) ?? false;
                  return (
                    <div
                      key={track.id}
                      className={`flex flex-col justify-between gap-2.5 rounded-md border p-3 transition-colors ${
                        isPlayingThis ? 'border-blue-500 bg-blue-50/60' : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-slate-900">{track.id}</span>
                            <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                              原曲 {track.bpm} BPM
                            </span>
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                              {track.aiTitle}
                            </span>
                          </div>
                          <div className="mt-1 text-xs font-semibold text-slate-800">{track.label}</div>
                          <div className="mt-0.5 text-[11px] text-slate-600">{track.mood}</div>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                            主: {track.leadWave} / 低: {track.subWave}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleTrack(track.index, selectedArrangement)}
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
                <h3 className="text-sm font-bold text-slate-900">その他の音（環境フィルター・ドラム・静音仕様）</h3>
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
                      地上モード（18000Hz）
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
                      onClick={() =>
                        handleToggleTrack(
                          playingKey !== null ? Number(playingKey.split(':')[0]) : 0,
                          selectedArrangement
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      {playingKey !== null ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                      {playingKey !== null ? '試聴停止' : 'BGMで聴き比べ'}
                    </button>
                  </div>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900">ドラム／打楽器レイヤー（キック・スネア・ハット）</div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    ホワイトノイズのスネア・ハイハットが気になる場合は、このスライダーで打楽器だけ小さく（または0%で完全にオフ）にできます。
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
                  <div className="text-xs font-bold text-slate-900">静音化されている音（移動・環境）</div>
                  <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1">
                    <li>移動・歩行・ダッシュ時の足音SE：<strong>実装なし（常に無音）</strong></li>
                    <li>地中接近時の自動警告ビープ（880Hz矩形波）：<strong>初期値OFF</strong>（SEタブで変更可）</li>
                    <li>地上／地下切替音（Fキー）：<strong>初期値OFF</strong>（SEタブで変更可）</li>
                    <li>BGMハイハット／スネアのノイズ音量：耳当たりを柔らかくするため軽減済み</li>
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
