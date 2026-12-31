import { STANDALONE_GAME_HTML } from './gasStandaloneHtml';

const SAFE_HTML_LITERAL = JSON.stringify(STANDALONE_GAME_HTML).replace(
  /<\/script>/gi,
  '<\\/script>'
);

export const GAS_CODE_TEMPLATE = `/**
 * ============================================================================
 * 単身勇者（仮） — SheetAnt Grid オールインワン Google Apps Script (Code.gs)
 * ============================================================================
 *
 * 【新品スプレッドシートでの使い方（これ1ファイルで完結）】
 *   1. 新品のGoogleスプレッドシートを作成して開く
 *   2. 上部メニュー「拡張機能」→「Apps Script」を開く
 *   3. 既存の Code.gs の中身をすべて消して、このコード全文を貼り付けて保存 (Ctrl+S / Cmd+S)
 *   4. 上部ツールバーの実行関数ドロップダウンで「setupGameHub」を選んで「実行」
 *      （初回のみGoogleの承認画面が出るので許可）
 *   5. スプレッドシートに戻ると上部に「単身勇者（仮）」メニューが追加され、
 *      「ゲームを開く」からそのままプレイ・検証・セーブができます。
 *
 * 【さらに全画面で遊びたい場合（任意）】
 *   Apps Script右上の「デプロイ」→「新しいデプロイ」→ 種類「ウェブアプリ」で公開すると
 *   発行されたURLから同じゲーム本体を全画面で起動できます（doGet対応）。
 *
 * 【この1ファイルに含まれるもの】
 *   - 120×120『軍隊アリの巣』型 2Dドット絵トップダウン検証ゲーム本体 (HTML/Canvas/JS内蔵)
 *   - タイトル（NEW GAME / LOAD GAME）、ミッション中のセーブ不可ロック
 *   - 空間ハッシュ & 画面外カリング (敵1,280体以上)
 *   - 地上(黒)・空(青)・地中(黄/茶) 3レイヤー統合描画 / 扇形索敵 / 90°旋回 / 死角被弾旋回
 *   - 地中ステルス / 2.2秒「!」不意打ち警告 / 通路生成(初期0マス) / Fキー地下潜入
 *   - 速度1/3規定値・ハンドガン初期装備(射程3m)・難易度倍率 (VeryEasy=1x 〜 Lunatic=32x / 修羅>=32x)
 *   - Web Crypto API (PBKDF2-SHA256 + AES-GCM-256 + SHA-256改ざん検知) 手動TY1セーブテキスト
 *   - 8シート自動構築 (README_引き継ぎ / Config_難易度 / マスタ各種 / セーブ / ログ / Map120x120)
 *
 * 【Web版テスト環境で先行実装済みの最新システム（本シートのREADMEにも同期記載）】
 *   - 拠点ハブ3択トップ: 「ミッション」「装備」「コンフィグ」の3ボタン画面→詳細（戻るボタン / Esc / Backspace）
 *   - 装備UX: 選択クラスの武器種のみアイコン表示 / 左端に装備ボタン・右端にフレーバーテキスト / 重複＆上限なし装備（重量制限まで可）
 *   - 体装備4職＋重量超過ペナルティ: ナイト(20)/ウィッチ(10・MP500/15s・飛翔5s)/タンク(25・HP×2)/シーフ(10・ST100/5s・ダッシュ+30%)
 *   - 未来型AIドロップ装備カタログ: 武器630種 (21種×特徴5種×難易度6段階・威力のみ倍率差) / マガジン・リロード分離(AR:20発/15s等) / 通常弾数9000・超威力10/3/1発
 *   - ドロップ難易度100段階 (Lv.1〜Lv.100) / 体装備120種 / 特殊兵装は保留
 *   - 壁2種＆爆風破壊: 黒壁(低・飛行可・隣接1マス内は対面の青弾も遮断) / 青壁(高・4倍硬・飛行/青弾不可) / ノックバック値でのみ破壊蓄積＆4段階見た目(0/20/50/80%)
 *   - 向き操作: マウス方向追従、マウス未操作時は十字キーで向き変更可
 *   - 武器ごとの「溜め」機構 ＆ 無属性魔法レーザー（全層ダメージ判定） ＆ 右手ミニアイコン表示（21種）
 *   - 制作者専用5画面切替ワークスペース: ゲーム画面 / 武器・体設定 / 敵設定 / マップ作成 / 引き継ぎプロンプト（共有URL側には非表示）
 *   - 装備UI改善: 装備中の武器チップ「× 外す」＆一覧「-外す」対応、別クラスの武器・体装備・特殊兵装を完全非表示
 *   - スナイパーライフル「スナイプモード」: Vキー/中クリック/タッチ切替、ズーム0.68×＆6.2m先読み、射程+45%・威力+35%・最大3体貫通・移動40%・レーザー/ビネット
 *   - スマホ・タブレット用タッチ操作設定: 自動/ON/OFF、標準/コンパクト/左利き、左右操作範囲幅・ボタン大きさ・透明度・配置XY微調整＋リアルタイムプレビュー
 *   - 武器研究: 同一装備100個ごとに 武器火力+1% / 体被ダメ-1% / 特殊HP+1%（武器切替中もリロード進行）
 *   - 敵階層・部位破壊: 一般(減衰80%) / 中ボス(30%・弱点/破壊可能部位) / ボス(0%・装備2個確定)
 *   - 弾ドロップ(武器使用回数のみ全回復: 対象0=放置 / 1=自動 / 2+=選択画面) / 撤退(ドロップ個別20%回収)
 *   - 全10地区×10ステージ(100構成): 潜入(1-4)/防衛(5-8)/全方位決戦(9)/ボス一騎打ち(10)＋事前インテル＋出撃確認(はい/いいえ)
 *   - 2名オペレーター制(第1地区#10クリア後解禁): 人間(感情支援)＋沖縄統治AI(機能案内・TBD/裏ログ収集&微調整)＋非阻害トースト
 *   - 爆風自傷・FFルール: プレイヤー爆発物(手榴弾/地雷/ランチャー/追尾ミサイル)は自傷あり、敵の同士討ちなし
 *   - 脱スプレッドシート低彩度タイル描画: 地区別パレット＋微細粒子＋薄グリッド(距離認識維持・ヘッダ切替可)
 *   - 地中潜伏エネミー2型: 固定トラップ型 / 徘徊奇襲型（土盛り・波紋予兆、潜伏中は爆風/範囲/黄/無属性が命中）
 *   - 超軽量Web Audio API合成BGM: 外部音源ゼロ・Core A〜L(12曲)・段階アレンジ・地下LPF(750Hz)・音量/ミュート
 *
 * 【プレイヤー共有用テスト環境URL（ゲーム専用・検証/エディタ/Code.gs非表示）】
 *   https://ais-pre-3y5jceroz74mmlf7jtm5vz-920743828856.asia-northeast1.run.app
 */

const SHEETS = {
  README: 'README_引き継ぎ',
  CONFIG: 'Config_難易度',
  ENEMIES: 'EnemyMaster',
  WEAPONS: 'WeaponMaster',
  DROPS: 'DropMaster',
  SAVES: 'EncryptedSaves',
  LOGS: 'AuditLogs',
  MAP: 'Map120x120',
};

/**
 * スプレッドシート起動時に専用メニューを自動追加
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('単身勇者（仮）')
    .addItem('ゲームを開く（モーダル画面）', 'openGameModal')
    .addItem('全画面（ウェブアプリ）の開き方', 'showWebAppGuide')
    .addSeparator()
    .addItem('ハブシートを初期構築 / 更新 (setupGameHub)', 'setupGameHub')
    .addItem('引き継ぎ概要を表示', 'showHandoffInfo')
    .addToUi();
}

/**
 * 【最初に1回だけ実行する関数】
 * 新品のスプレッドシートを「単身勇者（仮）」のゲームハブとして構築します。
 */
function setupGameHub() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. README_引き継ぎ
  const readme = ensureSheet_(ss, SHEETS.README, ['項目', '内容']);
  if (readme.getLastRow() === 1) {
    readme.getRange(2, 1, 31, 2).setValues([
      ['プロジェクト名', '単身勇者（仮） — SheetAnt Grid'],
      ['構成', 'Code.gs 1ファイル完結（ゲーム本体内蔵＋シート連携ハブ・制作者専用）'],
      ['初回セットアップ', 'Apps Scriptで setupGameHub を実行 → メニュー「単身勇者（仮）→ ゲームを開く」'],
      ['全画面起動（任意）', 'Apps Script「デプロイ → 新しいデプロイ → ウェブアプリ」でURL発行'],
      ['共有URL（プレイヤー用）', 'https://ais-pre-3y5jceroz74mmlf7jtm5vz-920743828856.asia-northeast1.run.app （検証・エディタ・Code.gs非表示）'],
      ['タイトル・拠点ハブ', 'タイトル: NEW GAME / LOAD GAME。拠点は「ミッション」「装備」「コンフィグ」3択画面→詳細（戻る/Esc/Backspace）'],
      ['全10地区・100ステージ', '10地区×10話個別マップ（建築スタイル10種×潜入/防衛/決戦/ボス決闘）。前ミッションクリアで順次解放（難易度制限なし）。選択→マップ説明/プレビュー/装備変更の次画面→出撃確認'],
      ['2名オペレーター制', '第1地区#10クリア後解禁（制作者は先行テスト可）。人間(感情フォロー)＋沖縄統治AI(機能案内・TBD/裏ログ&バランス微調整)'],
      ['爆風自傷・FFルール', '手榴弾/地雷/ランチャー/追尾ミサイルは爆風内で自傷あり（近接衝撃波は安全）。敵攻撃の同士討ちなし'],
      ['低彩度タイル描画', '脱スプレッドシート：地区別低彩度タイル＋粒子＋薄グリッド（距離感維持・A/B/Cヘッダ切替可）'],
      ['地中潜伏エネミー', '固定トラップ型(1.4-2m感知)と徘徊奇襲型(3.1-3.8m)。潜伏中は土盛り/波紋予兆・爆風/範囲/黄/無属性が命中'],
      ['合成BGM(Web Audio)', '外部音源ゼロ・12曲(Core A〜L)・段階アレンジ(BPM/転調/対旋律)・地下LPF(750Hz)・音量/ミュート・タブ非表示時一時停止'],
      ['体装備4職・重量制限', 'ナイト(重量20)/ウィッチ(10・MP500/15s・飛翔約5s)/タンク(25・HP×2・正面軽減)/シーフ(10・ST100/5s・ダッシュ+30%)。超過比率で速度低下'],
      ['装備カタログ・UI改善', '未来型AIドロップ武器630種(21×5×6・威力のみ倍率差)/体装備120種。装備中チップ「× 外す」＆一覧「-外す」、別クラスの武器/体/特殊は完全非表示'],
      ['スナイプモード', 'スナイパーライフル専用。Vキー/中クリック/タッチで切替。ズーム0.68×・先読み6.2m・射程+45%・威力+35%・最大3体貫通・移動速度40%'],
      ['スマホ・タッチ操作設定', '自動/常時ON/OFF、標準/コンパクト/左利き、操作範囲/大きさ/透明度/XY微調整＋プレビュー。移動/十字キーでは向きを変えず、攻撃ボタンのアナログドラッグで360°狙う'],
      ['壁2種・破壊ルール', 'ノックバック(爆風)でのみ破壊蓄積。黒壁(低・飛行可・隣接1マス内は対面の青弾遮断)/青壁(高・4倍硬・飛行と青弾不可)・見た目4段階(0/20/50/80%)'],
      ['ノックバック・溜め・操作', '爆風×敵の重さ / 武器別「溜め」 / 無属性魔法レーザー(全層判定) / 右手アイコン / マウス未操作時は十字キーで向き変更'],
      ['制作者5画面切替', 'ゲーム画面 / 武器・体設定 / 敵設定 / マップ作成 / 引き継ぎプロンプト（共有リンク側には完全非表示）'],
      ['装備・研究システム', '武器は重複＆上限なしで重量制限まで装備可（裏でもリロード進行）。同一装備100個ごとに 武器火力+1% / 体被ダメ-1% / 特殊HP+1%'],
      ['敵階層・弱点/部位破壊', '一般(レア度減衰80%)/中ボス(30%・破壊可能部位+弱点)/ボス(0%・部位+弱点・装備2個確定ドロップ)'],
      ['ドロップ・弾・撤退', 'HP回復/最大HP+1/装備/弾（使用回数制限のある武器のみ全回復: 対象0=放置/1=自動/2+=選択）。撤退は各ドロップ20%抽選回収'],
      ['マップ仕様', '120×120（1マス=1m）、軍隊アリの巣型、左上スタート、中ボス(54,48)、右下ボス、壁は敵ユニット(wall)'],
      ['敵数・軽量化', '1,280体以上（wall+mobile+mid_boss+boss）、空間ハッシュ & 画面外カリング対応'],
      ['自機・速度1/3規定', '黒三角＋中央赤ドット＋右手武器アイコン / 自機3.83, 敵1.6, HG弾12.67, 敵弾4.5, ボス弾3.5 マス/秒'],
      ['属性ルール', '1:青(空+地上), 2:黒(地上), 3:黄(地中), 無属性(全層・魔法レーザー)'],
      ['敵AI・扇形索敵', '常時扇形表示・待機時2.3〜3.8秒間隔90°滑らか旋回・死角被弾時は即追跡せず攻撃方向へ旋回'],
      ['地中ステルス・通路', '未観測時は土盛り予兆のみ・初回不意打ち警告・移動セルのみ通路(初期0)・出現中=黄/潜伏帰還=茶'],
      ['地下潜入ルール', '穴の上でFキー。自機は通路のみ移動可。黒敵は地下追跡可、青空敵は地下進入不可'],
      ['難易度倍率', 'VeryEasy(1x初期) / Easy(2x) / Normal(4x) / Hard(8x) / VeryHard(16x) / Lunatic(32x) / 修羅(>=32x任意)'],
      ['暗号化セーブ', 'オートセーブ廃止。ミッション中はセーブ不可(灰色)。非戦闘時にTY1.セーブテキスト書き出し/読込（PBKDF2+AES-GCM-256+SHA-256）'],
    ]);
    readme.setColumnWidth(1, 180);
    readme.setColumnWidth(2, 720);
  }

  // 2. Config_難易度（起動時にゲームが参照）
  const cfg = ensureSheet_(ss, SHEETS.CONFIG, ['設定キー', '値', '説明']);
  if (cfg.getLastRow() === 1) {
    cfg.getRange(2, 1, 2, 3).setValues([
      ['difficultyKey', 'VeryEasy', 'VeryEasy / Easy / Normal / Hard / VeryHard / Lunatic / Shura'],
      ['shuraMultiplier', 64, 'Shura（修羅モード）選択時の倍率（32以上の整数）'],
    ]);
    cfg.setColumnWidth(1, 160);
    cfg.setColumnWidth(2, 140);
    cfg.setColumnWidth(3, 420);
  }

  // 3. EnemyMaster（重さ=ノックバック耐性を含む）
  const enemySheet = ensureSheet_(ss, SHEETS.ENEMIES, [
    'Role', 'Layer', 'Color', 'BaseHP', 'BaseDMG', 'Speed_CellsPerSec', 'ConeRange', 'Weight',
  ]);
  if (enemySheet.getLastRow() === 1) {
    enemySheet.getRange(2, 1, 7, 8).setValues([
      ['wall', 'ground', 'black', 60, 0, 0.0, 0.0, 9999],
      ['normal', 'ground/underground', 'black/yellow-brown', 50, 8, 1.6, 5.5, 1.0],
      ['gun', 'ground/air/underground', 'black/blue/yellow-brown', 45, 10, 1.15, 7.2, 0.85],
      ['sword', 'ground', 'black', 65, 14, 1.85, 5.2, 1.2],
      ['shield', 'ground', 'black', 110, 10, 1.09, 5.0, 2.8],
      ['mid_boss', 'ground', 'black', 420, 14, 1.32, 8.5, 6.5],
      ['boss', 'ground', 'black', 900, 18, 1.25, 10.5, 14.0],
    ]);
  }

  // 4. WeaponMaster（5カテゴリ＋職業制限/使用回数/MP/重量拡張）
  const weaponSheet = ensureSheet_(ss, SHEETS.WEAPONS, [
    'ID', 'Name', 'Category', 'DefaultElement', 'Damage', 'Range_m', 'BulletSpeed',
  ]);
  if (weaponSheet.getLastRow() === 1) {
    weaponSheet.getRange(2, 1, 5, 7).setValues([
      ['handgun', 'ハンドガン', 'ranged', 'blue', 25, 3.0, 12.667],
      ['ground_carbine', '地上カービン', 'ground', 'black', 34, 4.5, 12.667],
      ['drill_lance', '地中ドリル砲', 'underground', 'yellow', 38, 3.8, 11.4],
      ['sky_burst', '対空バースト', 'air', 'blue', 20, 4.8, 13.3],
      ['tactical_blade', '近接ブレード', 'melee', 'black', 55, 1.9, 0],
    ]);
  }

  // 5. DropMaster
  const dropSheet = ensureSheet_(ss, SHEETS.DROPS, ['ItemType', 'Value', 'Note']);
  if (dropSheet.getLastRow() === 1) {
    dropSheet.getRange(2, 1, 6, 3).setValues([
      ['max_hp', 1, '最大HP永続+1'],
      ['heal', 2, 'HP割合回復 2%'],
      ['heal', 5, 'HP割合回復 5%'],
      ['heal', 10, 'HP割合回復 10%'],
      ['equipment', 1, '装備ドロップ（一般減衰80%/中ボス30%/ボス0%×2個確定）'],
      ['ammo', 1, '弾（使用回数制限のある武器のみ全回復。対象0=放置/1=自動/2+=選択）'],
    ]);
  }

  // 6. EncryptedSaves
  ensureSheet_(ss, SHEETS.SAVES, [
    'SavedAt', 'Algo', 'HashAlgo', 'IV_Base64', 'Ciphertext_Base64',
    'Plain_SHA256', 'Cipher_SHA256', 'VerifyStatus',
  ]);

  // 7. AuditLogs
  ensureSheet_(ss, SHEETS.LOGS, [
    'Timestamp', 'Action', 'Message', 'ComputedHash', 'ExpectedHash',
  ]);

  // 8. Map120x120
  const mapSheet = ensureSheet_(ss, SHEETS.MAP, []);
  if (mapSheet.getMaxColumns() < 120) {
    mapSheet.insertColumnsAfter(mapSheet.getMaxColumns(), 120 - mapSheet.getMaxColumns());
  }
  if (mapSheet.getMaxRows() < 120) {
    mapSheet.insertRowsAfter(mapSheet.getMaxRows(), 120 - mapSheet.getMaxRows());
  }
  mapSheet.setColumnWidths(1, 120, 22);
  mapSheet.setRowHeights(1, 120, 22);
  mapSheet.getRange('G7').setValue('START').setBackground('#dbeafe');
  mapSheet.getRange('DI113').setValue('BOSS').setBackground('#fee2e2');

  // デフォルトの「シート1」が空のまま残っていればREADMEを先頭へ
  ss.setActiveSheet(readme);
  ss.moveActiveSheet(1);

  try {
    SpreadsheetApp.getUi().alert(
      '単身勇者（仮）ハブ構築完了！\\n\\nスプレッドシート上部のメニュー「単身勇者（仮） → ゲームを開く（モーダル画面）」からゲームを起動できます。'
    );
  } catch (err) {
    Logger.log('ハブ構築完了（UI非表示実行）');
  }
}

/**
 * スプレッドシート内にモーダル画面でゲーム本体を起動
 */
function openGameModal() {
  const html = HtmlService.createHtmlOutput(getEmbeddedGameHtml_())
    .setWidth(1200)
    .setHeight(720)
    .setTitle('単身勇者（仮） — SheetAnt Grid');
  SpreadsheetApp.getUi().showModalDialog(html, '単身勇者（仮） — 120×120 検証ハブ');
}

function showWebAppGuide() {
  SpreadsheetApp.getUi().alert(
    '全画面（ウェブアプリ）の開き方 — 約30秒\\n\\n' +
    '1. 拡張機能 → Apps Script を開く\\n' +
    '2. 右上の「デプロイ」→「新しいデプロイ」\\n' +
    '3. 種類の歯車アイコンから「ウェブアプリ」を選択\\n' +
    '4. アクセスできるユーザーを「自分のみ」にして「デプロイ」\\n' +
    '5. 発行されたURLを開くと別タブで大きく遊べ、メニューの「フルスクリーン切替」も使えます。'
  );
}

function showHandoffInfo() {
  SpreadsheetApp.getUi().alert(
    '引き継ぎ方法\\n\\nこのスプレッドシートの「拡張機能 → Apps Script → Code.gs」を丸ごとコピーして次のチャットへ渡すだけで、ハブ機能とゲーム本体をそのまま引き継げます。'
  );
}

/**
 * ウェブアプリ公開時（doGet）に全画面でゲーム本体を配信
 */
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'latest') {
    return jsonResponse_(getLatestEnvelopeFromSheet());
  }
  return HtmlService.createHtmlOutput(getEmbeddedGameHtml_())
    .setTitle('単身勇者（仮） — SheetAnt Grid')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * 外部クライアントからの暗号化セーブ受信エンドポイント
 */
function doPost(e) {
  const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  return jsonResponse_(saveEncryptedEnvelopeToSheet(body));
}

/**
 * ゲーム内 google.script.run から難易度設定を読み込む
 */
function getHubConfigFromSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.CONFIG);
  if (!sheet || sheet.getLastRow() < 3) {
    return { difficultyKey: 'VeryEasy', shuraMultiplier: 64 };
  }
  const rows = sheet.getRange(2, 1, 2, 2).getValues();
  const map = {};
  rows.forEach(function (r) { map[String(r[0])] = r[1]; });
  return {
    difficultyKey: String(map.difficultyKey || 'VeryEasy'),
    shuraMultiplier: Math.max(32, Number(map.shuraMultiplier) || 64),
  };
}

/**
 * ゲーム内 google.script.run から最新の暗号化セーブを取得
 */
function getLatestEnvelopeFromSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.SAVES);
  if (!sheet || sheet.getLastRow() < 2) {
    return { ok: false, message: 'No encrypted save found.' };
  }
  const row = sheet.getRange(sheet.getLastRow(), 1, 1, 8).getValues()[0];
  return {
    ok: true,
    envelope: {
      savedAt: row[0], algo: row[1], hashAlgo: row[2], iv: row[3],
      ciphertext: row[4], sha256: row[5], ciphertextSha256: row[6], verifyStatus: row[7],
    },
  };
}

/**
 * ゲーム内 google.script.run / doPost から暗号化セーブをSHA-256検証して記録
 */
function saveEncryptedEnvelopeToSheet(body) {
  if (!body || !body.ciphertext || !body.iv || !body.ciphertextSha256) {
    return { ok: false, verifyStatus: 'INVALID_PAYLOAD' };
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const rawBytes = Utilities.base64Decode(body.ciphertext);
  const computedHex = toHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, rawBytes));
  const verified = computedHex === String(body.ciphertextSha256).toLowerCase();

  const saveSheet = ensureSheet_(ss, SHEETS.SAVES, [
    'SavedAt', 'Algo', 'HashAlgo', 'IV_Base64', 'Ciphertext_Base64',
    'Plain_SHA256', 'Cipher_SHA256', 'VerifyStatus',
  ]);
  saveSheet.appendRow([
    body.savedAt || new Date().toISOString(),
    body.algo || 'AES-GCM-256',
    body.hashAlgo || 'SHA-256',
    body.iv,
    body.ciphertext,
    body.sha256 || '',
    body.ciphertextSha256,
    verified ? 'VERIFIED' : 'TAMPER_DETECTED',
  ]);

  const logSheet = ensureSheet_(ss, SHEETS.LOGS, [
    'Timestamp', 'Action', 'Message', 'ComputedHash', 'ExpectedHash',
  ]);
  logSheet.appendRow([
    new Date().toISOString(),
    verified ? 'SAVE_VERIFIED' : 'TAMPER_DETECTED',
    verified ? 'SHA-256ダイジェスト一致・暗号文保存完了' : '暗号文改ざんを検知し隔離記録',
    computedHex,
    body.ciphertextSha256,
  ]);

  return {
    ok: verified,
    verifyStatus: verified ? 'VERIFIED' : 'TAMPER_DETECTED',
    computedCipherSha256: computedHex,
  };
}

function ensureSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (headers.length > 0 && sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return sheet;
}

function toHex_(bytes) {
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * 内蔵ゲーム本体 HTML/Canvas/JS（単一ファイル完結）
 */
function getEmbeddedGameHtml_() {
  return ${SAFE_HTML_LITERAL};
}
`;
