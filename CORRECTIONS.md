# Corrections applied

1. Profile encryption and document encryption now share one random AES-256-GCM data key per new/updated employee identity.
2. Each encryption operation still uses a fresh 96-bit IV (never reuse an IV with AES-GCM).
3. The organization recovery key wraps the employee data key. Only the encrypted envelope is stored inside the encrypted-profile JSON; the recovery key is not sent to zkSync or Pinata.
4. ADMIN can unwrap an employee key from the profile envelope and use it for both profile decryption and document download/decryption. HR creation uses the same organization recovery key, while smart-contract read permissions remain unchanged.
5. Pinata API now reads the server-only `PINATA_JWT` environment variable, matching `.env.example` and the security documentation.
6. The upload/download binary format is preserved; the document decryptor supports the newline separator and the legacy literal `\\n` separator.
7. `.env` and `.git` were intentionally excluded from this ZIP so private credentials and local Git history are not redistributed. `.env.example` retains the public contract address and gateway.

## Important migration notes

- Existing records do not have the new organization-key envelope. They still require their original profile key and, where applicable, their separate document key.
- Lost AES keys cannot be recovered. For a legacy identity with an existing document CID, the UI requires the document to be uploaded again before replacing the profile key, so that both are encrypted under the same new key.
- The organization recovery key is a high-value secret. Store it offline in a password manager or other secure vault. Share it only with trusted identity creators. Anyone who knows it and can retrieve an identity envelope can recover that employee's data key.
- Configure `PINATA_JWT` as a server-side secret in Vercel. Never expose it through a `VITE_` variable.

## Checks performed

- Node syntax checks passed for `src/crypto.js`, `api/pinata-upload.js`, and `vite.config.js`.
- AES profile encryption/decryption round-trip passed.
- Organization key-envelope recovery passed; a wrong recovery key was rejected.
- AES document upload-payload/download/decryption round-trip passed using a mocked IPFS gateway response.
- A full Vite production build was not run because dependency installation timed out in this environment. Run `npm install` then `npm run build` locally before deployment.
