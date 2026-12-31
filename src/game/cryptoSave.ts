import { EncryptedEnvelope, SaveAuditLog, SavePayload } from './types';

const STORAGE_ENVELOPE_KEY = 'sheetant_grid_save_v1';
const STORAGE_LOGS_KEY = 'sheetant_grid_audit_logs_v1';
const SAVE_PREFIX = 'TY1.';
const MAX_LOGS = 40;

// Client-side PBKDF2 derivation phrase so save text works across any browser/device.
// Stops casual/manual editing and detects any 1-char tampering via AES-GCM tag + SHA-256.
const CLIENT_KDF_MATERIAL = 'TanshinYusha_SheetAntGrid_SaveFormat_v1';
const KDF_ITERATIONS = 100000;

let logCounter = 1;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  return bytesToBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(b64url: string): string {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  const bytes = base64ToBytes(b64);
  return new TextDecoder().decode(bytes);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(data: Uint8Array): Promise<string> {
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer as ArrayBuffer);
  return bytesToHex(new Uint8Array(digest));
}

async function deriveAesKey(saltBytes: Uint8Array): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(CLIENT_KDF_MATERIAL),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const saltCopy = new Uint8Array(saltBytes.byteLength);
  saltCopy.set(saltBytes);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltCopy.buffer as ArrayBuffer,
      iterations: KDF_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

interface PortableEnvelope extends EncryptedEnvelope {
  kdf: 'PBKDF2-SHA256';
  salt: string; // base64
}

