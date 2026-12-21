import Busboy from 'busboy';
export const config = { api: { bodyParser: false, sizeLimit: '12mb' } };
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const jwt = process.env.VITE_PINATA_JWT;
  if (!jwt) return res.status(503).json({ error: 'PINATA_JWT is not configured on the server.' });
  try {
    const bb = Busboy({ headers: req.headers, limits: { fileSize: 10 * 1024 * 1024, files: 1 } });
    let fileBuffer = null, filename = 'identity-document.encrypted', tooLarge = false;
    bb.on('file', (_field, stream, info) => {
      filename = (info.filename || filename).replace(/[^a-zA-Z0-9._-]/g, '_');
      const chunks = [];
      stream.on('data', chunk => chunks.push(chunk));
      stream.on('limit', () => { tooLarge = true; });
      stream.on('end', () => { fileBuffer = Buffer.concat(chunks); });
    });
    bb.on('error', () => res.status(400).json({ error: 'Invalid multipart upload.' }));
    bb.on('finish', async () => {
      if (tooLarge) return res.status(413).json({ error: 'Maximum encrypted file size is 10 MB.' });
      if (!fileBuffer) return res.status(400).json({ error: 'No file provided.' });
      try {
        const form = new FormData();
        form.append('file', new Blob([fileBuffer], { type: 'application/octet-stream' }), filename);
        const response = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', { method: 'POST', headers: { Authorization: `Bearer ${jwt}` }, body: form });
        const payload = await response.json();
        if (!response.ok) return res.status(response.status).json({ error: payload.error || payload.message || 'Pinata upload failed.' });
        return res.status(200).json({ cid: payload.IpfsHash });
      } catch { return res.status(502).json({ error: 'Pinata service unavailable.' }); }
    });
    req.pipe(bb);
  } catch { return res.status(500).json({ error: 'Upload processing failed.' }); }
}
