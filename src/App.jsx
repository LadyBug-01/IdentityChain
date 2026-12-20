import React, { useEffect, useState } from 'react';
import { ShieldCheck, Fingerprint, Blocks, LockKeyhole, Wallet, UserRound, Users, FileUp, CheckCircle2, KeyRound, Plus, RefreshCw, Eye, EyeOff, ExternalLink, ShieldAlert, Copy, LogOut } from 'lucide-react';
import { connectWallet, getContract, ensureNetwork, NETWORK } from './contract';
import { encryptText, decryptText, sha256Hex, encryptFile, uploadPinata } from './crypto';

const roles = ['NONE', 'EMPLOYEE', 'HR', 'ADMIN'];
const short = (s) => s ? `${s.slice(0, 6)}…${s.slice(-4)}` : '—';
const date = (v) => v ? new Date(Number(v) * 1000).toLocaleString() : '—';
const explorer = (addr) => `https://sepolia.explorer.zksync.io/address/${addr}`;
const initial = { fullName: '', email: '', employeeCode: '', department: '', jobTitle: '', phone: '' };

function App() {
  const [wallet, setWallet] = useState(null);
  const [contract, setContract] = useState(null);
  const [role, setRole] = useState('NONE');
  const [identity, setIdentity] = useState(null);
  const [lookup, setLookup] = useState('');
  const [form, setForm] = useState(initial);
  const [keyHex, setKeyHex] = useState('');
  const [revealKey, setRevealKey] = useState(false);
  const [decryptKey, setDecryptKey] = useState('');
  const [decoded, setDecoded] = useState('');
  const [doc, setDoc] = useState(null);
  const [docCID, setDocCID] = useState('');
  const [docKey, setDocKey] = useState('');
  const [accessWallet, setAccessWallet] = useState('');
  const [roleWallet, setRoleWallet] = useState('');
  const [roleValue, setRoleValue] = useState('HR');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: 'info', text: 'Connectez MetaMask pour commencer.' });
  const [verifyHash, setVerifyHash] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);

  const tell = (type, text) => setNotice({ type, text });
  const run = async (fn) => {
    setBusy(true); tell('info', 'Transaction / opération en cours…');
    try { await fn(); tell('success', 'Opération terminée avec succès.'); }
    catch (e) { tell('error', e?.shortMessage || e?.reason || e?.message || 'Erreur inconnue'); }
    finally { setBusy(false); }
  };

  function clearPrivateUi() {
    setIdentity(null); setLookup(''); setForm({ ...initial }); setKeyHex(''); setRevealKey(false);
    setDecryptKey(''); setDecoded(''); setDoc(null); setDocCID(''); setDocKey('');
    setAccessWallet(''); setRoleWallet(''); setRoleValue('HR'); setVerifyHash(''); setVerifyResult(null);
  }

  async function connect() {
    clearPrivateUi();
    await run(async () => {
      const w = await connectWallet(); await ensureNetwork();
      const c = await getContract(w.signer);
      setWallet(w); setContract(c);
      const r = Number(await c.roles(w.address)); setRole(roles[r] || 'NONE');
      await loadIdentity(c, w.address);
    });
  }

  async function loadIdentity(c = contract, address = wallet?.address) {
    if (!c || !address) return;
    const id = await c.identityIdOf(address);
    if (id.toString() === '0') { setIdentity(null); setForm({ ...initial }); setDecoded(''); setKeyHex(''); setVerifyHash(''); setVerifyResult(null); return; }
    const item = await c.getIdentity(address);
    setIdentity(item);
    setVerifyHash(item.contentHash);
  }

  async function createOrUpdate() {
    if (!contract || !wallet) return;
    const profile = JSON.stringify({ ...form, wallet: identity ? wallet.address : lookup.trim(), schema: 'IdentityChain-1.0' });
    const encrypted = await encryptText(profile);
    const hash = `0x${await sha256Hex(profile)}`;
    setKeyHex(encrypted.keyHex);
    if (identity) {
      const tx = await contract.updateIdentity(encrypted.payload, docCID || identity.documentCID, hash); await tx.wait();
    } else {
      const employee = lookup.trim();
      if (!employee) throw new Error('Entrez le wallet de l’employé à enregistrer.');
      const tx = await contract.createIdentity(employee, encrypted.payload, docCID, hash); await tx.wait();
      if (employee.toLowerCase() === wallet.address.toLowerCase()) await loadIdentity();
    }
  }

  async function uploadDocument() {
    if (!doc) throw new Error('Choisissez un fichier.');
    const encrypted = await encryptFile(doc);
    const cid = await uploadPinata(encrypted.blob, `${doc.name}.encrypted`);
    setDocCID(cid); setDocKey(encrypted.keyHex);
    tell('success', `Fichier chiffré envoyé sur IPFS. CID : ${cid}`);
  }

  async function readIdentity() {
    if (!contract || !wallet || !lookup.trim()) throw new Error('Adresse wallet à consulter requise.');
    const item = await contract.getIdentity(lookup.trim());
    setIdentity(item); setVerifyHash(item.contentHash);
  }

  async function decryptProfile() {
    if (!identity || !decryptKey) throw new Error('Collez la clé de déchiffrement.');
    const plaintext = await decryptText(identity.encryptedProfile, decryptKey.trim());
    setDecoded(plaintext);
    const parsed = JSON.parse(plaintext);
    setForm({ ...initial, ...parsed });
  }

  async function verify() {
    if (!identity || !verifyHash) throw new Error('Aucune identité chargée.');
    const result = await contract.verifyIdentity(identity.owner, verifyHash);
    setVerifyResult(result);
  }

  async function changeRole() {
    const tx = await contract.setRole(roleWallet, roles.indexOf(roleValue)); await tx.wait();
    if (roleWallet.toLowerCase() === wallet.address.toLowerCase()) setRole(roleValue);
  }

  async function access(grant) {
    const tx = await (grant ? contract.grantAccess(accessWallet) : contract.revokeAccess(accessWallet)); await tx.wait();
  }

  useEffect(() => {
    if (!window.ethereum) return;
    const changed = () => { setWallet(null); setContract(null); setRole('NONE'); clearPrivateUi(); tell('info', 'Compte ou réseau changé : session et données locales effacées. Reconnectez le wallet.'); };
    window.ethereum.on('accountsChanged', changed);
    window.ethereum.on('chainChanged', changed);
    return () => { window.ethereum.removeListener('accountsChanged', changed); window.ethereum.removeListener('chainChanged', changed); };
  }, []);

  const isHR = role === 'HR' || role === 'ADMIN';
  const isOwner = identity && wallet && identity.owner.toLowerCase() === wallet.address.toLowerCase();

  return <div className="app-shell">
    <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><Fingerprint size={25}/></div><div><b>Identity<span>Chain</span></b><small>DECENTRALIZED EMPLOYEE IDENTITY</small></div></div>
      <div className="top-actions"><span className="network"><span className="dot"/> zkSync Era Sepolia</span>
        {wallet ? <button className="wallet-btn connected" onClick={() => { setWallet(null); setContract(null); setRole('NONE'); clearPrivateUi(); tell('info', 'Wallet déconnecté localement.'); }}><Wallet size={16}/>{short(wallet.address)} <LogOut size={14}/></button> : <button className="wallet-btn" onClick={connect}><Wallet size={17}/> Connect MetaMask</button>}
      </div>
    </header>
    <main>
      <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><span/> WEB3 · TRUST · PRIVACY</div>
          <h1>Identity, secured.<br/><em>By design.</em></h1>
          <p>Une identité professionnelle vérifiable, chiffrée et contrôlée par son propriétaire — sans dépendre d’une base centralisée.</p>
          <div className="hero-buttons"><button className="primary" onClick={connect}><Wallet size={17}/> {wallet ? 'Actualiser le compte' : 'Connecter mon wallet'}</button><a className="text-link" href="https://sepolia.explorer.zksync.io" target="_blank" rel="noreferrer">Explorer le testnet <ExternalLink size={14}/></a></div>
        </div>
        <div className="hero-visual"><div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="core"><Fingerprint size={68}/><span>IDENTITY<br/>VERIFIED</span></div><div className="float-card card-top"><ShieldCheck size={18}/><span>Encrypted<br/><b>AES-256-GCM</b></span></div><div className="float-card card-bottom"><Blocks size={18}/><span>Immutable<br/><b>zkSync Era</b></span></div><div className="spark spark1"/><div className="spark spark2"/></div>
      </section>
      <div className="status-line"><div className={`notice ${notice.type}`}><span className="notice-dot"/>{notice.text}</div>{busy && <RefreshCw className="spin" size={16}/>}</div>
      <section className="metrics">
        <div className="metric"><div className="metric-icon"><Fingerprint/></div><div><small>IDENTITÉ CHARGÉE</small><b>{identity ? `#${identity.id}` : '—'}</b></div></div>
        <div className="metric"><div className="metric-icon"><UserRound/></div><div><small>RÔLE DU WALLET</small><b>{role}</b></div></div>
        <div className="metric"><div className="metric-icon"><LockKeyhole/></div><div><small>STATUT ON-CHAIN</small><b>{identity ? (identity.active ? 'Active' : 'Révoquée') : 'Non enregistrée'}</b></div></div>
      </section>

      <div className="section-heading"><div><div className="eyebrow">IDENTITY WORKSPACE</div><h2>Gestion des identités</h2></div><span className="section-tag"><span className="dot"/> Contract connecté si wallet actif</span></div>
      {!wallet ? <section className="panel restricted-panel"><div className="panel-icon blue"><Wallet/></div><h3>Workspace verrouillé</h3><p>Connectez MetaMask pour vérifier votre rôle. Les outils d'identité restent masqués avant authentification du wallet.</p><button className="primary" onClick={connect}><Wallet size={16}/> Connecter MetaMask</button></section> : role === 'NONE' ? <section className="panel restricted-panel"><div className="panel-icon amber"><ShieldAlert/></div><h3>Compte non enregistré</h3><p>Aucune identité ni rôle autorisé n’est associé à ce wallet. Les formulaires de création, les documents et les fonctions d’administration sont masqués.</p><p>Contactez le service RH de votre organisation pour demander l’enregistrement de votre identité.</p><button className="secondary" onClick={connect}><RefreshCw size={16}/> Actualiser les droits</button></section> : role === 'EMPLOYEE' ? <section className="panel restricted-panel employee-panel"><div className="panel-icon green"><UserRound/></div><h3>Espace employé</h3><p>Vous êtes connecté en tant qu’employé. L’interface ne propose que les fonctions liées à votre propre identité.</p><div className="record"><div><small>Wallet propriétaire</small><b>{short(wallet.address)}</b></div><div><small>Identité</small><b>{identity ? `#${identity.id}` : 'Aucune identité trouvée'}</b></div><div><small>Statut</small><b>{identity ? (identity.active ? 'Active' : 'Révoquée') : 'Non enregistrée'}</b></div></div>{identity && <><label>Clé AES de votre profil<input value={decryptKey} onChange={e=>setDecryptKey(e.target.value)} placeholder="Clé de déchiffrement"/></label><button className="secondary full-btn" disabled={busy} onClick={()=>run(decryptProfile)}><KeyRound size={16}/> Déchiffrer mon profil</button>{decoded && <pre className="decoded">{decoded}</pre>}<label>Hash enregistré<input value={verifyHash} onChange={e=>setVerifyHash(e.target.value)}/></label><button className="secondary full-btn" disabled={busy} onClick={()=>run(verify)}><CheckCircle2 size={16}/> Vérifier mon identité</button>{verifyResult !== null && <div className={`verify ${verifyResult?'ok':'bad'}`}>{verifyResult?'Hash concordant et identité active':'Hash non concordant ou identité révoquée'}</div>}</>}</section> : <div className="workspace">
        <section className="panel wide">
          <div className="panel-head"><div className="panel-icon blue"><UserRound/></div><div><h3>{identity && isOwner ? 'Mon profil chiffré' : 'Créer une identité employé'}</h3><p>Les données sont chiffrées dans le navigateur avant l’enregistrement.</p></div><span className="pill">AES-GCM</span></div>
          <div className="form-grid">
            <label>Nom complet<input value={form.fullName} onChange={e=>setForm({...form,fullName:e.target.value})} placeholder="Ex. Amine El Idrissi"/></label>
            <label>Email professionnel<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="nom@entreprise.ma"/></label>
            <label>Matricule<input value={form.employeeCode} onChange={e=>setForm({...form,employeeCode:e.target.value})} placeholder="EMP-2026-001"/></label>
            <label>Département<input value={form.department} onChange={e=>setForm({...form,department:e.target.value})} placeholder="IT / RH / Finance"/></label>
            <label>Poste<input value={form.jobTitle} onChange={e=>setForm({...form,jobTitle:e.target.value})} placeholder="Administrateur réseau"/></label>
            <label>Téléphone<input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} placeholder="+212 …"/></label>
          </div>
          {!identity && <label className="full-label">Wallet de l’employé<input value={lookup} onChange={e=>setLookup(e.target.value)} placeholder="0x… (adresse du bénéficiaire)"/></label>}
          <div className="panel-actions"><button className="primary" disabled={busy || !wallet || !isHR} onClick={()=>run(createOrUpdate)}><LockKeyhole size={16}/>{identity ? 'Mettre à jour mon identité' : 'Créer l’identité'}</button><span className="hint">{!isHR ? 'Création réservée au rôle HR / ADMIN.' : 'Le profil clair ne quitte pas votre navigateur.'}</span></div>
          {keyHex && <div className="keybox"><div><KeyRound size={17}/><b>Clé de chiffrement générée</b><small>Copiez-la et conservez-la hors ligne. Elle ne peut pas être récupérée par le contrat.</small></div><code>{revealKey ? keyHex : '•'.repeat(40)}</code><button className="icon-btn" onClick={()=>setRevealKey(!revealKey)}>{revealKey?<EyeOff/>:<Eye/>}</button><button className="icon-btn" onClick={()=>navigator.clipboard.writeText(keyHex)}><Copy/></button></div>}
        </section>

        <section className="panel">
          <div className="panel-head"><div className="panel-icon violet"><FileUp/></div><div><h3>Documents IPFS</h3><p>Chiffrement local puis Pinata</p></div></div>
          <label className="upload-zone"><FileUp size={24}/><b>{doc ? doc.name : 'Choisir un justificatif'}</b><small>PDF, image ou document — chiffré avant upload</small><input type="file" onChange={e=>setDoc(e.target.files?.[0]||null)}/></label>
          <button className="secondary full-btn" disabled={busy || !doc} onClick={()=>run(uploadDocument)}><FileUp size={16}/> Chiffrer & envoyer sur IPFS</button>
          {docCID && <div className="cid-box"><small>CID enregistré à la prochaine transaction</small><code>{docCID}</code><a target="_blank" rel="noreferrer" href={`${import.meta.env.VITE_IPFS_GATEWAY || 'https://gateway.pinata.cloud/ipfs/'}${docCID}`}>Voir sur gateway <ExternalLink size={13}/></a><small>Clé du document (à sauvegarder) : {docKey}</small></div>}
        </section>

        <section className="panel">
          <div className="panel-head"><div className="panel-icon green"><ShieldCheck/></div><div><h3>Vérification & lecture</h3><p>Consulter une identité autorisée</p></div></div>
          <label>Adresse du wallet<input value={lookup} onChange={e=>setLookup(e.target.value)} placeholder="0x…"/></label>
          <button className="secondary full-btn" disabled={busy || !wallet} onClick={()=>run(readIdentity)}><Eye size={16}/> Charger l’identité</button>
          {identity && <><div className="record"><div><small>ID</small><b>#{identity.id.toString()}</b></div><div><small>Propriétaire</small><b>{short(identity.owner)}</b></div><div><small>Créée</small><b>{date(identity.createdAt)}</b></div><div><small>Modifiée</small><b>{date(identity.updatedAt)}</b></div><div><small>Hash SHA-256</small><code>{identity.contentHash}</code></div><div><small>Document CID</small><code>{identity.documentCID || 'Aucun document'}</code></div></div>
          <label>Clé de déchiffrement du profil<input value={decryptKey} onChange={e=>setDecryptKey(e.target.value)} placeholder="Clé hex AES-256"/></label><button className="secondary full-btn" onClick={()=>run(decryptProfile)}><KeyRound size={16}/> Déchiffrer le profil</button>
          {decoded && <pre className="decoded">{decoded}</pre>}
          <label>Hash à vérifier<input value={verifyHash} onChange={e=>setVerifyHash(e.target.value)} placeholder="0x…"/></label><button className="secondary full-btn" onClick={()=>run(verify)}><CheckCircle2 size={16}/> Vérifier l’intégrité</button>
          {verifyResult !== null && <div className={`verify ${verifyResult?'ok':'bad'}`}>{verifyResult ? <CheckCircle2/>:<ShieldAlert/>}{verifyResult?'Hash concordant et identité active':'Hash non concordant ou identité révoquée'}</div>}</>}
        </section>

        <section className="panel">
          <div className="panel-head"><div className="panel-icon amber"><Users/></div><div><h3>Contrôle d’accès</h3><p>Autoriser ou révoquer un wallet</p></div></div>
          <label>Wallet à autoriser<input value={accessWallet} onChange={e=>setAccessWallet(e.target.value)} placeholder="0x…"/></label>
          <div className="two-buttons"><button className="primary" disabled={busy || !wallet || !isOwner} onClick={()=>run(()=>access(true))}><Plus size={15}/> Autoriser</button><button className="danger" disabled={busy || !wallet || !isOwner} onClick={()=>run(()=>access(false))}><ShieldAlert size={15}/> Révoquer</button></div>
          <div className="info-note"><LockKeyhole size={16}/> {isOwner ? "L’accès on-chain ne donne pas la clé AES." : "Chargez uniquement votre propre identité pour gérer les accès ; les droits sont validés par le contrat."} Le propriétaire doit partager la clé par un canal sûr.</div>
        </section>

        {role === 'ADMIN' && <section className="panel admin-panel">
          <div className="panel-head"><div className="panel-icon red"><ShieldAlert/></div><div><h3>Administration des rôles</h3><p>ADMIN peut attribuer HR, EMPLOYEE ou NONE</p></div><span className="pill red-pill">ADMIN</span></div>
          <label>Wallet cible<input value={roleWallet} onChange={e=>setRoleWallet(e.target.value)} placeholder="0x…"/></label><label>Rôle<select value={roleValue} onChange={e=>setRoleValue(e.target.value)}>{roles.map((r,i)=><option key={r} value={r} disabled={i===3}>{r}</option>)}</select></label>
          <button className="primary" disabled={busy || !roleWallet} onClick={()=>run(changeRole)}><Users size={16}/> Attribuer le rôle</button>
          <div className="two-buttons"><button className="secondary" onClick={()=>run(async()=>{const tx=await contract.setPaused(true);await tx.wait();})}>Pause du contrat</button><button className="secondary" onClick={()=>run(async()=>{const tx=await contract.setPaused(false);await tx.wait();})}>Reprendre</button></div>
        </section>}
      </div>}
      <section className="bottom-banner"><div className="banner-icon"><ShieldCheck size={28}/></div><div><b>Privacy-first identity infrastructure</b><p>Chiffrement côté client · Contrôle d’accès · Vérification d’intégrité · Stockage décentralisé</p></div><span>IDENTITYCHAIN v1.0</span></section>
    </main>
    <footer><span>© 2026 IdentityChain Mini Project · Blockchain Technology</span><span>Solidity · MetaMask · zkSync Era Sepolia · IPFS</span></footer>
  </div>;
}
export default App;
