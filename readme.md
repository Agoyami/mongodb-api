# Documentation API Complète - MongoDB REST API

## Vue d'ensemble

Cette API REST fournit une interface complète pour interagir avec MongoDB avec authentification, chiffrement optionnel des réponses sensibles, et opérations CRUD complètes incluant la gestion des index et les agrégations.

**URL de base :** `http://localhost:3000` (configurable via `API_URL`)

## Authentification

Toutes les routes nécessitent un token valide dans l'en-tête Authorization :
```
Authorization: Bearer <token>
```

### Génération de tokens

#### POST `/auth/token`
Génération de token pour l'accès aux API générales.

**Corps de la requête :**
```json
{
  "clientId": "test-client",
  "permissions": ["read", "write"]
}
```

**Réponse :**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### POST `/auth/admin/login`
Authentification administrateur pour accéder aux routes d'administration.

**Corps de la requête :**
```json
{
  "username": "admin",
  "password": "your_admin_password",
  "ownerKey": "your_owner_key"
}
```

**Réponse (non chiffrée) :**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Réponse (chiffrée si `admin_login_response` est dans SENSITIVE_COLLECTIONS) :**
```json
{
  "encrypted": {
    "encrypted": "encrypted_data_string",
    "iv": "initialization_vector",
    "authTag": "authentication_tag"
  }
}
```

## Routes d'administration

> **⚠️ Authentification admin requise :** Toutes les routes d'administration nécessitent un token admin.

### GET `/admin/databases`
Liste toutes les bases de données disponibles.

**Headers :**
```
Authorization: Bearer <admin_token>
```

**Réponse (non chiffrée) :**
```json
{
  "databases": [
    {
      "name": "test",
      "sizeOnDisk": 83886080,
      "empty": false
    },
    {
      "name": "production",
      "sizeOnDisk": 167772160,
      "empty": false
    }
  ]
}
```

**Réponse (chiffrée si `databases_list` est dans SENSITIVE_COLLECTIONS) :**
```json
{
  "encrypted": {
    "encrypted": "encrypted_data_string",
    "iv": "initialization_vector",
    "authTag": "authentication_tag"
  }
}
```

### GET `/admin/info`
Informations détaillées sur le serveur MongoDB.

**Headers :**
```
Authorization: Bearer <admin_token>
```

**Réponse (non chiffrée) :**
```json
{
  "version": "6.0.0",
  "gitVersion": "e61bf27c2f6a83fed36e5a13c008a32d563babe2",
  "sysInfo": "deprecated",
  "bits": 64,
  "debug": false
}
```

**Réponse (chiffrée si `server_info` est dans SENSITIVE_COLLECTIONS) :**
```json
{
  "encrypted": {
    "encrypted": "encrypted_data_string",
    "iv": "initialization_vector",
    "authTag": "authentication_tag"
  }
}
```

## API de données

> **⚠️ Authentification requise :** Les routes API nécessitent un token valide.

### Gestion des documents

#### POST `/api/:db/:collection`
Insérer un nouveau document dans une collection.

**Paramètres d'URL :**
- `db` : Nom de la base de données (alphanumérique)
- `collection` : Nom de la collection (alphanumérique)

**Corps de la requête :**
```json
{
  "name": "Test Document",
  "value": 123,
  "timestamp": "2025-01-01T00:00:00.000Z",
  "metadata": {
    "category": "test",
    "priority": 1
  }
}
```

**Réponse :**
```json
{
  "message": "Document inserted",
  "insertedId": "507f1f77bcf86cd799439011"
}
```

#### POST `/api/:db/:collection/many`
Insérer plusieurs documents en une seule opération.

**Corps de la requête :**
```json
[
  {
    "item": "A",
    "value": 10,
    "category": "type1"
  },
  {
    "item": "B", 
    "value": 20,
    "category": "type2"
  }
]
```

**Réponse :**
```json
{
  "message": "2 documents inserted",
  "insertedCount": 2,
  "insertedIds": {
    "0": "507f1f77bcf86cd799439011",
    "1": "507f1f77bcf86cd799439012"
  }
}
```

#### GET `/api/:db/:collection/:id`
Récupérer un document par son ID.

**Paramètres d'URL :**
- `id` : ObjectId MongoDB (24 caractères hexadécimaux)

**Paramètres de requête (optionnels) :**
- `projection` : Projection des champs au format JSON (ex: `{"name": 1, "value": 1}`)

**Exemple :**
```
GET /api/test/documents/507f1f77bcf86cd799439011?projection={"name":1,"value":1}
```

