# IdentityChain — Employee Digital Identity DApp

A polished starter DApp for decentralized employee identity management on **zkSync Era Sepolia**.

## Included features
- Admin / HR / Employee role model in Solidity
- Create one identity per employee wallet; generates a unique on-chain identity ID
- Personal profile encrypted in the browser with AES-256-GCM before it is saved
- Optional document upload to IPFS through Pinata (the file is encrypted locally first)
- On-chain record stores IPFS CID, encrypted profile payload, document CID, content hash and timestamps
- Grant/revoke identity access for another wallet
- Verify record integrity by comparing a SHA-256 digest
- Update identity, pause/unpause contract, and revoke an identity
- React/Vite UI with wallet connect, role-based screens, private UI reset on account/network change, responsive dark glass design

> **Educational project / demo:** this is not a production-ready identity system. Public blockchains expose transaction metadata and contract state. The encrypted data is only as safe as key handling and the user's browser. For real deployments, use audited contracts, proper key management, privacy/legal review, and avoid putting sensitive employee data on a public chain.

## Stack
- Solidity 0.8.24
- Remix IDE for compiling/deploying the contract
- MetaMask
- zkSync Era Sepolia testnet
- React + Vite + ethers.js
- Pinata IPFS API (optional document storage)

## Quick start

### 1) Deploy contract with Remix
1. Open https://remix.ethereum.org
2. Create `IdentityChain.sol` and paste the source from `contracts/IdentityChain.sol`.
3. Select Solidity compiler **0.8.24**, compile.
4. In MetaMask add/select zkSync Era Sepolia:
   - Network: zkSync Era Sepolia
   - RPC: `https://rpc.zksync-era-testnet.zksync.dev`
   - Chain ID: `312`
   - Currency: `ETH`
   - Explorer: `https://block-explorer.zksync-era-testnet.zksync.dev`
5. Get test ETH from a currently supported zkSync Era Sepolia faucet / bridge source.
6. Remix **Deploy & Run Transactions** → Environment **Injected Provider - MetaMask**.
7. Confirm MetaMask is on zkSync Era Sepolia, deploy `IdentityChain`, confirm transaction.
8. Copy deployed contract address.

Network details can change; check the official zkSync docs before a live demo.

### 2) Configure frontend
1. Install Node.js 18+.
2. In this folder run:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env`.
4. Set `VITE_CONTRACT_ADDRESS` to the deployed contract address.
5. (Optional) Add Pinata JWT to `.env`:
   ```env
   VITE_PINATA_JWT=
   ```
   Do not put a real Pinata JWT in a public frontend: VITE variables are bundled into client code. Use a backend/proxy or short-lived signed upload authorization for public deployment.
6. Run:
   ```bash
   npm run dev
   ```
7. Open the Vite URL, connect MetaMask, and select zkSync Era Sepolia.

## Role-based interface and privacy safeguards
- Before connecting a wallet, workspace forms and identity-management tools are hidden.
- A connected wallet with `NONE` sees only a restricted notice and refresh/contact action; no identity form, document uploader, access management or role panel is rendered.
- `EMPLOYEE` sees a personal-only view; the app does not offer arbitrary wallet lookup or employee creation.
- `HR` and `ADMIN` get the management workspace; role administration and contract pause controls are `ADMIN`-only.
- On MetaMask account or chain change, local identity/profile/key/document/lookup form state is cleared and the wallet must reconnect.
- These UI rules improve privacy but are not the authorization boundary. Solidity access checks remain mandatory; users can call public contracts outside the UI.

## Demo flow
1. Deploy as the first wallet: it becomes `ADMIN`.
2. Use Admin controls to grant `HR` to a second wallet.
3. Connect as HR and create an employee identity (the employee wallet is the identity owner).
4. Employee or authorized HR can view record metadata and decrypt profile only if they have the encryption key.
5. Upload a file: browser encrypts it with AES-GCM, then sends encrypted bytes to Pinata; CID is saved in the contract.
6. Grant/revoke access to a wallet; test verification and identity revocation.

## Encryption model
- Profile JSON and uploaded document are encrypted in the browser using Web Crypto AES-GCM.
- The generated 256-bit key is exported as a hex string for the demo and shown to the user to save securely.
- The contract stores an encrypted profile string, not plaintext personal data.
- **Important limitation:** sharing contract access does not share the AES key. Share the key securely out-of-band with the intended recipient. Do not store the key on-chain or in public IPFS.
- For a production design, use envelope encryption / recipient-specific public-key wrapping or an audited key-management service.

## Pinata
Pinata upload uses `POST https://api.pinata.cloud/pinning/pinFileToIPFS` with bearer JWT.
- The uploaded document is encrypted before it leaves the browser.
- A CID is public content-addressed metadata; encrypted content is still accessible to anyone who knows the CID.
- Use a dedicated demo JWT with limited permissions and revoke it after the project.
- You can test the DApp without Pinata by creating an identity with profile data only.

## Project structure
```
IdentityChain_DApp/
├── contracts/IdentityChain.sol
├── src/
│   ├── App.jsx
│   ├── main.jsx
│   ├── styles.css
│   ├── contract.js
│   └── crypto.js
├── index.html
├── package.json
├── vite.config.js
├── .env.example
└── README.md
```
