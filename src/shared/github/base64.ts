/** UTF-8 text → base64, in chunks so long catalogs don't overflow the call stack. */
export function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/**
 * base64 → UTF-8 text; whitespace (GitHub breaks content into lines) is ignored. The bytes
 * by a plain loop: `Uint8Array.from` with a function a byte was a fifth of a second for the
 * catalog at the start on a TV.
 */
export function decodeBase64Utf8(b64: string): string {
  const binary = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
