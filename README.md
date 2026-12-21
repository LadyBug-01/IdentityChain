# IdentityChain — Advanced DApp (V2)

Plateforme de gestion décentralisée des identités professionnelles : React/Vite, Solidity, MetaMask, zkSync Era Testnet (Chain ID **312**) et IPFS/Pinata.

## Nouveautés de cette version

- Navigation multi-pages : Vue générale, Registre, Création, Contrôle d'accès, Gouvernance des rôles, Journal & audit, Paramètres.
- Interface différente selon le rôle :
  - **ADMIN** : vue globale du registre, liste des identités créées par tous les wallets, gestion des rôles et révocation.
  - **HR** : création d'identités et accès limité aux identités créées par son propre wallet (contrôle appliqué aussi par Solidity).
  - **EMPLOYEE** : espace personnel et lecture de sa propre identité.
  - **NONE** : écran d'accès restreint, aucun module métier.
- Tableau de bord avec indicateurs et actions rapides.
- Thème clair/sombre avec mémorisation du choix.
- Navigation responsive avec menu mobile.
- Retrait du lien « Explorer le testnet » de l'interface.
- Contrat amélioré : conserve le créateur de chaque identité, maintient un registre énumérable pour afficher les identités et permet de consulter le nombre et l'adresse des employés.
- Chaîne configurée sur Chain ID 312.

## Important : nouveau contrat obligatoire

Le contrat de cette version ajoute `createdBy`, `employeeCount()`, `employeeAt()` et `getIdentityCreator()`. Il n'est donc **pas compatible avec l'adresse de l'ancien contrat**.

Il faut compiler et déployer le nouveau `contracts/IdentityChain.sol` dans Remix sur zkSync Era Testnet (Chain ID 312), puis utiliser la nouvelle adresse dans `VITE_CONTRACT_ADDRESS`. Les données de l'ancien contrat ne sont pas migrées automatiquement.

## 1. Prérequis

- Node.js 20 ou plus récent
- npm
- MetaMask
- ETH de test sur zkSync Era Testnet
- Compte Pinata si tu actives l'upload IPFS

## 2. Déployer le smart contract avec Remix

1. Ouvrir https://remix.ethereum.org.
2. Créer/importer `contracts/IdentityChain.sol`.
3. Compiler avec Solidity `0.8.24` ou une version compatible `0.8.x`.
4. Dans MetaMask, sélectionner **zkSync Era Testnet**, Chain ID **312**.
5. Dans Remix, sélectionner `Injected Provider - MetaMask`.
6. Déployer `IdentityChain` et confirmer la transaction.
7. Copier l'adresse du nouveau contrat.

Le wallet déployeur devient ADMIN automatiquement.

## 3. Installer et lancer localement

Dans le dossier du projet :

```bash
npm install
```

Créer `.env` à partir de `.env.example` :

```env
VITE_CONTRACT_ADDRESS=0xADRESSE_DU_NOUVEAU_CONTRAT
VITE_IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/
```

Puis :

```bash
npm run dev
```

Ouvrir l'URL locale affichée par Vite.

## 4. Ordre de configuration conseillé

1. Connecter le wallet ADMIN (celui qui a déployé le contrat).
2. Ouvrir « Gouvernance des rôles » et attribuer `HR` à un deuxième wallet.
3. Connecter le wallet RH et créer une identité en indiquant le wallet de l'employé.
4. Le smart contract attribue automatiquement `EMPLOYEE` au bénéficiaire si son rôle était `NONE`.
5. Connecter le wallet employé pour ouvrir son espace personnel.
6. Connecter un wallet sans rôle : il doit uniquement voir l'écran restreint.
7. Reconnecter ADMIN : le registre global montre les identités, leurs propriétaires et le wallet créateur. Le filtre HR permet de visualiser les catégories de comptes.

## 5. GitHub et Vercel

Pousser le dossier du projet sur GitHub, puis importer le dépôt dans Vercel.

Paramètres Vercel :
- Framework : Vite
- Build command : `npm run build`
- Output directory : `dist`
- Install command : `npm install`

Ajouter en variables d'environnement Vercel :
- `VITE_CONTRACT_ADDRESS` = adresse du nouveau contrat
- `VITE_IPFS_GATEWAY` = `https://gateway.pinata.cloud/ipfs/`
- `PINATA_JWT` = JWT Pinata (server-only secret, **sans** préfixe `VITE_`)

Après modification d'une variable, relancer un déploiement.

