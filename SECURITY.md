# IdentityChain security notes

## Interface and roles
- Disconnected / NONE: restricted landing only; no identity forms or staff modules.
- EMPLOYEE: own identity space only.
- HR: creates identities and reads/revokes only identities created by that HR wallet (unless the owner separately grants access).
- ADMIN: global registry and role governance.

The contract tracks identity creators and a known-wallet directory. The frontend clears local identity/form/key state when the MetaMask account or chain changes.

## Contract is authoritative
Frontend visibility is not a security boundary. Solidity enforces role checks, ownership, HR creator scope, and explicit access grants. Do not rely on hidden buttons alone.

## Data and secrets
- Never store plaintext employee personal data on-chain or public IPFS.
- Profile and file keys are generated in the browser; save them securely. The contract cannot recover them.
- Configure Pinata `PINATA_JWT` only as a server-side Vercel secret. Never prefix it with `VITE_`, because Vite bundles `VITE_` variables into public JavaScript.
- Public-chain metadata (wallet addresses, roles, timestamps, CIDs and hashes) is visible.
- This is an educational prototype, not a production identity system. Perform a security audit and privacy/legal review before using real employee data.
