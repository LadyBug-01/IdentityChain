# IdentityChain security notes

## Interface access
The frontend renders different workspaces according to the on-chain role:
- NONE / disconnected: restricted landing only; management forms are not rendered.
- EMPLOYEE: own identity status and personal verification/decryption only.
- HR: identity-management workspace.
- ADMIN: HR workspace plus role management and pause controls.

MetaMask account/chain changes clear sensitive UI state and require reconnection.

## Contract remains authoritative
Frontend visibility is not a security boundary. Solidity functions must enforce caller permissions. Never rely on hidden buttons or client-side role state for authorization.

## Data and secrets
- Never store plaintext employee personal data on-chain or public IPFS.
- Browser AES keys and Pinata JWTs are secrets. A VITE_ variable is bundled into public frontend JavaScript and must not contain a production secret.
- Public-chain transaction metadata is visible. Encrypted payloads are only as secure as key management.
- This is a learning prototype, not a production identity system; obtain a security audit and privacy/legal review before real employee data.