## 6. Pinata et sécurité

Le chiffrement AES-GCM des fichiers est effectué dans le navigateur avant l'upload. L'upload passe par la fonction serverless `api/pinata-upload.js`. Configure `PINATA_JWT` dans les variables d'environnement Vercel comme secret serveur (sans préfixe `VITE_`). Le JWT n'est donc pas livré au navigateur. La fonction limite les fichiers chiffrés à 10 MB. En local, l'API serverless Vercel n'est pas fournie par `vite dev` seul : l'upload IPFS doit être testé après déploiement Vercel ou via Vercel CLI.

La clé AES générée pour le profil et celle du document doivent être sauvegardées hors ligne. La blockchain ne peut pas les récupérer. Un CID IPFS n'est pas un contrôle d'accès : seuls les fichiers chiffrés doivent être envoyés.

## 7. Limites et remarques

- Les données de profil sont chiffrées côté client ; les métadonnées publiques (adresses, dates, rôles, CID, hash) restent observables sur la blockchain.
- Les identités sont listées via un tableau d'adresses maintenu par le contrat. Pour une très grande entreprise, utiliser un indexeur dédié plutôt que parcourir le registre depuis le navigateur.
- Le journal affiché est un résumé des identités du registre, pas un explorateur complet de toutes les transactions.
- Le contrôle d'accès du frontend améliore l'interface, mais les permissions réelles doivent toujours être imposées par Solidity.
- Le contrat doit faire l'objet de tests et d'un audit avant toute utilisation réelle.

## V4 – role-based identity lifecycle updates
- The personal “My permissions” screen is removed from the navigation.
- Employee/HR/Admin identity numbers are assigned sequentially by the contract (`EMP-000001`, `RH-000001`, `ADM-000001`). The number is stored in the on-chain identity record and shown in the registry.
- HR can create employee identities only; Admin can create employee, HR and Admin identity records.
- Revoking an identity also sets its wallet role to `NONE`, so the app displays the restricted/guest state and the contract rejects future identity reads.
- Owner self-update and staff update functions are included in the contract. The owner update path is intended for limited profile fields in the frontend; never let the employee edit the encrypted profile wholesale without a client-side field whitelist.

**Deploy note:** this is a new contract ABI and storage layout. Deploy the V4 Solidity contract in Remix on zkSync Era Testnet (chain ID 312), then update `VITE_CONTRACT_ADDRESS`. Existing V3 identities are not migrated. Solidity and frontend build should be validated in Remix and locally before demo/production.


## Modèle de chiffrement unifié (version 4.1)

- Chaque identité utilise une clé de données AES-256-GCM unique pour chiffrer le profil et tous les documents associés.
- La clé de données est remise à l'employé à la création et doit être conservée hors ligne. L'employé l'utilise dans son espace personnel pour déchiffrer/modifier son profil et télécharger/remplacer ses documents Pinata.
- La même clé de données est enveloppée (AES-256-GCM key wrapping) par la clé maître ADMIN. L'enveloppe chiffrée est incluse dans le champ `encryptedProfile` déjà existant du contrat. L'ADMIN saisit sa clé maître pour récupérer la clé de chaque employé et consulter son profil et ses documents.
- La clé maître n'est ni stockée dans le navigateur, ni envoyée à Vercel, au contrat ou à Pinata. L'ADMIN doit générer une clé aléatoire de 32 octets et la sauvegarder hors ligne. Perdre cette clé empêche la récupération administrative. Ne jamais réutiliser une clé maître compromise.
- La création par RH nécessite la clé maître de l'organisation pour créer l'enveloppe de récupération. La communiquer au RH élargit donc sa capacité de récupération : idéalement, faire créer les identités par ADMIN ou intégrer une approbation ADMIN séparée.
- Les anciennes identités (format précédent) n'ont pas d'enveloppe ADMIN et les documents ont souvent une clé distincte. Elles ne sont pas migrées automatiquement : l'employé doit fournir ses anciennes clés, puis l'ADMIN doit recréer/envelopper la clé unifiée avant de remplacer les données.

### Configuration Vercel / Pinata

Configurer `PINATA_JWT` comme variable serveur Vercel (Production/Preview selon besoin), sans préfixe `VITE_`. L'endpoint `api/pinata-upload.js` lit maintenant `process.env.PINATA_JWT`. Conserver `VITE_CONTRACT_ADDRESS` et `VITE_IPFS_GATEWAY` comme variables publiques.
