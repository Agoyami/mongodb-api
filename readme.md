# MongoDB REST API

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)

> **⚠️ Version 0.1.0-WIP** : Cette version est en cours de développement. Ne pas utiliser en production sans audit de sécurité complet.

API REST complète pour MongoDB avec authentification JWT, chiffrement hybride optionnel (RSA+AES), validation stricte des requêtes, et gestion avancée des opérations CRUD, index et agrégations.

## 🚀 Fonctionnalités

- ✅ **Authentification JWT** : Tokens utilisateur et admin avec expiration configurable
- 🔐 **Chiffrement hybride RSA+AES-256-GCM** : Protection des données sensibles en transit
- 🛡️ **Validation stricte** : Protection contre les injections d'opérateurs MongoDB
- 📊 **Opérations complètes** : CRUD, agrégations, bulk operations, recherche textuelle
- 🔍 **Index avancés** : Création, suppression, index uniques et textuels
- ⚡ **Pagination performante** : Gestion efficace des grandes collections
- 🎯 **Rate limiting** : Protection contre les abus (100 req/15min par défaut)
- 📝 **Logs structurés** : Monitoring et debugging facilités

---

## 📋 Table des matières

- [Installation](#-installation)
- [Configuration](#️-configuration)
- [Démarrage rapide](#-démarrage-rapide)
- [Authentification](#-authentification)
- [API Reference](#-api-reference)
  - [Routes Admin](#routes-dadministration)
  - [Gestion des documents](#gestion-des-documents)
  - [Requêtes et recherches](#requêtes-et-recherches)
  - [Agrégations](#agrégations)
  - [Gestion des index](#gestion-des-index)
- [Chiffrement](#-chiffrement)
- [Gestion des erreurs](#️-gestion-des-erreurs)
- [Tests](#-tests)
- [Sécurité](#-sécurité)
- [Contribution](#-contribution)
- [Licence](#-licence)

---

## 🔧 Installation

### Prérequis

- **Node.js** ≥ 22.0.0
- **MongoDB** ≥ 6.0.0
- **npm** ou **yarn**

### Installation des dépendances

```bash
# Cloner le dépôt
git clone https://github.com/agoyami/mongodb-api.git
cd mongodb-api

# Installer les dépendances
npm install

# Copier le fichier d'exemple de configuration
cp .env.example .env

# Éditer .env avec vos valeurs
nano .env
```

---

## ⚙️ Configuration

### Variables d'environnement

Créez un fichier `.env` à la racine du projet :

```bash
# 🗄️ Base de données
MONGO_URI=mongodb://localhost:27017

# 🔐 Authentification JWT
JWT_SECRET=your-super-secret-jwt-key-min-32-chars-CHANGE-THIS
JWT_ADMIN_SECRET=your-admin-jwt-key-min-32-chars-CHANGE-THIS

# 👤 Compte administrateur
ADMIN_PASSWORD=your-secure-admin-password
OWNER_KEY=your-secure-owner-key

# 🔒 Chiffrement (optionnel)
CRYPTO_KEY=a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2
ENABLE_ENCRYPTION=true
SENSITIVE_COLLECTIONS=server_info,users,financial_data

# 🌐 Serveur
PORT=3000
HOST=0.0.0.0
NODE_ENV=development

# 🛡️ Protection
protectDB=admin,local,config
```

> ⚠️ **Important** : Générez des secrets forts pour `JWT_SECRET`, `JWT_ADMIN_SECRET`, `ADMIN_PASSWORD` et `OWNER_KEY`. Ne jamais commiter le fichier `.env` !

### Générer des secrets sécurisés

```bash
# Générer un secret JWT (32 bytes minimum recommandé)
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# Générer une clé de chiffrement AES-256 (32 bytes)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 🚀 Démarrage rapide

```bash
# Développement avec auto-reload
npm run dev

# Production
npm run build
npm start

# Tests
npm test
npm run test:simple
```

L'API sera accessible sur `http://localhost:3000`

### Vérification de santé

```bash
curl http://localhost:3000/health
```

**Réponse :**
```json
{
  "status": "ok",
  "timestamp": "2025-01-23T10:30:00.000Z",
  "service": "api-mongo"
}
```

---

## 🔑 Authentification

Toutes les routes (sauf `/health`) nécessitent un token JWT dans l'en-tête :

```http
Authorization: Bearer <votre_token>
```

### 1. Obtenir un token utilisateur

```bash
curl -X POST http://localhost:3000/auth/token \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "my-app",
    "permissions": ["read", "write"]
  }'
```

**Réponse :**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### 2. Obtenir un token administrateur

```bash
curl -X POST http://localhost:3000/auth/admin/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "your_admin_password",
    "ownerKey": "your_owner_key"
  }'
```

**Durée de validité :**
- Token utilisateur : **1 heure**
- Token admin : **4 heures**

---

## 📚 API Reference

**URL de base :** `http://localhost:3000`

### Routes d'administration

> 🔒 **Authentification admin requise**

#### `GET /admin/databases`
Liste toutes les bases de données.

**Exemple :**
```bash
curl http://localhost:3000/admin/databases \
  -H "Authorization: Bearer <admin_token>"
```

**Réponse :**
```json
{
  "databases": [
    {
      "name": "test",
      "sizeOnDisk": 83886080,
      "empty": false
    }
  ]
}
```

#### `GET /admin/info`
Informations du serveur MongoDB.

**Réponse :**
```json
{
  "version": "8.0.11",
  "gitVersion": "bed99f699da6cb2b74262aa6d473446c41476643",
  "bits": 64,
  "debug": false
}
```

---

### Gestion des documents

#### `POST /api/:db/:collection`
Insérer un document.

**Paramètres URL :**
- `db` : Nom de la base (alphanumérique)
- `collection` : Nom de la collection (alphanumérique)

**Corps :**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "age": 30
}
```

**Réponse :**
```json
{
  "message": "Document inserted",
  "insertedId": "507f1f77bcf86cd799439011"
}
```

#### `POST /api/:db/:collection/many`
Insérer plusieurs documents.

**Corps :**
```json
[
  { "name": "Alice", "age": 25 },
  { "name": "Bob", "age": 28 }
]
```

**Réponse :**
```json
{
  "message": "2 documents inserted",
  "insertedCount": 2,
  "insertedIds": {
    "0": "...",
    "1": "..."
  }
}
```

#### `GET /api/:db/:collection/:id`
Récupérer un document par ID.

**Query params (optionnels) :**
- `projection` : Projection JSON (ex: `{"name":1,"email":1}`)

**Exemple :**
```bash
curl "http://localhost:3000/api/test/users/507f1f77bcf86cd799439011?projection={\"name\":1}" \
  -H "Authorization: Bearer <token>"
```

#### `PUT /api/:db/:collection/:id`
Mettre à jour un document.

**Corps :**
```json
{
  "$set": {
    "age": 31,
    "updated": true
  }
}
```

#### `DELETE /api/:db/:collection/:id`
Supprimer un document.

**Réponse :**
```json
{
  "message": "Document deleted successfully",
  "deletedCount": 1
}
```

#### `DELETE /api/:db/:collection`
Supprimer plusieurs documents.

**Query params :**
- `filter` : Filtre JSON (requis)

**Exemple :**
```bash
curl -X DELETE "http://localhost:3000/api/test/users?filter={\"status\":\"inactive\"}" \
  -H "Authorization: Bearer <token>"
```

---

### Requêtes et recherches

#### `GET /api/:db/:collection`
Rechercher avec filtres, tri et pagination.

**Query params :**
- `filter` : Filtre JSON (défaut: `{}`)
- `projection` : Projection JSON
- `sort` : Tri JSON (ex: `{"timestamp":-1}`)
- `page` : Numéro de page (défaut: 1)
- `pageSize` : Taille de page (défaut: 10, max: 100)

**Exemple :**
```bash
curl "http://localhost:3000/api/test/users?filter={\"age\":{\"$gte\":25}}&sort={\"age\":1}&pageSize=20" \
  -H "Authorization: Bearer <token>"
```

**Réponse :**
```json
{
  "data": [
    {
      "_id": "...",
      "name": "Alice",
      "age": 25
    }
  ],
  "pagination": {
    "totalDocuments": 150,
    "totalPages": 8,
    "currentPage": 1,
    "pageSize": 20,
    "hasNextPage": true,
    "hasPrevPage": false
  }
}
```

#### `GET /api/:db/:collection/count`
Compter les documents.

**Query params :**
- `filter` : Filtre JSON (optionnel)

**Exemple :**
```bash
curl "http://localhost:3000/api/test/users/count?filter={\"status\":\"active\"}" \
  -H "Authorization: Bearer <token>"
```

**Réponse :**
```json
{
  "count": 42
}
```

#### `GET /api/:db/:collection/distinct`
Valeurs distinctes d'un champ.

**Query params :**
- `field` : Nom du champ (requis)
- `query` : Filtre JSON (optionnel)

**Exemple :**
```bash
curl "http://localhost:3000/api/test/users/distinct?field=role" \
  -H "Authorization: Bearer <token>"
```

**Réponse :**
```json
{
  "values": ["admin", "user", "moderator"]
}
```

---

### Agrégations

#### `POST /api/:db/:collection/aggregate`
Pipeline d'agrégation MongoDB.

**Corps :**
```json
[
  { "$match": { "status": "active" } },
  { "$group": {
    "_id": "$role",
    "count": { "$sum": 1 },
    "avgAge": { "$avg": "$age" }
  }},
  { "$sort": { "count": -1 } }
]
```

**Réponse :**
```json
{
  "data": [
    {
      "_id": "user",
      "count": 150,
      "avgAge": 28.5
    },
    {
      "_id": "admin",
      "count": 5,
      "avgAge": 35.2
    }
  ]
}
```

---

### Gestion des index

#### `GET /api/:db/:collection/indexes`
Lister les index.

**Réponse :**
```json
{
  "database": "test",
  "collection": "users",
  "indexes": [
    {
      "v": 2,
      "key": { "_id": 1 },
      "name": "_id_"
    },
    {
      "v": 2,
      "key": { "email": 1 },
      "name": "email_1",
      "unique": true
    }
  ]
}
```

#### `POST /api/:db/:collection/indexes`
Créer un index.

**Corps :**
```json
{
  "field": { "email": 1 },
  "options": {
    "unique": true,
    "name": "unique_email",
    "background": true,
    "sparse": true
  }
}
```

**Options disponibles :**
- `unique` : Index unique
- `name` : Nom personnalisé
- `background` : Création en arrière-plan
- `sparse` : Index sparse (ignore les documents sans le champ)

**Réponse :**
```json
{
  "message": "Index created successfully",
  "indexName": "unique_email",
  "field": { "email": 1 },
  "options": { "unique": true, "sparse": true }
}
```

#### `DELETE /api/:db/:collection/indexes`
Supprimer un index.

**Corps :**
```json
{
  "name": "unique_email"
}
```

---

## 🔐 Chiffrement

### Activation du chiffrement hybride

Le chiffrement RSA+AES-256-GCM s'active automatiquement quand :

1. `ENABLE_ENCRYPTION=true`
2. Le nom de collection/DB est dans `SENSITIVE_COLLECTIONS`

**Configuration :**
```bash
ENABLE_ENCRYPTION=true
SENSITIVE_COLLECTIONS=users,payments,server_info
```

### Générer une paire de clés RSA (client)

```javascript
const crypto = require('crypto');

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: {
    type: 'pkcs8',
    format: 'pem',
    cipher: 'aes-256-cbc',
    passphrase: 'your-passphrase'
  }
});

console.log('Public Key:', publicKey);
console.log('Private Key:', privateKey);
```

### Utiliser le chiffrement

**1. Envoyer la clé publique dans les requêtes :**

```bash
# Nettoyer la clé publique (retirer headers PEM et newlines)
PUBLIC_KEY_CLEAN=$(echo "$PUBLIC_KEY" | sed 's/-----BEGIN PUBLIC KEY-----//g' | sed 's/-----END PUBLIC KEY-----//g' | tr -d '\n ')

curl http://localhost:3000/admin/info \
  -H "Authorization: Bearer <token>" \
  -H "X-Client-Public-Key: $PUBLIC_KEY_CLEAN"
```

**2. Réponse chiffrée (format hybride) :**

```json
{
  "type": "hybrid",
  "encryptedData": "ae2651c3bb31b74cc9bb...",
  "iv": "12bb99cb09057cd2acdd4c8d939094b8",
  "authTag": "f3543475c239a6273ae014870b61cdce",
  "encryptedKey": "88d353960ea8e0b2fc84c178..."
}
```

**3. Déchiffrer côté client :**

```javascript
const crypto = require('crypto');

function decryptHybrid(response, privateKey, passphrase) {
  // 1. Déchiffrer la clé AES avec RSA
  const aesKey = crypto.privateDecrypt(
    {
      key: privateKey,
      passphrase: passphrase,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING
    },
    Buffer.from(response.encryptedKey, 'hex')
  );
  
  // 2. Déchiffrer les données avec AES-256-GCM
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    aesKey,
    Buffer.from(response.iv, 'hex')
  );
  
  decipher.setAuthTag(Buffer.from(response.authTag, 'hex'));
  
  let decrypted = decipher.update(response.encryptedData, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  
  return JSON.parse(decrypted);
}

// Utilisation
const decryptedData = decryptHybrid(response, privateKey, 'your-passphrase');
console.log(decryptedData);
```

---

## ⚠️ Gestion des erreurs

### Codes HTTP

| Code | Description |
|------|-------------|
| 200  | Succès |
| 201  | Créé |
| 400  | Requête malformée / Validation échouée |
| 401  | Non authentifié |
| 403  | Accès interdit |
| 404  | Ressource introuvable |
| 409  | Conflit (ex: clé dupliquée) |
| 500  | Erreur serveur |

### Exemples d'erreurs

**Validation (400) :**
```json
{
  "error": "Validation Error",
  "details": [
    "\"db\" must be alphanumeric",
    "\"id\" must be a valid ObjectId"
  ]
}
```

**Clé dupliquée (409) :**
```json
{
  "error": "Duplicate key error",
  "details": {
    "message": "E11000 duplicate key error...",
    "keyPattern": { "email": 1 },
    "keyValue": { "email": "test@example.com" }
  }
}
```

**Token invalide (401) :**
```json
{
  "error": "Unauthorized",
  "message": "Invalid token"
}
```

---

## 🧪 Tests (en développement)

```bash
# Lancer tous les tests
npm test

# Tests simples (auth, encryption, CRUD)
npm run test:simple

# Tests avec couverture
npm run test:coverage
```

**Résultat attendu :**
```
✅ Admin Authentication Tests
✅ Encryption Middleware Tests  
✅ CRUD Operations
✅ Index Management
✅ Error Handling

✨ All tests passed successfully!
```

---

## 🛡️ Sécurité

### Bonnes pratiques

**✅ À faire :**
- Utiliser HTTPS en production
- Générer des secrets forts (≥64 caractères)
- Configurer le rate limiting selon vos besoins
- Activer le chiffrement pour les données sensibles
- Renouveler régulièrement les tokens admin
- Indexer les champs utilisés dans les filtres
- Limiter `pageSize` (max: 100)

**❌ À éviter :**
- Commiter `.env` ou secrets dans Git
- Utiliser les valeurs par défaut en production
- Exposer l'API directement sans reverse proxy
- Donner des permissions admin inutilement
- Créer des index sans `background: true` sur de grandes collections

### Protection contre les injections

L'API valide **tous** les opérateurs MongoDB et n'autorise que :

**Query operators autorisés :**
```
$eq, $ne, $gt, $gte, $lt, $lte, $in, $nin, $exists, $type, $regex
$and, $or, $not, $nor, $elemMatch, $size, $all
```

**Update operators autorisés :**
```
$set, $unset, $inc, $mul, $min, $max, $currentDate
$push, $pull, $addToSet, $pop
```

**Opérateurs dangereux bloqués :**
```
$where, $function, $accumulator, $expr (avec function)
```

---

## 📄 Licence

Ce projet est sous licence Apache 2.0. Voir le fichier [LICENSE](LICENSE) pour plus de détails.

```
Copyright 2025 agoyami

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

---

 ## Road Map
  - Ajouter des tests unitaires pour les fonctions principales
  - Améliorer la documentation des API
  - Ajouter des fonctionnalités de sécurité supplémentaires
  - Implémenter le handler des erreurs et documenter les erreurs vis à vis des erreurs MongoDB