export function loadAuditLogs(): SaveAuditLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SaveAuditLog[];
    if (Array.isArray(parsed)) {
      logCounter = parsed.reduce((m, l) => Math.max(m, l.id + 1), 1);
      return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function appendAuditLog(
  logs: SaveAuditLog[],
  action: SaveAuditLog['action'],
  message: string,
  detail?: string
): SaveAuditLog[] {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  const entry: SaveAuditLog = {
    id: logCounter++,
    timestamp: timeStr,
    action,
    message,
    detail,
  };
  const next = [entry, ...logs].slice(0, MAX_LOGS);
  try {
    localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getRawEnvelope(): EncryptedEnvelope | null {
  try {
    const raw = localStorage.getItem(STORAGE_ENVELOPE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as EncryptedEnvelope;
  } catch {
    return null;
  }
}

export function encodeEnvelopeToSaveText(env: EncryptedEnvelope): string {
  return SAVE_PREFIX + toBase64Url(JSON.stringify(env));
}

export interface ExportSaveResult {
  envelope: PortableEnvelope;
  saveText: string;
}

/**
 * Encrypts the current game state into a portable cross-device save text (`TY1.<base64url>`).
 * Uses PBKDF2-SHA256 (100,000 iter) -> AES-GCM-256 + SHA-256 integrity hash.
 */
export async function exportEncryptedSaveText(
  payload: SavePayload
): Promise<ExportSaveResult> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(salt);

  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  const plainHash = await sha256Hex(jsonBytes);

  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    jsonBytes
  );
  const cipherBytes = new Uint8Array(cipherBuffer);
  const cipherHash = await sha256Hex(cipherBytes);

  const envelope: PortableEnvelope = {
    algo: 'AES-GCM-256',
    hashAlgo: 'SHA-256',
    kdf: 'PBKDF2-SHA256',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(cipherBytes),
    sha256: plainHash,
    ciphertextSha256: cipherHash,
    savedAt: payload.savedAt,
  };

  try {
    localStorage.setItem(STORAGE_ENVELOPE_KEY, JSON.stringify(envelope));
  } catch {
    // ignore
  }

  return {
    envelope,
    saveText: encodeEnvelopeToSaveText(envelope),
  };
}

export interface VerifyResult {
  ok: boolean;
  payload?: SavePayload;
  envelope?: PortableEnvelope;
  reason: string;
  computedPlainHash?: string;
  expectedPlainHash?: string;
  computedCipherHash?: string;
  expectedCipherHash?: string;
}

async function verifyEnvelope(envelope: PortableEnvelope): Promise<VerifyResult> {
  if (
    !envelope ||
    !envelope.ciphertext ||
    !envelope.iv ||
    !envelope.salt ||
    !envelope.sha256 ||
    !envelope.ciphertextSha256
  ) {
    return { ok: false, reason: 'セーブデータの形式が不正です。' };
  }

  try {
    const cipherBytes = base64ToBytes(envelope.ciphertext);
    const computedCipherHash = await sha256Hex(cipherBytes);
    if (computedCipherHash !== envelope.ciphertextSha256) {
      return {
        ok: false,
        envelope,
        reason: 'SHA-256改ざん検知: 暗号文のダイジェストが一致しません。',
        computedCipherHash,
        expectedCipherHash: envelope.ciphertextSha256,
      };
    }

    const saltBytes = base64ToBytes(envelope.salt);
    const ivBytes = base64ToBytes(envelope.iv);
    const key = await deriveAesKey(saltBytes);

    const ivCopy = new Uint8Array(ivBytes.byteLength);
    ivCopy.set(ivBytes);
    const cipherCopy = new Uint8Array(cipherBytes.byteLength);
    cipherCopy.set(cipherBytes);

    const plainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivCopy },
      key,
      cipherCopy
    );
    const plainBytes = new Uint8Array(plainBuffer);
    const computedPlainHash = await sha256Hex(plainBytes);

    if (computedPlainHash !== envelope.sha256) {
      return {
        ok: false,
        envelope,
        reason: 'SHA-256改ざん検知: 復号データのハッシュが一致しません。',
        computedPlainHash,
        expectedPlainHash: envelope.sha256,
      };
    }

    const payload = JSON.parse(new TextDecoder().decode(plainBytes)) as SavePayload;
    return {
      ok: true,
      payload,
      envelope,
      reason: 'AES-GCM-256復号・SHA-256ハッシュ検証 OK',
      computedPlainHash,
      expectedPlainHash: envelope.sha256,
      computedCipherHash,
      expectedCipherHash: envelope.ciphertextSha256,
    };
  } catch (err) {
    return {
      ok: false,
      envelope,
      reason: `AES-GCM認証タグ検証失敗（改ざんされたセーブテキスト）: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function importAndVerifySaveText(rawText: string): Promise<VerifyResult> {
  const cleaned = rawText.trim().replace(/\s+/g, '');
  if (!cleaned) {
    return { ok: false, reason: 'セーブテキストが空です。' };
  }
  if (!cleaned.startsWith(SAVE_PREFIX)) {
    return { ok: false, reason: 'セーブテキストのヘッダが不正です（TY1.で始まる必要があります）。' };
  }
  try {
    const jsonStr = fromBase64Url(cleaned.slice(SAVE_PREFIX.length));
    const envelope = JSON.parse(jsonStr) as PortableEnvelope;
    const res = await verifyEnvelope(envelope);
    if (res.ok) {
      try {
        localStorage.setItem(STORAGE_ENVELOPE_KEY, JSON.stringify(envelope));
      } catch {
        // ignore
      }
    }
    return res;
  } catch {
    return {
      ok: false,
      reason: 'セーブテキストの復元に失敗しました（欠損または編集されています）。',
    };
  }
}

export async function loadAndVerifyEncryptedState(): Promise<VerifyResult> {
  const raw = getRawEnvelope() as PortableEnvelope | null;
  if (!raw) {
    return { ok: false, reason: '検証対象のセーブテキストがまだ作成されていません。' };
  }
  return verifyEnvelope(raw);
}

export function injectTamperOnText(saveText: string): {
  ok: boolean;
  tamperedText: string;
  detail: string;
} {
  const cleaned = saveText.trim().replace(/\s+/g, '');
  if (!cleaned.startsWith(SAVE_PREFIX) || cleaned.length < 24) {
    return { ok: false, tamperedText: saveText, detail: '先にセーブテキストを発行してください。' };
  }
  const idx = Math.floor(cleaned.length * 0.65);
  const orig = cleaned[idx];
  const repl = orig === 'A' ? 'B' : 'A';
  const tamperedText = cleaned.slice(0, idx) + repl + cleaned.slice(idx + 1);
  return {
    ok: true,
    tamperedText,
    detail: `テキスト[${idx}]文字目を '${orig}' -> '${repl}' に書き換えました。`,
  };
}

export function injectTamperByte(): { ok: boolean; detail: string } {
  const envelope = getRawEnvelope() as PortableEnvelope | null;
  if (!envelope) {
    return { ok: false, detail: '先にセーブテキストを発行してください。' };
  }
  const bytes = base64ToBytes(envelope.ciphertext);
  if (bytes.length === 0) {
    return { ok: false, detail: '暗号文が空です。' };
  }
  const idx = Math.floor(bytes.length / 2);
  const original = bytes[idx];
  bytes[idx] = original ^ 0xff;
  envelope.ciphertext = bytesToBase64(bytes);
  try {
    localStorage.setItem(STORAGE_ENVELOPE_KEY, JSON.stringify(envelope));
  } catch {
    // ignore
  }
  return {
    ok: true,
    detail: `byte[${idx}] を 0x${original.toString(16).padStart(2, '0')} -> 0x${bytes[idx].toString(16).padStart(2, '0')} に改ざんしました。`,
  };
}

export function clearEncryptedSave(): void {
  try {
    localStorage.removeItem(STORAGE_ENVELOPE_KEY);
  } catch {
    // ignore
  }
}
