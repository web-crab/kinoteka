/** The login file (access.json): keys encrypted with the site password. */
export interface SealedBox {
  v: 1;
  kdf: 'PBKDF2-SHA256-600000';
  salt: string;
  iv: string;
  ct: string;
}

const ITERATIONS = 600_000;

const fromBase64 = (b64: string) =>
  Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));

const toBase64 = (data: ArrayBuffer | Uint8Array) => {
  let binary = '';
  for (const byte of new Uint8Array(data)) binary += String.fromCharCode(byte);
  return btoa(binary);
};

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function seal(
  password: string,
  payload: unknown,
): Promise<SealedBox> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await deriveKey(password, salt),
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  return {
    v: 1,
    kdf: 'PBKDF2-SHA256-600000',
    salt: toBase64(salt),
    iv: toBase64(iv),
    ct: toBase64(ct),
  };
}

/** Rejects when the password is wrong (AES-GCM fails to authenticate). */
export async function unseal<T>(password: string, box: SealedBox): Promise<T> {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(box.iv) },
    await deriveKey(password, fromBase64(box.salt)),
    fromBase64(box.ct),
  );
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}
