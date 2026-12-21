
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

// ======================================================
// CHIFFREMENT DU PROFIL : AES-256-GCM
// ======================================================

export async function generateAESKeyHex() {
  return toHex(crypto.getRandomValues(new Uint8Array(32)));
}

async function importAESKey(keyHex, usages) {
  if (!keyHex || !/^[0-9a-f]{64}$/i.test(keyHex.trim())) {
    throw new Error('Clé AES invalide : une clé de 256 bits (64 caractères hexadécimaux) est requise.');
  }
  return crypto.subtle.importKey('raw', fromHex(keyHex.trim()), { name: 'AES-GCM' }, false, usages);
}

// Même clé de données pour le profil et tous les documents d'un employé.
// La clé maître de récupération ne quitte jamais le navigateur : elle enveloppe
// (chiffre) la clé de données et permet à l'ADMIN de la récupérer.
export async function encryptText(text, dataKeyHex, adminRecoveryKeyHex = '') {
  const keyHex = dataKeyHex || await generateAESKeyHex();
  const key = await importAESKey(keyHex, ['encrypt', 'decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(text));
  const metadata = { alg: 'AES-256-GCM', iv: toHex(iv), ciphertext: toHex(ciphertext), keyVersion: 2 };

  if (adminRecoveryKeyHex) {
    const recoveryKey = await importAESKey(adminRecoveryKeyHex, ['encrypt']);
    const recoveryIv = crypto.getRandomValues(new Uint8Array(12));
    const wrapped = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: recoveryIv }, recoveryKey, fromHex(keyHex));
    metadata.adminKeyEnvelope = { alg: 'AES-256-GCM', iv: toHex(recoveryIv), ciphertext: toHex(wrapped) };
  }
  return { payload: JSON.stringify(metadata), keyHex };
}

export async function unwrapEmployeeKey(payload, adminRecoveryKeyHex) {
  let data;
  try { data = JSON.parse(payload); } catch { throw new Error('Métadonnées du profil invalides.'); }
  if (!data.adminKeyEnvelope) throw new Error('Aucune clé de récupération ADMIN n’est associée à cette identité. Les identités anciennes doivent utiliser leur clé AES originale.');
  const recovery = data.adminKeyEnvelope;
  const key = await importAESKey(adminRecoveryKeyHex, ['decrypt']);
  try {
    const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromHex(recovery.iv) }, key, fromHex(recovery.ciphertext));
    return toHex(raw);
  } catch { throw new Error('Clé maître ADMIN incorrecte ou enveloppe de clé altérée.'); }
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

export async function encryptFile(file, dataKeyHex) {
  const raw = await file.arrayBuffer();
  const keyHex = dataKeyHex || await generateAESKeyHex();
  const key = await importAESKey(keyHex, ['encrypt', 'decrypt']);

  const iv = crypto.getRandomValues(new Uint8Array(12));

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    raw
  );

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
    keyHex,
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