**Réponse (non chiffrée) :**
```json
{
  "_id": "507f1f77bcf86cd799439011",
  "name": "Test Document",
  "value": 123,
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

**Réponse (chiffrée si collection/db est sensible) :**
```json
{
  "encrypted": {
    "encrypted": "encrypted_data_string",
    "iv": "initialization_vector", 
    "authTag": "authentication_tag"
  }
}
```

#### PUT `/api/:db/:collection/:id`
Mettre à jour un document existant.

**Corps de la requête :**
```json
{
  "$set": {
    "value": 456,
    "updated": true,
    "lastModified": "2025-01-01T12:00:00.000Z"
  }
}
```

**Réponse :**
```json
{
  "message": "Document updated",
  "modifiedCount": 1,
  "matchedCount": 1
}
```

#### PUT `/api/:db/:collection`
Mettre à jour plusieurs documents selon un filtre.

**Corps de la requête :**
```json
{
  "filter": {
    "category": "test"
  },
  "update": {
    "status": "processed",
    "processedAt": "2025-01-01T12:00:00.000Z"
  }
}
```

**Réponse :**
```json
{
  "message": "5 documents updated",
  "modifiedCount": 5,
  "matchedCount": 5
}
```

#### DELETE `/api/:db/:collection/:id`
Supprimer un document par son ID.

**Réponse :**
```json
{
  "message": "Document deleted successfully",
  "deletedCount": 1
}
```

**Erreur si document non trouvé (404) :**
```json
{
  "error": "Document not found"
}
```

#### DELETE `/api/:db/:collection`
Supprimer plusieurs documents selon un filtre.

**Paramètres de requête :**
- `filter` : Filtre MongoDB au format JSON (requis)

**Exemple :**
```
DELETE /api/test/documents?filter={"bulk":true}
```

**Réponse :**
```json
{
  "message": "3 documents deleted",
  "deletedCount": 3
}
```

### Requêtes et recherches

#### GET `/api/:db/:collection`
Rechercher des documents avec filtres, pagination et tri.

**Paramètres de requête :**
- `filter` : Filtre MongoDB au format JSON (défaut: `{}`)
- `projection` : Projection des champs au format JSON (défaut: `{}`)
- `sort` : Tri au format JSON (défaut: `{}`)
- `page` : Numéro de page (défaut: 1)
- `pageSize` : Taille de page (défaut: 10, max: 100)
- `limit` : Limite de résultats (optionnel)
- `skip` : Nombre de documents à ignorer (optionnel)

**Exemple :**
```
GET /api/test/documents?filter={"status":"active"}&sort={"timestamp":-1}&pageSize=20&page=2
```

**Réponse (non chiffrée) :**
```json
{
  "data": [
    {
      "_id": "507f1f77bcf86cd799439011",
      "name": "Document 1",
      "status": "active",
      "timestamp": "2025-01-01T10:00:00.000Z"
    }
  ],
  "pagination": {
    "totalDocuments": 150,
    "totalPages": 8,
    "currentPage": 2,
    "pageSize": 20,
    "hasNextPage": true,
    "hasPrevPage": true
  }
}
```

#### GET `/api/:db/:collection/count`  
Compter les documents dans une collection.

**Paramètres de requête (optionnels) :**
- `filter` : Filtre MongoDB au format JSON

**Exemple :**
```
GET /api/test/documents/count?filter={"status":"active"}
```

**Réponse :**
```json
{
  "count": 42
}
```

#### GET `/api/:db/:collection/distinct`
Obtenir les valeurs distinctes d'un champ.

**Paramètres de requête :**
- `field` : Nom du champ (requis)
- `query` : Filtre MongoDB au format JSON (défaut: `{}`)

**Exemple :**
```
GET /api/test/documents/distinct?field=category&query={"status":"active"}
```

**Réponse :**
```json
{
  "values": ["type1", "type2", "type3"]
}
```

### Agrégations

#### POST `/api/:db/:collection/aggregate`
Exécuter une pipeline d'agrégation MongoDB.

**Corps de la requête :**
```json
[
  {
    "$match": {
      "status": "active"
    }
  },
  {
    "$group": {
      "_id": "$category",
      "count": { "$sum": 1 },
      "avgValue": { "$avg": "$value" }
    }
  },
  {
    "$sort": { "count": -1 }
  }
]
```

**Réponse (non chiffrée) :**
```json
{
  "data": [
    {
      "_id": "type1",
      "count": 25,
      "avgValue": 150.5
    },
    {
      "_id": "type2", 
      "count": 17,
      "avgValue": 98.2
    }
  ]
}
```

### Gestion des index

#### GET `/api/:db/:collection/indexes`
Lister tous les index d'une collection.

**Réponse :**
```json
{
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
    },
    {
      "v": 2,
      "key": { "category": 1, "timestamp": -1 },
      "name": "category_1_timestamp_-1"
    }
  ]
}
```

#### POST `/api/:db/:collection/indexes`
Créer un nouvel index sur une collection.

**Corps de la requête :**
```json
{
  "field": {
    "email": 1
  },
  "options": {
    "unique": true,
    "name": "unique_email",
    "background": true,
    "sparse": true
  }
}
```

**Options d'index disponibles :**
- `unique` : Index unique (boolean)
- `name` : Nom personnalisé de l'index (string)
- `background` : Création en arrière-plan (boolean)
- `sparse` : Index sparse (boolean)

**Réponse :**
```json
{
  "message": "Index created successfully",
  "indexName": "unique_email"
}
```

#### DELETE `/api/:db/:collection/indexes`
Supprimer un index existant.

**Corps de la requête :**
```json
{
  "name": "unique_email"
}
```

**Réponse :**
```json
{
  "message": "Index deleted successfully",
  "result": true
}
```

## Gestion des erreurs

### Codes de statut HTTP

- **200** : Succès
- **201** : Créé avec succès
- **400** : Erreur de validation/requête malformée
- **401** : Non autorisé (token manquant ou invalide)
- **403** : Accès interdit (permissions insuffisantes)
- **404** : Ressource non trouvée
- **409** : Conflit (ex: violation de contrainte unique)
- **500** : Erreur serveur interne

### Exemples d'erreurs

**Erreur d'authentification (401) :**
```json
{
  "error": "Unauthorized",
  "message": "Invalid or missing token"
}
```

**Erreur de validation (400) :**
```json
{
  "error": "Validation Error",
  "details": [
    "\"db\" must be a string",
    "\"collection\" must be alphanumeric"
  ]
}
```

**Clé dupliquée MongoDB (409) :**
```json
{
  "error": "Duplicate key error",
  "details": {
    "message": "E11000 duplicate key error collection: test.users index: email_1 dup key: { email: \"test@example.com\" }",
    "keyPattern": { "email": 1 },
    "keyValue": { "email": "test@example.com" }
  }
}
```

**Document non trouvé (404) :**
```json
{
  "error": "Document not found"
}
```

**Erreur de base de données MongoDB (500) :**
```json
{
  "error": "Database error",
  "code": 16550,
  "details": "Invalid pipeline stage name: $invalidStage"
}
```

## Configuration

### Variables d'environnement

| Variable | Description | Valeur par défaut |
|----------|-------------|-------------------|
| `API_URL` | URL de base de l'API | `http://localhost:3000` |
| `ADMIN_PASSWORD` | Mot de passe administrateur | - |
| `OWNER_KEY` | Clé propriétaire pour l'authentification admin | - |
| `ENABLE_ENCRYPTION` | Active le chiffrement des réponses | `false` |
| `SENSITIVE_COLLECTIONS` | Collections/DB sensibles (séparées par virgules) | - |

