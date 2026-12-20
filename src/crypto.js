const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const toHex = (bytes) => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
export const fromHex = (hex) => Uint8Array.from(hex.match(/.{1,2}/g) || [], b => parseInt(b, 16));

export async function sha256Hex(value) {
  const bytes = typeof value === 'string' ? encoder.encode(value) : value;
  return toHex(await crypto.subtle.digest('SHA-256', bytes));
}

export async function encryptText(text) {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(text));
  const rawKey = await crypto.subtle.exportKey('raw', key);
  return {
    payload: JSON.stringify({ alg: 'AES-256-GCM', iv: toHex(iv), ciphertext: toHex(ciphertext) }),
    keyHex: toHex(rawKey)
  };
}

export async function decryptText(payload, keyHex) {
  const data = JSON.parse(payload);
  const key = await crypto.subtle.importKey('raw', fromHex(keyHex), 'AES-GCM', false, ['decrypt']);
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromHex(data.iv) }, key, fromHex(data.ciphertext));
  return decoder.decode(plaintext);
}

export async function encryptFile(file) {
  const raw = await file.arrayBuffer();
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, raw);
  const rawKey = await crypto.subtle.exportKey('raw', key);
  const blob = new Blob([JSON.stringify({ alg: 'AES-256-GCM', iv: toHex(iv), originalName: file.name, mimeType: file.type }), '\\n', new Uint8Array(encrypted)], { type: 'application/octet-stream' });
  return { blob, keyHex: toHex(rawKey), ivHex: toHex(iv) };
}

export async function uploadPinata(blob, filename) {
  const jwt = import.meta.env.VITE_PINATA_JWT;
  if (!jwt) throw new Error('VITE_PINATA_JWT absent : upload IPFS désactivé.');
  const form = new FormData();
  form.append('file', blob, filename);
  const response = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
    method: 'POST', headers: { Authorization: `Bearer ${jwt}` }, body: form
  });
  if (!response.ok) throw new Error(`Pinata a répondu ${response.status}: ${await response.text()}`);
  const result = await response.json();
  return result.IpfsHash;
}
