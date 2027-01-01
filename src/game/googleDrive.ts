import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const DRIVE_SAVE_FILENAME = 'tanshin-yusha-save.txt';
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Keep OAuth access token strictly in memory — NEVER persist to localStorage or sessionStorage.
let cachedAccessToken: string | null = null;
let cachedFileId: string | null = null;

export interface DriveUserSummary {
  uid: string;
  email: string;
  displayName: string;
  hasToken: boolean;
}

export class DriveAuthError extends Error {
  public readonly isAuthExpired: boolean;
  constructor(message: string, isAuthExpired = false) {
    super(message);
    this.name = 'DriveAuthError';
    this.isAuthExpired = isAuthExpired;
  }
}

export interface DriveSaveFileMeta {
  id: string;
  name: string;
  modifiedTime: string;
}

export interface DriveLoadResult {
  fileId: string;
  modifiedTime: string;
  text: string;
}

export interface DriveSaveResult {
  fileId: string;
  modifiedTime: string;
  created: boolean;
}

function toSummary(user: User | null): DriveUserSummary | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || user.email || 'Googleユーザー',
    hasToken: Boolean(cachedAccessToken),
  };
}

export function subscribeDriveAuth(
  callback: (user: DriveUserSummary | null) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
      cachedFileId = null;
    }
    callback(toSummary(user));
  });
}

export function getDriveUserSummary(): DriveUserSummary | null {
  return toSummary(auth.currentUser);
}

export function hasActiveDriveToken(): boolean {
  return Boolean(auth.currentUser && cachedAccessToken);
}

export async function signInForGoogleDrive(): Promise<DriveUserSummary> {
  const provider = new GoogleAuthProvider();
  provider.addScope(DRIVE_SCOPE);
  provider.setCustomParameters({ prompt: 'select_account consent' });
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new DriveAuthError(
        'Googleドライブのアクセストークンを取得できませんでした。再度ログインしてください。'
      );
    }
    cachedAccessToken = credential.accessToken;
    return {
      uid: result.user.uid,
      email: result.user.email || '',
      displayName: result.user.displayName || result.user.email || 'Googleユーザー',
      hasToken: true,
    };
  } catch (err: unknown) {
    if (err instanceof DriveAuthError) throw err;
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user') {
      throw new DriveAuthError('ログイン画面が閉じられました。');
    }
    if (code === 'auth/popup-blocked') {
      throw new DriveAuthError('ポップアップがブロックされました。ブラウザの許可設定をご確認ください。');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new DriveAuthError(
        'このURLドメインではGoogleログインが許可されていません。従来のテキスト保存をご利用ください。'
      );
    }
    throw new DriveAuthError(
      err instanceof Error ? `Googleログインに失敗しました: ${err.message}` : 'Googleログインに失敗しました。'
    );
  }
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  cachedFileId = null;
  await signOut(auth);
}

function requireToken(): string {
  if (!auth.currentUser || !cachedAccessToken) {
    throw new DriveAuthError(
      'Googleドライブへのアクセス権限が期限切れです。「Googleでログイン」をやり直してください。',
      true
    );
  }
  return cachedAccessToken;
}

async function handleDriveResponse(res: Response, fallbackMsg: string): Promise<Response> {
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthError(
      'Googleドライブの認証有効期限が切れました。もう一度ログインしてください。',
      true
    );
  }
  if (!res.ok) {
    let detail = '';
    let reason = '';
    try {
      const json = (await res.json()) as {
        error?: { message?: string; errors?: Array<{ reason?: string }> };
      };
      detail = json?.error?.message || '';
      reason = json?.error?.errors?.[0]?.reason || '';
    } catch {
      detail = '';
    }
    const lowerDetail = detail.toLowerCase();
    const isInsufficientScope =
      res.status === 403 &&
      (reason === 'insufficientPermissions' ||
        lowerDetail.includes('insufficient authentication scopes') ||
        lowerDetail.includes('insufficient permission') ||
        lowerDetail.includes('scope'));
    if (isInsufficientScope) {
      cachedAccessToken = null;
      throw new DriveAuthError(
        'Googleドライブのアクセス権限が付与されていません。「Googleドライブに再接続」を押し、Googleの確認画面でGoogleドライブの権限にチェックを入れて許可してください。',
        true
      );
    }
    const isApiDisabled =
      res.status === 403 &&
      (reason === 'accessNotConfigured' ||
        lowerDetail.includes('has not been used in project') ||
        lowerDetail.includes('is disabled'));
    if (isApiDisabled) {
      throw new Error(
        'GoogleドライブAPIが有効化されていません。プロジェクト設定をご確認ください。'
      );
    }
    throw new Error(detail ? `${fallbackMsg} (${detail})` : `${fallbackMsg} (HTTP ${res.status})`);
  }
  return res;
}

export async function findDriveSaveFile(): Promise<DriveSaveFileMeta | null> {
  const token = requireToken();
  const q = encodeURIComponent(`name = '${DRIVE_SAVE_FILENAME}' and trashed = false`);
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id,name,modifiedTime)`;
  const res = await handleDriveResponse(
    await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    'Googleドライブのセーブ検索に失敗しました'
  );
  const data = (await res.json()) as { files?: DriveSaveFileMeta[] };
  const file = data.files?.[0] || null;
  if (file) {
    cachedFileId = file.id;
  }
  return file;
}

export async function loadTextFromDrive(): Promise<DriveLoadResult | null> {
  const token = requireToken();
  const meta = await findDriveSaveFile();
  if (!meta) return null;

  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(meta.id)}?alt=media`;
  const res = await handleDriveResponse(
    await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    'Googleドライブからの読み込みに失敗しました'
  );
  const text = await res.text();
  return {
    fileId: meta.id,
    modifiedTime: meta.modifiedTime,
    text,
  };
}

export async function saveTextToDrive(ty1Text: string): Promise<DriveSaveResult> {
  const token = requireToken();
  let fileId = cachedFileId;
  if (!fileId) {
    const existing = await findDriveSaveFile();
    fileId = existing?.id || null;
  }

  if (fileId) {
    const updateUrl = `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
      fileId
    )}?uploadType=media&fields=id,name,modifiedTime`;
    const res = await fetch(updateUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: ty1Text,
    });
    if (res.status === 404) {
      // File was deleted externally on Drive; recreate cleanly below
      cachedFileId = null;
      fileId = null;
    } else {
      await handleDriveResponse(res, 'Googleドライブへの上書き保存に失敗しました');
      const data = (await res.json()) as { id: string; modifiedTime: string };
      cachedFileId = data.id;
      return {
        fileId: data.id,
        modifiedTime: data.modifiedTime || new Date().toISOString(),
        created: false,
      };
    }
  }

  // Create new file via multipart upload
  const boundary = '-------tanshin_yusha_save_' + Date.now();
  const metadata = {
    name: DRIVE_SAVE_FILENAME,
    mimeType: 'text/plain',
  };
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/plain; charset=UTF-8\r\n\r\n` +
    `${ty1Text}\r\n` +
    `--${boundary}--`;

  const res = await handleDriveResponse(
    await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      }
    ),
    'Googleドライブへの新規保存に失敗しました'
  );
  const data = (await res.json()) as { id: string; modifiedTime: string };
  cachedFileId = data.id;
  return {
    fileId: data.id,
    modifiedTime: data.modifiedTime || new Date().toISOString(),
    created: true,
  };
}
