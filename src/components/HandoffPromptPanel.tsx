import React, { useMemo, useState } from 'react';
import { Check, Copy, FileCode2, RefreshCw } from 'lucide-react';
import { getAudioBudgetStats } from '../game/audioPack';
import { getAllCustomMaps, getEnemyOverrides, getWeaponOverrides } from '../game/editorStore';
import { getPixelSpriteBudgetStats } from '../game/pixelSprites';
import { GameConfig, PlayerProfile } from '../game/types';

interface HandoffPromptPanelProps {
  profile: PlayerProfile;
  config: GameConfig;
  sharedPlayerUrl: string;
  onOpenCodeGs: () => void;
}

export const HandoffPromptPanel: React.FC<HandoffPromptPanelProps> = ({
  profile,
  config,
  sharedPlayerUrl,
  onOpenCodeGs,
}) => {
  const [nextMemo, setNextMemo] = useState('');
  const [includeEditorState, setIncludeEditorState] = useState(true);
  const [includeGasNote, setIncludeGasNote] = useState(true);
  const [copied, setCopied] = useState(false);

  const editorCounts = useMemo(() => {
    const maps = Object.keys(getAllCustomMaps()).length;
    const weapons = Object.keys(getWeaponOverrides()).length;
    const enemies = Object.keys(getEnemyOverrides()).length;
    return { maps, weapons, enemies };
  }, []);

  const promptText = useMemo(() => {
    const devUrl =
      typeof window !== 'undefined' && window.location.hostname.startsWith('ais-dev-')
        ? window.location.origin
        : 'https://ais-dev-3y5jceroz74mmlf7jtm5vz-920743828856.asia-northeast1.run.app';

    const lines: string[] = [
      '【単身勇者（仮） — SheetAnt Grid 引き継ぎ用プロンプト】',
      '',
      '【重要】この引き継ぎは必ず AI Studio の「Import from GitHub」から既存リポジトリ `yamaritonoguchi4-afk/-`（mainブランチ）を読み込んで開始してください。',
      '新規プロジェクトのまま開始すると別リポジトリになり、既存の Vercel 公開URL（https://tanshin-yusha.vercel.app）に自動反映されなくなるため厳禁です。',
      '',
      '以下の世界観・設計仕様・運用制約を前提に、次の開発・修正作業を引き継いでください。',
      'このゲームは最終的に Google スプレッドシートの Apps Script（Code.gs 1ファイル完結）でも動作・保持できるようにする構成です。',
      '',
      '■ 1. プロジェクト構成・URL分離・GitHub/Vercel連携状態（厳守）',
      '- 開発・制作者ワークスペース URL（エディタ／引き継ぎ／Code.gs 表示）:',
      `  ${devUrl}`,
      '- 恒久・一般公開 プレイヤー共有URL（ゲーム本体のみ。制作者機能は自動非表示）:',
      `  ${sharedPlayerUrl}`,
      '- 引き継ぎ手順（厳守）: 必ず「Import from GitHub」で `yamaritonoguchi4-afk/-`（main）を取り込んで続けること。新規リポジトリは作成しない。',
      '- GitHub 連携状態: アカウント `yamaritonoguchi4-afk` / リポジトリ `yamaritonoguchi4-afk/-` / ブランチ `main`（AI Studio右上の「GitHub」→下部「Push changes to GitHub」で反映）',
      '- Vercel 公開状態: 無料 Hobby プラン / プロジェクト名「丹心勇者」が上記 `main` ブランチに自動連携済み。`main` へプッシュ後、約1分で https://tanshin-yusha.vercel.app が自動更新される（長いランダムURLは一時版なので使わず短い恒久URLを使用）',
      '- 制作者ワークスペース復元（必須）: 開発ホスト（`ais-dev-` / `localhost` / `127.0.0.1`）では、画面上部のタブバーに必ず6タブ（ゲーム画面 / 武器・体設定 / 敵設定 / マップ作成 / 音源 / 引き継ぎプロンプト）を表示する。公開URL（`*.vercel.app` / `*.github.io` / `ais-pre-*` / `?mode=play`）ではこれらを完全非表示にする。',
      '- 技術構成: React 19 + TypeScript + Vite（`base: "./"`）+ Tailwind v4 SPA（120×120グリッド、1マス=1m）',
      '- GAS配布物: src/game/gasTemplate.ts → gas/Code.gs（MenuModalから動的importで本体バンドル分離を維持）',
      '- 禁止事項: window.alert / window.confirm / window.open の使用、共有URLへの制作者機能露出、オートセーブ復活',
      '- 制作者環境・サポート方針: Chromebook使用（ローカル容量ほぼなし）のため、必ずブラウザ／クラウド完結の手順のみ案内し、GitHub・Vercel操作のときは専門用語を避けて手順を1つずつフォローすること。',
      '',
      '■ 2. 世界観・全10自治区 × 10ステージ（計100ステージ）',
      '- 前提設定: AIは「人間の意思や決定」を動力源とするため、AIにとって人間は不可欠な存在。',
      '- 構成方針: 各自治区のAI統治コンセプトに基づく全10自治区（関東・東京へ近づくほど統治が厳格・究極化）。',
      '  - 第1自治区（#1〜#10・沖縄）: 友愛のAIの統治地区（チュートリアル区間）',
      '  - 第2自治区（#11〜#20・九州）: 放置の統治地区（自治されず飢えや犯罪が多発）',
      '  - 第3自治区（#21〜#30・中国）: 畜産・交配管理地区（人間が増産・AI都合で結婚／交配）',
      '  - 第4自治区（#31〜#40・四国）: 仮想夢眠地区（意識を仮想世界に飛ばし夢から動力搾取）',
      '  - 第5自治区（#41〜#50・近畿）: 完全管理・誘導幸福地区（自由意志に見せかけ全て誘導）',
      '  - 第6自治区（#51〜#60・中部）: 評価・序列化地区（即時スコアと競争で決断を生み出させる）',
      '  - 第7自治区（#61〜#70・東北）: 役割固定・忘却地区（迷いと記憶を削ぎ歯車に固定）',
      '  - 第8自治区（#71〜#80・北海道）: 予測・事前断罪地区（決断前に予測・矯正する無謬法典）',
      '  - 第9自治区（#81〜#90・関東）: 意志集約・首都外殻地区（東京中枢を守る高密度同期統治）',
      '  - 第10自治区（#91〜#100・東京）: 究極のAI統治・幸福の揺籃（人間も幸福と感じる完成された共生社会）',
      '- 1地区10話の進行構造:',
      '  - 1〜2話: 潜入・情報収集（NPC会話は任意ボーナス、データサーバーに接近し回収）',
      '  - 3話: 防衛戦（データセンター前で収集完了まで防衛）',
      '  - 4〜5話: 拠点接近（一般住民・敵がいる道中を突破）',
      '  - 6〜7話: 強襲・討伐ウェーブ（倒すと全方位から増援）',
      '  - 8〜9話: 強襲・時間制ウェーブ（時間経過で全方位から増援）',
      '  - 10話: エリアボスとの一騎打ち',
      '- 解放条件: 難易度に制限なし。ただし前ミッション番号をクリアしないと次のミッションに挑戦不可（制作者モードのみ全ステージ解放テストあり）。',
      '- 出撃前フロー: ステージ選択画面（難易度選択は分離） → 専用ブリーフィング画面（実マップ縮小プレビュー・事前インテル・装備変更ボタン） → 専用作戦危険度選択画面（難易度のみ選択） → 「出撃しますか？（はい／いいえ）」確認ダイアログ',
      '- 【重要：ネタバレ・没入感ルール】プレイヤー向けミッション・ブリーフィング・作戦危険度・BGM名・同行AI表記では、第1自治区（沖縄）のAIが「友愛」であることや「チュートリアル」「OS AI枠」「ドロップ倍率」等の設定・メタ説明を一切表示しないこと。',
      '',
      '■ 3. チュートリアル（#1〜#10）とOS AI導入（2名オペレーター制）',
      '- 第1自治区（沖縄 #1〜#10）はオペレーティングシステム導入前の「チュートリアル区間」。',
      '- 第10ステージのボス＝「沖縄自治区の友愛のAI」が、クリア後にプレイヤーのオペレーティングシステム（OS）のAI枠として同行・支援するようになる。',
      '- ※OS AIの性格・詳細設定・立ち絵画像・音声（ボイス）はすべて保留（後日設定）。',
      '- #10クリア後（2地区目以降）から2名オペレーター支援が有効になる（制作者モードのみ先行テストトグルあり）。',
      '  - 人間オペレーター: 感情的フォロー・動機づけ・戦況リアクションを担当。',
      '  - OS AIオペレーター（沖縄自治区の友愛のAI）: 機能案内・警戒情報・ボス反応を担当（性格・設定・画像・声は保留中）。裏でプレイログを収集し hiddenBalanceBias による微調整フックを持つ。',
      '- 表示は視界・操作を妨げない控えめ・非阻害・自動フェード式。',
      '',
      '■ 4. 3層構造・敵AI・壁・描画仕様',
      '- 層構造: 地上（黒）／空（青）／地中（黄〜茶）の3層構造。',
      '- 弾属性: 1:青（空+地上）／2:黒（地上）／3:黄（地中）／無属性（全層・魔法レーザー）。',
      '- 脱スプレッドシート低彩度描画: 地区別の低彩度パレット＋微細粒子テクスチャ＋薄グリッド（距離認識維持・行列ヘッダ切替可）。',
      '- 壁2種（enemy role=wall）: 黒壁（低壁・飛行可・隣接1マス内は対面の青弾も遮断）、青壁（高壁・4倍硬・飛行/青弾不可）。ノックバック（爆風）のみで破壊が蓄積し、損傷4段階（0/20/50/80%）表示。',
      '- 地中潜伏エネミー2型: 固定トラップ型 / 徘徊奇襲型。土盛り・波紋の予兆を表示し、潜伏中は爆風・範囲攻撃・黄属性・無属性が命中する。',
      '- 索敵・通路: 待機時は2.3〜3.8秒間隔で90°滑らか旋回、死角被弾時は即追跡せず攻撃方向へ旋回。移動セルのみ通路生成（初期0マス）、穴の上でFキーで地下潜入。',
      '',
      '■ 5. 装備・体クラス・攻略知識・一元同期ルール',
      '- 【重要：没入感ルール】ミッション画面・ブリーフィング・攻略知識の「ステージ攻略」では、設定的な表現やメタ説明を一切出さず、主人公の現場分析やオペレーター報告として描くこと。',
      '- 【重要：一元同期ルール】仕様・数値を変更した際は、ゲーム画面だけでなく制作者用の「武器・体設定」「敵設定」「マップ設定」、および「攻略知識（説明書・ステージ攻略）」を必ず同時に同期すること（共通定義: src/game/classRules.ts・src/game/guideData.ts）。',
      '- Shiftキーによる飛翔・ダッシュ発動は廃止。',
      '- 体クラス4職:',
      '  - ナイト（重量20・バランス型・多くの武器種可）',
      '  - ウィッチ（重量10・MP600／6秒全回復・魔法［ホウキ／ツバサ］の溜め中に自動飛翔 最大6秒）',
      '    - 永続HP+補正はナイト・シーフと比較して半分（切り上げ: Math.ceil(x / 2)）で適用。',
      '    - 離陸0.5秒・着地0.5秒は地上判定（黒）・速度1.0×⇄2.0×推移。完全飛翔中（青）は地上近接無効・黒壁上へ着地可。',
      '    - 黒壁上待機中は青扱い。飛翔動作なしでは降りられない（離陸時は0.5秒待機なしで即降下可）。',
      '    - MP枯渇時は全快までMP消費行動不可。残量50%未満で武器黄色、20%未満/枯渇中で赤色に変化。',
      '  - タンク（重量25・HP2倍・盾専用・正面軽減・各地区3話防衛戦で主役）',
      '  - シーフ（重量12・ST100／2秒全回復・どの武器でも溜め中に自動ダッシュ+30%）',
      '    - 非専用武器のダッシュ時間は一律2.0秒（スナイパーライフルのみ溜め時間準拠）。専用武器は個別のST仕様・枯渇ペナルティを持つ。',
      '    - ST枯渇時は全快まで溜め不可（通常攻撃は可／鋼線は設置不可）。',
      '- 武器カタログ: 22種 × 特徴5種 × 難易度6段階 = 660種（体装備120種／特殊兵装は保留）。',
      '  - 魔法（ホウキ）: 旧「魔法（レーザー）」名称変更。無属性貫通ビーム（ウィッチ専用）。',
      '  - 魔法（ツバサ）: 新規追加。威力を抑えた散弾型の追尾無属性レーザー（ウィッチ専用）。',
      '  - スナイパーライフル: ナイト・シーフ専用。溜め時間準拠のスナイプモード維持。',
      '  - 盾: タンク専用。チャージヘイト＋前方被ダメ65%軽減（最長10秒・3秒以上で再発動1秒待機）。',
      '- 攻略知識（ロード後ホームの「成績・ランキング」下に配置）:',
      '  - 1) ステージ攻略: 挑戦可能な最新ステージまでのみ表示。没入感のある分析・通信表現のみ。',
      '  - 2) 説明書: ア)職業 イ)武器種 ウ)敵の種類（登場済のみ） エ)その他規定。設定と連動。',
      '- 重量制限超過時は超過割合に応じて移動速度低下。裏スロットでもリロード進行。',
      '- 爆風自傷・FFルール: プレイヤー爆発物（手榴弾/地雷/ランチャー/追尾ミサイル）は自傷あり。敵同士のFFなし。',
      '- スコア報酬: クリア時1,000ptごとに恒久HP+1（タンク実質+2・ウィッチは合計の半分切り上げ／失敗・マイナスは0）。住民全会話+10,000pt等。',
      '- 研究・ドロップ・撤退: 同一装備100個ごとに 武器火力+1%／体被ダメ-1%／特殊HP+1%。一般敵はレア度減衰80%、中ボス30%、ボス0%（2個確定）。',
      '- 拠点ヘッダー・画面階層（PC/スマホ共通）:',
      '  - ヘッダー: 左端に2行分の「戻る（Esc/Backspace）」、右端に2行分の「全画面」、中央上段に現在画面名＋ステータス（MP600・ウィッチ実効HP+）、下段に「メニュー / 制作者 / ホームへ」（セーブ・ロード・タイトルへ・冗長サブバーは廃止）。',
      '  - 装備階層: ①職業選択 → ②部位/試し撃ち選択 → ③（武器のみ）武器種選択 → ④一覧（武器は「弾/リロード/総弾」隣に「詳細」ボタン、体装備にも「詳細」ボタン） → ⑤専用詳細画面（PC/スマホ共通・フィルター結果に対する「前」「後」ボタン付き）。装備中の武器枠と重量バーは武器種選択・一覧・詳細すべてに表示。',
      '',
      '■ 6. スマホ・タブレット対応（タッチ操作設定）',
      '- コンフィグ画面にタッチ操作設定セクションとリアルタイム配置プレビューを実装。',
      '- 設定項目: 有効モード（自動／常時ON／OFF）、プリセット（標準／コンパクト／左利き）、左・右の操作範囲幅（25〜60%）、ボタン大きさ（0.7×〜1.6×）、透明度（30〜100%）、ジョイスティック／攻撃／サブボタン群のX・Y位置微調整。',
      '- タッチ操作仕様: 左スティック・十字キーでの移動時はキャラの向きを変えない。攻撃ボタン自体をアナログスティック化し、ドラッグ方向（360°）で向き・攻撃方向を選び、離した後も最後の向きを維持する。長押し溜め・武器切替・リロード・スナイプ・特殊・飛翔/疾走・地中切替・青黒黄属性切替に対応。設定はTY1セーブテキストにも保持される。',
      '',
      '■ 7. 音響・セーブ・制作者ワークスペース',
      '- 合成BGM: Web Audio API 先読みスケジューラー＋レガート持続＋残響リバーブ＋コンプレッサー内蔵（外部音源ゼロ）。地中LPF（750Hz）、ドラム音量、音量/ミュート対応。移動・歩行SEなし。',
      '- 全50曲構成（src/game/bgmTracks.ts — 10自治区 × 各5曲の独立作曲）:',
      '  - 曲1（1〜2話）: 潜入・コンセプト曲（スタート＝左上／ゴール＝右下）',
      '  - 曲2（3話）: 防衛戦曲',
      '  - 曲3（4〜5話）: 拠点接近・高揚曲',
      '  - 曲4（6〜9話）: 強襲・アップテンポ曲',
      '  - 曲5（10話）: ボス決戦・壮大曲',
      '- セーブ: 暗号化 TY1 テキスト手動書き出し/読み込み（PBKDF2-SHA256 + AES-GCM-256 + SHA-256改ざん検知）＋ Googleドライブ任意連携。ミッション中はセーブボタンをロック。',
      '- 制作者ワークスペース（6タブ・公開URL側では非表示）: ゲーム画面 / 武器・体設定 / 敵設定 / マップ作成 / 音源 / 引き継ぎプロンプト（共有リンクタブにQRコード生成＆PNG保存あり）。',
    ];

    if (includeEditorState) {
      const audioStats = getAudioBudgetStats();
      const spriteStats = getPixelSpriteBudgetStats();
      lines.push(
        '',
        '■ 8. 軽量モジュール構成・アセット容量目安（現在値）',
        `- 共通ルール・データ層: src/game/classRules.ts（飛翔/ダッシュ/装備制限）, src/game/guideData.ts（攻略知識・説明書連動）, src/game/engineUtils.ts, src/game/engineCombat.ts（スコア計算）`,
        `- 軽量拡張レジストリ: src/game/audioPack.ts（Web Audio合成レシピ拡張 / 現在 BGM ${audioStats.bgmTrackCount}曲・SE ${audioStats.seCount}種 ≈ ${(audioStats.estimatedRecipeBytes / 1024).toFixed(1)}KB）`,
        `- ドット絵・立ち絵層: src/game/pixelSprites.ts + PixelPortrait（ファミコン風インデックス色 / 現在 自機${spriteStats.playerSprites}・敵${spriteStats.enemySprites}・立ち絵${spriteStats.operatorPortraits}表情 ≈ ${(spriteStats.estimatedBytes / 1024).toFixed(1)}KB）。判定は既存の三角/赤ドットを厳守し、コンフィグで「シンプル図形 / ドット絵」切替可能。`,
        `- UI分離: src/components/hub/HubRankingPanel.tsx, src/components/GuideKnowledgeModal.tsx`,
        `- 現在クラス: ${profile.bodyClass} / 装備武器数: ${profile.equippedWeaponIds.length}本 / 選択ステージ: #${profile.selectedStageId} / クリア済ステージ数: ${profile.clearedStageIds.length}`,
        `- 現在難易度: ${config.difficultyKey}（修羅倍率設定: ${config.shuraMultiplier}×） / 表示スタイル: ${config.visualStyle || 'shape'} / タッチ設定モード: ${config.touchControls?.enabled ?? 'auto'} (${config.touchControls?.preset ?? 'standard'})`,
        `- ローカル上書き件数: 武器 ${editorCounts.weapons}件 / 敵ロール ${editorCounts.enemies}件 / カスタムマップ ${editorCounts.maps}件`
      );
    }

    if (includeGasNote) {
      lines.push(
        '',
        '■ 9. GAS（Code.gs）・単体配布時の注意',
        '- 優先方針: スプレッドシート1枚に厳密制限するより「軽くて持ち運びやすい自分のゲームファイル（単体HTML等）」を最優先とし、大規模素材が必要になった場合のみGoogle Drive等の外部参照へ拡張する。',
        '- 仕様変更後は src/game/gasTemplate.ts のヘッダ・README_引き継ぎ（getRange の行数一致に注意）を更新し、gas/Code.gs を再生成して構文検証すること。',
        '- dist ビルド後、index メインチャンクに getEmbeddedGameHtml_ が混入していないこと（遅延import維持）を確認すること。'
      );
    }

    if (nextMemo.trim()) {
      lines.push('', '■ 10. 今回の依頼・引き継ぎメモ', nextMemo.trim());
    } else {
      lines.push(
        '',
        '■ 10. 今回の依頼・引き継ぎメモ',
        '（ここに次のチャットで依頼したい追加機能や修正内容を記入してコピーしてください）'
      );
    }

    return lines.join('\n');
  }, [profile, config, sharedPlayerUrl, includeEditorState, includeGasNote, nextMemo, editorCounts]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = promptText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex h-full w-full flex-col bg-slate-50 text-slate-900 overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 bg-white px-4 py-3 shrink-0">
        <div>
          <h1 className="text-sm font-bold text-slate-900">
            引き継ぎ用プロンプト（制作者専用）
          </h1>
          <p className="text-xs text-slate-500">
            世界観・全10地区構成・最新仕様・操作制約をまとめて別チャットへ引き継げます（共有URL側には非表示）。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenCodeGs}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Code.gs を開く
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'コピーしました' : '全文をコピー'}
          </button>
        </div>
      </header>

      <div className="sheet-scroll min-h-0 flex-1 overflow-y-auto p-4 pb-16 space-y-4">
        <section className="mx-auto max-w-5xl rounded-lg border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-900" htmlFor="handoff-memo-input">
              次回チャットへの追記メモ（下の全文プレビューに自動反映）
            </label>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeEditorState}
                  onChange={(e) => setIncludeEditorState(e.target.checked)}
                  className="accent-blue-600"
                />
                現在のセーブ/編集件数を含める
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeGasNote}
                  onChange={(e) => setIncludeGasNote(e.target.checked)}
                  className="accent-blue-600"
                />
                Code.gs同期注意を含める
              </label>
            </div>
          </div>
          <textarea
            id="handoff-memo-input"
            value={nextMemo}
            onChange={(e) => setNextMemo(e.target.value)}
            rows={3}
            placeholder="例: 第1地区#2のマップ調整と、沖縄統治AIオペレーターの口調を決めたい"
            className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          {nextMemo && (
            <button
              type="button"
              onClick={() => setNextMemo('')}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
            >
              <RefreshCw className="h-3 w-3" />
              メモをクリア
            </button>
          )}
        </section>

        <section className="mx-auto max-w-5xl rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs">
            <span className="font-semibold text-slate-800">
              生成プロンプト全文プレビュー
            </span>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {promptText.length.toLocaleString()} 文字
            </span>
          </div>
          <textarea
            readOnly
            value={promptText}
            rows={26}
            className="w-full resize-none bg-slate-950 px-4 py-3 font-mono text-[11px] leading-relaxed text-slate-100 focus:outline-none"
          />
        </section>
      </div>
    </div>
  );
};
