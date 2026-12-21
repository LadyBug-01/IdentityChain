
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const toHex = (bytes) =>
  [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

export const fromHex = (hex) => {
  if (typeof hex !== 'string' || hex.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hex)) {
    throw new Error('Format hexadécimal invalide.');
  }

  return Uint8Array.from(
    hex.match(/.{2}/g) || [],
    (b) => parseInt(b, 16)
  );
};

export async function sha256Hex(value) {
  const bytes =
    typeof value === 'string'
      ? encoder.encode(value)
      : value;

  return toHex(
    await crypto.subtle.digest('SHA-256', bytes)
  );
}


// Clé de données unique par identité : profil + documents.
export function generateDataKeyHex() {
  return toHex(crypto.getRandomValues(new Uint8Array(32)));
}

export async function encryptTextWithKey(text, keyHex) {
  const rawKey = fromHex(keyHex.trim());
  if (rawKey.length !== 32) throw new Error('Clé AES invalide : 256 bits requis.');
  const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(text));
  return JSON.stringify({ alg: 'AES-256-GCM', iv: toHex(iv), ciphertext: toHex(ciphertext) });
}

// La clé maître ADMIN ne chiffre pas les données : elle protège (wrap) la clé
// propre à chaque employé. Elle n'est jamais envoyée à Pinata ni au contrat.
export async function wrapEmployeeKey(dataKeyHex, masterKeyHex) {
  const master = fromHex(masterKeyHex.trim());
  if (master.length !== 32) throw new Error('La clé maître ADMIN doit contenir 64 caractères hexadécimaux.');
  const key = await crypto.subtle.importKey('raw', master, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrapped = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, fromHex(dataKeyHex));
  return { alg: 'AES-256-GCM-WRAP', iv: toHex(iv), ciphertext: toHex(wrapped) };
}

export async function unwrapEmployeeKey(wrapped, masterKeyHex) {
  if (!wrapped || wrapped.alg !== 'AES-256-GCM-WRAP') throw new Error('Aucune clé de récupération ADMIN associée à cette identité.');
  const master = fromHex(masterKeyHex.trim());
  if (master.length !== 32) throw new Error('La clé maître ADMIN doit contenir 64 caractères hexadécimaux.');
  try {
    const key = await crypto.subtle.importKey('raw', master, 'AES-GCM', false, ['decrypt']);
    const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromHex(wrapped.iv) }, key, fromHex(wrapped.ciphertext));
    return toHex(raw);
  } catch { throw new Error('Clé maître ADMIN incorrecte ou enveloppe de clé altérée.'); }
}

export async function encryptFileWithKey(file, keyHex) {
  const rawKey = fromHex(keyHex.trim());
  if (rawKey.length !== 32) throw new Error('Clé AES invalide : 256 bits requis.');
  const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, await file.arrayBuffer());
  const metadata = { alg: 'AES-256-GCM', iv: toHex(iv), originalName: file.name, mimeType: file.type || 'application/octet-stream' };
  return new Blob([JSON.stringify(metadata), '\n', new Uint8Array(encrypted)], { type: 'application/octet-stream' });
}

// ======================================================
// CHIFFREMENT DU PROFIL : AES-256-GCM
// ======================================================

export async function encryptText(text) {
  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );

  const iv = crypto.getRandomValues(new Uint8Array(12));

  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(text)
  );

  const rawKey = await crypto.subtle.exportKey('raw', key);

  return {
    payload: JSON.stringify({
      alg: 'AES-256-GCM',
      iv: toHex(iv),
      ciphertext: toHex(ciphertext)
    }),
    keyHex: toHex(rawKey)
  };
}

// ======================================================
// DÉCHIFFREMENT DU PROFIL
// ======================================================

export async function decryptText(payload, keyHex) {
  let data;

  try {
    data = JSON.parse(payload);
  } catch {
    throw new Error('Format du profil chiffré invalide.');
  }

  if (
    data.alg !== 'AES-256-GCM' ||
    !data.iv ||
    !data.ciphertext
  ) {
    throw new Error('Métadonnées du profil invalides.');
  }

  const keyBytes = fromHex(keyHex.trim());

  if (keyBytes.length !== 32) {
    throw new Error('Clé AES invalide : 256 bits requis.');
  }

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      keyBytes,
      'AES-GCM',
      false,
      ['decrypt']
    );

    const plaintext = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: fromHex(data.iv)
      },
      key,
      fromHex(data.ciphertext)
    );

    return decoder.decode(plaintext);
  } catch {
    throw new Error(
      'Déchiffrement impossible : clé incorrecte ou profil altéré.'
    );
  }
}

