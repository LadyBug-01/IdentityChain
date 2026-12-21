import { BrowserProvider, Contract } from 'ethers';
export const ABI = [
 'function admin() view returns (address)','function roles(address) view returns (uint8)',
 'function identityIdOf(address) view returns (uint256)','function nextIdentityId() view returns (uint256)',
 'function createIdentity(address,uint8,string,string,bytes32) returns (uint256)','function updateIdentity(string,string,bytes32)','function updateIdentityByStaff(address,string,string,bytes32)',
 'function grantAccess(address)','function revokeAccess(address)','function revokeIdentity(address)','function restoreIdentity(address)',
 'function getIdentity(address) view returns (tuple(uint256 id,address owner,address createdBy,string employeeCode,string encryptedProfile,string documentCID,bytes32 contentHash,uint64 createdAt,uint64 updatedAt,bool active))',
 'function verifyIdentity(address,bytes32) view returns (bool)','function setRole(address,uint8)','function setPaused(bool)','function paused() view returns (bool)',
 'function nextEmployeeNumber() view returns (uint256)','function nextHRNumber() view returns (uint256)','function nextAdminNumber() view returns (uint256)','function employeeCount() view returns (uint256)','function employeeAt(uint256) view returns (address)','function getIdentityCreator(address) view returns (address)','function accountCount() view returns (uint256)','function accountAt(uint256) view returns (address)',
 'event RoleChanged(address indexed account,uint8 role)','event IdentityCreated(uint256 indexed id,address indexed owner,address indexed createdBy,bytes32 contentHash)',
 'event IdentityUpdated(uint256 indexed id,address indexed owner,bytes32 contentHash)','event IdentityRevoked(uint256 indexed id,address indexed owner)','event AccessChanged(address indexed owner,address indexed viewer,bool granted)'
];
export const NETWORK = { chainId:312, chainName:'zkSync Era Testnet', rpcUrls:['https://rpc.zksync-era-testnet.zksync.dev'], nativeCurrency:{name:'Ether',symbol:'ETH',decimals:18}, blockExplorerUrls:['https://block-explorer.zksync-era-testnet.zksync.dev'] };
export async function connectWallet(){ if(!window.ethereum) throw new Error('MetaMask n’est pas détecté.'); const provider=new BrowserProvider(window.ethereum); await provider.send('eth_requestAccounts',[]); const signer=await provider.getSigner(); return {provider,signer,address:await signer.getAddress()}; }
export async function getContract(signerOrProvider){ const address=import.meta.env.VITE_CONTRACT_ADDRESS; if(!address||!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new Error('Configurez une adresse de contrat valide dans VITE_CONTRACT_ADDRESS.'); return new Contract(address,ABI,signerOrProvider); }
export async function ensureNetwork(){ const id=Number(await window.ethereum.request({method:'eth_chainId'})); if(id===312)return; try{await window.ethereum.request({method:'wallet_switchEthereumChain',params:[{chainId:'0x138'}]});}catch(e){if(e.code!==4902)throw e; await window.ethereum.request({method:'wallet_addEthereumChain',params:[NETWORK]});} }
