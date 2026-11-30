const PIN_STORAGE_KEY = 'an_tam_pin_lock_v1';
const PBKDF2_ITERATIONS = 100_000;

export interface StoredPinConfig {
  version: 1;
  saltHex: string;
  hashHex: string;
  pinLength: number;
  updatedAt: number;
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin.trim());
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePinHashHex(pin: string, saltBytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Trình duyệt hiện tại không hỗ trợ WebCrypto để tạo khóa PIN.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(pin.trim()),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer.slice(saltBytes.byteOffset, saltBytes.byteOffset + saltBytes.byteLength) as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

export async function createPinConfig(pin: string): Promise<StoredPinConfig> {
  const clean = pin.trim();
  if (!isValidPinFormat(clean)) {
    throw new Error('Mã PIN cần gồm từ 4 đến 6 chữ số.');
  }
  const saltBytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(saltBytes);
  const hashHex = await derivePinHashHex(clean, saltBytes);
  return {
    version: 1,
    saltHex: bytesToHex(saltBytes),
    hashHex,
    pinLength: clean.length,
    updatedAt: Date.now(),
  };
}

export async function verifyPinAgainstConfig(
  pin: string,
  config: StoredPinConfig | null | undefined
): Promise<boolean> {
  if (!config || !config.saltHex || !config.hashHex) return false;
  const clean = pin.trim();
  if (!isValidPinFormat(clean)) return false;
  try {
    const saltBytes = hexToBytes(config.saltHex);
    const derived = await derivePinHashHex(clean, saltBytes);
    return constantTimeEqualHex(derived, config.hashHex);
  } catch {
    return false;
  }
}

export function readStoredPinConfig(): StoredPinConfig | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(PIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPinConfig>;
    if (
      parsed &&
      parsed.version === 1 &&
      typeof parsed.saltHex === 'string' &&
      typeof parsed.hashHex === 'string' &&
      typeof parsed.pinLength === 'number'
    ) {
      return parsed as StoredPinConfig;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredPinConfig(config: StoredPinConfig): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(config));
}

export function clearStoredPinConfig(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  window.localStorage.removeItem(PIN_STORAGE_KEY);
}

export async function enableOrUpdateAppPin(pin: string): Promise<StoredPinConfig> {
  const config = await createPinConfig(pin);
  saveStoredPinConfig(config);
  return config;
}

export async function verifyStoredAppPin(pin: string): Promise<boolean> {
  return verifyPinAgainstConfig(pin, readStoredPinConfig());
}