### Chiffrement des réponses

Le chiffrement automatique s'active quand :
1. `ENABLE_ENCRYPTION=true`
2. Le nom de la collection OU de la base de données est listé dans `SENSITIVE_COLLECTIONS`

**Collections spéciales pour le chiffrement :**
- `admin_login_response` : Chiffre les réponses de connexion admin
- `databases_list` : Chiffre la liste des bases de données
- `server_info` : Chiffre les informations serveur

**Exemple de configuration :**
```bash
ENABLE_ENCRYPTION=true
SENSITIVE_COLLECTIONS=users,admin_login_response,payments,server_info
```

**Format des réponses chiffrées :**
```json
{
  "encrypted": {
    "encrypted": "données_chiffrées_base64",
    "iv": "vecteur_initialisation_base64",
    "authTag": "tag_authentification_base64"
  }
}
```

## Bonnes pratiques

### Authentification
- Gardez vos tokens sécurisés et ne les exposez jamais côté client
- Renouvelez régulièrement les tokens d'administration
- Utilisez HTTPS en production

### Requêtes
- Utilisez la pagination pour les grandes collections
- Limitez les tailles de page (max 100)
- Indexez les champs fréquemment utilisés dans les filtres
- Utilisez les projections pour réduire la taille des réponses

### Performance
- Créez les index en arrière-plan (`background: true`) pour les grandes collections
- Surveillez les performances des requêtes d'agrégation complexes
- Utilisez `sparse: true` pour les index sur des champs optionnels

### Sécurité
- Validez toujours vos données d'entrée
- Configurez le chiffrement pour les données sensibles
- Surveillez les logs d'erreur pour détecter les tentatives d'intrusion
- Limitez les permissions des tokens selon le principe du moindre privilège

## Exemples d'utilisation

### Workflow complet avec authentification

```bash
# 1. Obtenir un token
curl -X POST http://localhost:3000/auth/token \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "my-app",
    "permissions": ["read", "write"]
  }'

# 2. Créer un document
curl -X POST http://localhost:3000/api/mydb/users \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "role": "user"
  }'

# 3. Rechercher des documents
curl -X GET "http://localhost:3000/api/mydb/users?filter={\"role\":\"user\"}&pageSize=5" \
  -H "Authorization: Bearer YOUR_TOKEN"

# 4. Créer un index unique
curl -X POST http://localhost:3000/api/mydb/users/indexes \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "field": {"email": 1},
    "options": {"unique": true, "name": "unique_email"}
  }'  
```

### Agrégation avancée

```bash
curl -X POST http://localhost:3000/api/mydb/orders/aggregate \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '[
    {"$match": {"status": "completed"}},
    {"$group": {
      "_id": {"$dateToString": {"format": "%Y-%m", "date": "$createdAt"}},
      "totalSales": {"$sum": "$amount"},
      "orderCount": {"$sum": 1}
    }},
    {"$sort": {"_id": -1}},
    {"$limit": 12}
  ]'
```

