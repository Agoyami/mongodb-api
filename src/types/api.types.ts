/**
 * Copyright 2025 agoyami
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { IndexSpecification, WithoutId, Document, Filter, UpdateFilter, BulkWriteOptions, AnyBulkWriteOperation } from "mongodb";
import { RouteGenericInterface } from "fastify";

/*
============================================
 1. INTERFACES DE BASE (communes)
 ============================================
*/
/** Paramètres de route de base pour toutes les opérations */
export interface BaseDbParams {
  db: string;
}

/** Paramètres incluant une collection */
export interface DbCollectionParams extends BaseDbParams {
  collection: string;
}

/** Paramètres incluant un ID de document */
export interface DbDocumentParams extends DbCollectionParams {
  id: string;
}

/*
============================================
 2. INTERFACES DE QUERY (réutilisables)
 ============================================
 */

export interface FilterQuery {
  filter?: string; // JSON string
}

export interface ProjectionQuery {
  projection?: string; // JSON string
}

export interface SortQuery {
  sort?: string; // JSON string
}

export interface PaginationQuery {
  page?: number;
  pageSize?: number;
  skip?: number;
  limit?: number;
}

export interface FieldQuery {
  field: string;
}

export interface TextSearchQuery {
  text: string;
}

/** Query complète combinant tous les paramètres possibles */
export interface CompleteQuery extends 
  FilterQuery, 
  ProjectionQuery, 
  SortQuery, 
  PaginationQuery, 
  FieldQuery {
  query?: string; // JSON string pour distinct
}

/* 
============================================
  3. ROUTES GÉNÉRIQUES (extends base)
============================================
*/

/** Route de base : GET /:db/:collection */
export interface GetCollectionRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Querystring: CompleteQuery;
}

/** Route document : GET /:db/:collection/:id */
export interface GetDocumentRoute extends RouteGenericInterface {
  Params: DbDocumentParams;
  Querystring: ProjectionQuery;
}

/** Route count : GET /:db/:collection/count */
export interface CountRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Querystring: FilterQuery;
}

/** Route distinct : GET /:db/:collection/distinct */
export interface DistinctRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Querystring: FieldQuery & { query?: string };
}

/*
============================================
 4. ROUTES D'INSERTION
============================================
*/
/** POST /:db/:collection - Insert un document */
export interface InsertOneRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: Record<string, any>;
}

/** POST /:db/:collection/many - Insert plusieurs documents */
export interface InsertManyRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: Array<Record<string, any>>;
}

// ============================================
// 5. ROUTES DE MISE À JOUR
// ============================================

export interface UpdateOneRoute extends RouteGenericInterface {
  Params: DbDocumentParams;
  Body: UpdateFilter<Document>;
}

/** PUT /:db/:collection/:id - Update un document par ID */
export interface UpdateOneByIdRoute extends RouteGenericInterface {
  Params: DbDocumentParams;
  Body: UpdateFilter<Document>;
}

/** PUT /:db/:collection - Update plusieurs documents */
export interface UpdateManyRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: {
    filter: Filter<Document>;
    update: Record<string, any>;
  };
}

/** POST /:db/:collection/upsert */
export interface UpsertRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: {
    filter: Filter<Document>;
    update: Record<string, any>;
  };
}

/** PUT /:db/:collection/:id/replace */
export interface ReplaceOneRoute extends RouteGenericInterface {
  Params: DbDocumentParams;
  Body: WithoutId<Document>;
}

/** POST /:db/:collection/findOneAndUpdate */
export interface FindOneAndUpdateRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: {
    filter: Filter<Document>;
    update: UpdateFilter<Document>;
    options?: {
      returnDocument?: 'before' | 'after';
      upsert?: boolean;
      projection?: Document;
    };
  };
}

// ============================================
// 6. ROUTES DE SUPPRESSION
// ============================================

/** DELETE /:db/:collection/:id */
export interface DeleteOneRoute extends RouteGenericInterface {
  Params: DbDocumentParams;
}

/** DELETE /:db/:collection */
export interface DeleteManyRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Querystring: { filter: string }; // JSON string obligatoire
}

/** POST /:db/:collection/findOneAndDelete */
export interface FindOneAndDeleteRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: {
    filter: Filter<Document>;
  };
}

/** POST /:db/:collection/bulk */
export interface BulkWriteRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: {
    operations: AnyBulkWriteOperation<Document>[];
    options?: BulkWriteOptions;
  };
}

// ============================================
// 7. ROUTES D'INDEX
// ============================================

/** GET /:db/:collection/indexes */
export interface GetIndexesRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
}

/** POST /:db/:collection/indexes */
export interface CreateIndexRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: {
    field: IndexSpecification;
    options?: {
      unique?: boolean;
      name?: string;
      background?: boolean;
      sparse?: boolean;
      [key: string]: any;
    };
  };
}

/** DELETE /:db/:collection/indexes */
export interface DeleteIndexRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: {
    name: string;
  };
}

/** POST /:db/:collection/indexes/text */
export interface CreateTextIndexRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: {
    fields: IndexSpecification;
  };
}

// ============================================
// 8. ROUTES SPÉCIALES
// ============================================

/** POST /:db/:collection/aggregate */
export interface AggregateRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: Document[]; // Pipeline d'agrégation
}

/** GET /:db/:collection/search */
export interface TextSearchRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Querystring: TextSearchQuery;
}

export interface FindRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Querystring: {
    filter: string;
    project?: string;
    sort?: string;
    limit?: number;
    skip?: number;
  };
}

export interface FindOneRoute extends RouteGenericInterface {
  Params: DbDocumentParams;
  Querystring: {
    filter: string;
    project?: string;
  };
}


