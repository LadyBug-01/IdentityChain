import { BrowserProvider, Contract } from 'ethers';

export const ABI = [
  'function admin() view returns (address)',
  'function roles(address) view returns (uint8)',
  'function identityIdOf(address) view returns (uint256)',
  'function nextIdentityId() view returns (uint256)',
  'function createIdentity(address,string,string,bytes32) returns (uint256)',
  'function updateIdentity(string,string,bytes32)',
  'function grantAccess(address)',
  'function revokeAccess(address)',
  'function revokeIdentity(address)',
  'function getIdentity(address) view returns (tuple(uint256 id,address owner,string encryptedProfile,string documentCID,bytes32 contentHash,uint64 createdAt,uint64 updatedAt,bool active))',
  'function verifyIdentity(address,bytes32) view returns (bool)',
  'function setRole(address,uint8)',
  'function setPaused(bool)',
  'function paused() view returns (bool)'
];

export const NETWORK = {
  chainId: 312,
  chainName: 'zkSync Era Sepolia',
  rpcUrls: ['https://rpc.zksync-era-testnet.zksync.dev'],
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  blockExplorerUrls: ['https://block-explorer.zksync-era-testnet.zksync.dev']
};

export async function connectWallet() {
  if (!window.ethereum) throw new Error('MetaMask n’est pas détecté. Installez MetaMask.');
  const provider = new BrowserProvider(window.ethereum);
  await provider.send('eth_requestAccounts', []);
  const signer = await provider.getSigner();
  return { provider, signer, address: await signer.getAddress() };
}

export async function getContract(signerOrProvider) {
  const address = import.meta.env.VITE_CONTRACT_ADDRESS;
  if (!address || !address.startsWith('0x')) throw new Error('Configurez VITE_CONTRACT_ADDRESS dans .env.');
  return new Contract(address, ABI, signerOrProvider);
}

export async function ensureNetwork() {
  const chainId = Number((await window.ethereum.request({ method: 'eth_chainId' })));
  if (chainId === NETWORK.chainId) return;
  try {
    await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x138' }] });
  } catch (e) {
    if (e.code !== 4902) throw e;
    await window.ethereum.request({ method: 'wallet_addEthereumChain', params: [NETWORK] });
  }
}