// ======================================================
// CHIFFREMENT DES DOCUMENTS
// ======================================================

export async function encryptFile(file) {
  const raw = await file.arrayBuffer();

  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );

  const iv = crypto.getRandomValues(new Uint8Array(12));

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    raw
  );

  const rawKey = await crypto.subtle.exportKey('raw', key);

  const metadata = {
    alg: 'AES-256-GCM',
    iv: toHex(iv),
    originalName: file.name,
    mimeType: file.type || 'application/octet-stream'
  };

  // IMPORTANT : véritable retour à la ligne.
  const blob = new Blob(
    [
      JSON.stringify(metadata),
      '\n',
      new Uint8Array(encrypted)
    ],
    { type: 'application/octet-stream' }
  );

  return {
    blob,
    keyHex: toHex(rawKey),
    ivHex: toHex(iv)
  };
}

// ======================================================
// ENVOI DU DOCUMENT VERS PINATA
// ======================================================

export async function uploadPinata(blob, filename) {
  const form = new FormData();

  form.append('file', blob, filename);

  const response = await fetch('/api/pinata-upload', {
    method: 'POST',
    body: form
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error('Réponse invalide du serveur Pinata.');
  }

  if (!response.ok) {
    throw new Error(
      result.error || `Upload failed (${response.status}).`
    );
  }

  if (!result.cid) {
    throw new Error('Pinata n’a retourné aucun CID.');
  }

  return result.cid;
}

// ======================================================
// TÉLÉCHARGEMENT ET DÉCHIFFREMENT DEPUIS PINATA
// ======================================================

export async function downloadAndDecryptFile(
  cid,
  keyHex,
  gateway = import.meta.env.VITE_IPFS_GATEWAY
) {
  if (!cid) {
    throw new Error(
      'Aucun CID de document n’est associé à cette identité.'
    );
  }

  if (!keyHex || !/^[0-9a-fA-F]{64}$/.test(keyHex.trim())) {
    throw new Error(
      'Clé AES invalide. Une clé de 256 bits est nécessaire.'
    );
  }

  const base = (
    gateway || 'https://gateway.pinata.cloud/ipfs/'
  ).replace(/\/?$/, '/');

  const response = await fetch(`${base}${cid}`);

  if (!response.ok) {
    throw new Error(
      `Téléchargement IPFS impossible (${response.status}).`
    );
  }

  const bytes = new Uint8Array(
    await response.arrayBuffer()
  );

  // Recherche du séparateur entre le JSON et les données binaires.
  // Compatible avec le nouveau format et l'ancien format.

  let separator = -1;
  let separatorLength = 0;

  for (let i = 0; i < bytes.length; i++) {
    // Nouveau format : véritable retour à la ligne.
    if (bytes[i] === 10) {
      separator = i;
      separatorLength = 1;
      break;
    }

    // Ancien format : caractères littéraux "\" et "n".
    if (
      bytes[i] === 92 &&
      bytes[i + 1] === 110
    ) {
      separator = i;
      separatorLength = 2;
      break;
    }
  }

  if (separator < 0) {
    throw new Error(
      'Format de fichier chiffré IdentityChain non reconnu.'
    );
  }

  // Lecture des métadonnées uniquement.
  const metadataText = decoder.decode(
    bytes.slice(0, separator)
  );

  let metadata;

  try {
    metadata = JSON.parse(metadataText);
  } catch {
    throw new Error(
      'Métadonnées du document invalides ou corrompues.'
    );
  }

  if (
    metadata.alg !== 'AES-256-GCM' ||
    !metadata.iv ||
    !metadata.originalName
  ) {
    throw new Error(
      'Métadonnées AES-GCM incomplètes ou invalides.'
    );
  }

  const iv = fromHex(metadata.iv);

  if (iv.length !== 12) {
    throw new Error('Vecteur IV AES-GCM invalide.');
  }

  // Extraction des données chiffrées sans conversion en texte.
  const encryptedBytes = bytes.slice(
    separator + separatorLength
  );

  if (encryptedBytes.length < 16) {
    throw new Error(
      'Le contenu chiffré est incomplet.'
    );
  }

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      fromHex(keyHex.trim()),
      'AES-GCM',
      false,
      ['decrypt']
    );

    const clear = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv
      },
      key,
      encryptedBytes
    );

    return {
      blob: new Blob(
        [clear],
        {
          type:
            metadata.mimeType ||
            'application/octet-stream'
        }
      ),
      name: metadata.originalName
    };

  } catch {
    throw new Error(
      'Déchiffrement impossible : clé AES incorrecte ou document altéré.'
    );
  }
}
