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
  const form = new FormData();
  form.append('file', blob, filename);
  const response = await fetch('/api/pinata-upload', { method: 'POST', body: form });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Upload failed (${response.status}).`);
  return result.cid;
}

export async function downloadAndDecryptFile(cid, keyHex, gateway = import.meta.env.VITE_IPFS_GATEWAY) {
  if (!cid) throw new Error('Aucun CID de document n’est associé à cette identité.');
  const base = (gateway || 'https://gateway.pinata.cloud/ipfs/').replace(/\/?$/, '/');
  const response = await fetch(`${base}${cid}`);
  if (!response.ok) throw new Error(`Téléchargement IPFS impossible (${response.status}).`);
  const blob = await response.blob();
  const bytes = await blob.arrayBuffer();
  const marker = new TextDecoder().decode(new Uint8Array(bytes).slice(0, Math.min(bytes.byteLength, 2000)));
  const split = marker.indexOf('\n');
  if (split < 0) throw new Error('Format de fichier chiffré IdentityChain non reconnu.');
  const metadata = JSON.parse(marker.slice(0, split));
  const encryptedBytes = new Uint8Array(bytes).slice(new TextEncoder().encode(marker.slice(0, split + 1)).length);
  const key = await crypto.subtle.importKey('raw', fromHex(keyHex.trim()), 'AES-GCM', false, ['decrypt']);
  const clear = await crypto.subtle.decrypt({name:'AES-GCM',iv:fromHex(metadata.iv)},key,encryptedBytes);
  return { blob:new Blob([clear],{type:metadata.mimeType||'application/octet-stream'}), name:metadata.originalName||'document-dechiffre' };
}
