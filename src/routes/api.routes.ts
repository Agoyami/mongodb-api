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

import { authenticate } from "../middleware/authenticate";
import { DatabaseService } from "../services/database.service";
import { ObjectId, MongoServerError, Sort, Filter, Document } from "mongodb";
import { encryptSensitiveDataHook } from "../middleware/encrypt.middleware";
import { logger } from "../config/logger";
import { FastifyInstance, FastifyReply } from "fastify";
import * as apiTypes from "../types/api.types";
import { parseAndValidateQueryParams, validate, dbCollectionSchema, createIndexBodySchema,documentBodySchema, deleteIndexBodySchema, replaceDocumentBodySchema, updateOneBodySchema, deleteByIdParamSchema, findOneAndUpdateBodySchema, findOneAndDeleteBodySchema, upsertBodySchema, textSearchQuerySchema } from "../middleware/validation";


const handleMongoError = (error: any, res: FastifyReply) => {
  logger.error("MongoDB Error:", error);
  if (error instanceof MongoServerError) {
    switch (error.code) {
      case 11000:
        return res.status(409).send({
          error: "Duplicate key error",
          details: {
            message: error.message,
            keyPattern: error.keyPattern,
            keyValue: error.keyValue,
          },
        });
      default:
        return res.status(500).send({
          error: "Database error",
          code: error.code,
          details: error.message,
        });
    }
  }
  return res.status(500).send({
    error: "Unknown error",
    details: error.message,
  });
};


export default async function apiRoutes(fastify: FastifyInstance) {
  fastify.addHook("onRequest", authenticate);

  fastify.get<apiTypes.GetIndexesRoute>(
    "/:db/:collection/indexes",
    {
      preHandler: validate(dbCollectionSchema, "params"),
    },
    async (req, res) => {
      try {
        const { db, collection } = req.params;
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const coll = dbInstance.collection(collection);

        const indexes = await coll.indexes();
        res.send({
          database: db,
          collection: collection,
          indexes: indexes,
        });
      } catch (error: any) {
        // Gérer spécifiquement l'erreur "namespace not found"
        if (error.code === 26 || error.codeName === "NamespaceNotFound") {
          logger.warn(
            `Collection ${req.params.db}.${req.params.collection} does not exist yet.`,
          );
          return res.send({
            database: req.params.db,
            collection: req.params.collection,
            indexes: [], // Retourner un tableau vide au lieu d'une erreur
            message: "Collection does not exist yet. No indexes found.",
          });
        }

        logger.error("Error listing indexes:", error);
        res.status(500).send({
          error: "Internal Server Error",
          message: "Failed to list indexes",
          details: error.message,
        });
      }
    },
  );

  fastify.post<apiTypes.CreateIndexRoute>(
    "/:db/:collection/indexes",
    {
      preHandler: [
        validate(dbCollectionSchema, "params"),
        validate(createIndexBodySchema, "body"),
      ],
    },
    async (req, res) => {
      try {
        const { db, collection } = req.params;
        const { field, options } = req.body;
        
        if (!field) {
          return res.status(400).send({ 
            error: "Field is required to create an index" 
          });
        }
  
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const coll = dbInstance.collection(collection);
        
        // Créer l'index
        const indexName = await coll.createIndex(field, options);
        
        logger.info(`Index created: ${indexName} on ${db}.${collection}`);
        
        res.status(201).send({
          message: "Index created successfully",
          indexName: indexName,
          field: field,
          options: options
        });
      } catch (error: any) {
        // Gestion erreur d'index déjà existant
        if (error.code === 85 || error.codeName === 'IndexOptionsConflict') {
          return res.status(409).send({
            error: "Index already exists",
            details: error.message
          });
        }
        if (error.code === 86 || error.codeName === 'IndexKeySpecsConflict') {
          return res.status(409).send({
            error: "Index with same name but different keys already exists",
            details: error.message
          });
        }
        handleMongoError(error, res);
      }
    },
  );
  
  fastify.put<apiTypes.ReplaceOneRoute>(
    "/:db/:collection/:id/replace",
    {
      preHandler: validate(replaceDocumentBodySchema, "body"),
    },
    async (req, res) => {
      const { db, collection, id } = req.params;
      const coll = DatabaseService.getInstance().getDatabase(db).collection(collection);
      
      const result = await coll.replaceOne(
        { _id: new ObjectId(id) }, 
        req.body
      );
    }
  );
  
  // Dans api.routes.ts
  fastify.post<apiTypes.InsertOneRoute>(
      "/:db/:collection",
      { preHandler: validate(dbCollectionSchema, "params") },
      async (req, res) => {
          try {
              
              const { db, collection } = req.params;
              const document = req.body as Record<string, any>;
              const dbInstance = DatabaseService.getInstance().getDatabase(db);
              
              
              const result = await dbInstance
                  .collection(collection)
                  .insertOne(document);
              
              
              res.status(200).send({
                  message: "Document inserted",
                  insertedId: result.insertedId,
              });
              // Si le blocage est après ce point, c'est la sérialisation/réponse
          } catch (error) {
              handleMongoError(error, res);
          }
      },
  );

  fastify.post<apiTypes.InsertManyRoute>(
    "/:db/:collection/many",
    { preHandler: validate(dbCollectionSchema, "params") },
    async (req, res) => {
      try {
        const { db, collection } = req.params;
        const documents = req.body;
        if (!Array.isArray(documents)) {
          return res
            .status(400)
            .send({ error: "Body must be an array of documents" });
        }
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const result = await dbInstance
          .collection(collection)
          .insertMany(documents);
        res.status(201).send({
          message: `${result.insertedCount} documents inserted`,
          insertedCount: result.insertedCount,
          insertedIds: result.insertedIds,
        });
      } catch (error) {
        handleMongoError(error, res);
      }
    },
  );

  // Utile pour éviter les race conditions
  fastify.post<apiTypes.FindOneAndUpdateRoute>("/:db/:collection/findOneAndUpdate", {preHandler: [validate(dbCollectionSchema, "params"),validate(findOneAndUpdateBodySchema, "body")]}, async (req, res) => {
    const {db, collection} = req.params;
    const coll = DatabaseService.getInstance().getDatabase(db).collection(collection);
    const { filter, update, options } = req.body;
    const result = await coll.findOneAndUpdate(filter, update, {
      returnDocument: 'after', // ou 'before'
      ...options
    });
    res.status(200).send(result);
  });
  
  fastify.post<apiTypes.FindOneAndDeleteRoute>("/:db/:collection/findOneAndDelete",{preHandler: [validate(dbCollectionSchema, "params"),validate(findOneAndDeleteBodySchema, "params")]}, async (req, res) => {
    const {db, collection} = req.params;
    const coll = DatabaseService.getInstance().getDatabase(db).collection(collection);
    const { filter } = req.body;
    const result = await coll.findOneAndDelete(filter);

    res.status(200).send(result);
  });
  
  fastify.get<apiTypes.FindRoute>(
    "/:db/:collection",
    {
      preHandler: [
        validate(dbCollectionSchema, "params"),
        parseAndValidateQueryParams,
        encryptSensitiveDataHook,
      ],
    },
    async (req, res) => {
      try {
        
        const { db, collection } = req.params;
        const filter = req.validatedQueryParams?.filter || {};
        const projection = req.validatedQueryParams?.projection || {};
        const sort = req.validatedQueryParams?.sort || {};
        const page = req.validatedQueryParams?.page || 1;
        const pageSize = req.validatedQueryParams?.pageSize || 10;
        const skip = (page - 1) * pageSize;
          
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const cursor = dbInstance
          .collection(collection)
          .find(filter)
          .project(projection)
          .skip(skip)
          .limit(pageSize);
  
        if (sort && Object.keys(sort).length > 0) {
          cursor.sort(sort as Sort);
        }
  
        const documents = await cursor.toArray();
                
        const totalDocuments = await dbInstance
          .collection(collection)
          .countDocuments(filter);
        const totalPages = Math.ceil(totalDocuments / pageSize);
    
        res.send({
          data: documents,
          pagination: {
            totalDocuments,
            totalPages,
            currentPage: page,
            pageSize,
            hasNextPage: page < totalPages,
            hasPrevPage: page > 1,
          },
        });
        
      } catch (error) {
        handleMongoError(error, res);
      }
    },
  );
  
  fastify.post<apiTypes.UpsertRoute>("/:db/:collection/upsert", {preHandler: [validate(dbCollectionSchema, "params"), validate(upsertBodySchema, "body")]}, async (req, res) => {
    const { db, collection } = req.params;
    const coll = DatabaseService.getInstance().getDatabase(db).collection(collection);
    const { filter, update } = req.body;
    const result = await coll.updateOne(
      filter, 
      { $set: update }, 
      { upsert: true } 
    );
    res.status(200).send(result)
  });
  
  fastify.get<apiTypes.TextSearchRoute>("/:db/:collection/search", {preHandler: [validate(dbCollectionSchema, "params"), validate(textSearchQuerySchema, "query")]}, async (req, res) => {
    const { db, collection } = req.params;
    const coll = DatabaseService.getInstance().getDatabase(db).collection(collection);
    const { text } = req.query;
    const results = await coll.find({
      $text: { $search: text }
    }).toArray();
    res.status(200).send(results);
  });
  
  // + Route pour créer un index text
  fastify.post<apiTypes.CreateTextIndexRoute>("/:db/:collection/indexes/text", async (req, res) => {
    const { db, collection } = req.params;
    const coll = DatabaseService.getInstance().getDatabase(db).collection(collection);
    const { fields } = req.body; // { title: "text", description: "text" }
    await coll.createIndex(fields, { name: "text_index" });
    res.status(200).send({ message: "Index created successfully" });
  });

  fastify.get<apiTypes.CountRoute>(
    "/:db/:collection/count",
    {
      preHandler: [
        validate(dbCollectionSchema, "params"),
        parseAndValidateQueryParams,
        encryptSensitiveDataHook,
      ],
    },
  async (req, res) => {
      try {
        const { db, collection } = req.params;
        const filter = req.validatedQueryParams?.filter || {};
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const count = await dbInstance
          .collection(collection)
          .countDocuments(filter);
        res.status(200).send({ count });
      } catch (error) {
        handleMongoError(error, res);
      }
    },
  );

  fastify.get<apiTypes.DistinctRoute>(
    "/:db/:collection/distinct",
    { preHandler: [parseAndValidateQueryParams, encryptSensitiveDataHook] },
    async (req, res) => {
      try {
        const { db, collection } = req.params;
        const field = req.validatedQueryParams?.field as string;
        const query = req.validatedQueryParams?.query || {};
        if (!field) {
          return res
            .status(400)
            .send({ error: "Field parameter is required for distinct" });
        }
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const values = await dbInstance
          .collection(collection)
          .distinct(field, query);
        res.send({ values });
      } catch (error) {
        handleMongoError(error, res);
      }
    },
  );

  fastify.get<apiTypes.FindOneRoute>(
    "/:db/:collection/:id",
    {
      preHandler: [
        validate(documentBodySchema, "params"),
        encryptSensitiveDataHook,
      ],
    },
    async (req, res) => {
      try {
        const { db, collection, id } = req.params;
        const projection = req.validatedQueryParams?.projection || {};
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const document = await dbInstance
          .collection(collection)
          .findOne({ _id: new ObjectId(id) }, { projection });
        if (!document) {
          return res.status(404).send({ error: "Document not found" });
        }
        res.send(document);
      } catch (error) {
        handleMongoError(error, res);
      }
    },
  );

  fastify.put<apiTypes.UpdateOneRoute>(
    "/:db/:collection/:id",
    {
      preHandler: [
        validate(updateOneBodySchema, "params"),
        validate(documentBodySchema, "body"),
      ],
    },
    async (req, res) => {
      try {
        const { db, collection, id } = req.params;
        const update = req.body;
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const result = await dbInstance
          .collection(collection)
          .updateOne({ _id: new ObjectId(id) }, update);
        if (result.matchedCount === 0) {
          return res.status(404).send({ error: "Document not found" });
        }
        res.send({
          message: "Document updated",
          modifiedCount: result.modifiedCount,
          matchedCount: result.matchedCount,
        });
      } catch (error) {
        handleMongoError(error, res);
      }
    },
  );

  fastify.put<apiTypes.UpdateManyRoute>(
    "/:db/:collection",
    { preHandler: [validate(dbCollectionSchema, "params")] }, // Un seul suffit
    async (req, res) => {
      try {
        const { db, collection } = req.params;
        const { filter, update } = req.body;

        if (!filter || !update) {
          return res
            .status(400)
            .send({ error: "Filter and update documents are required" });
        }

        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const result = await dbInstance
          .collection(collection)
          .updateMany(filter as any, { $set: update });

        res.send({
          message: `${result.modifiedCount} documents updated`,
          modifiedCount: result.modifiedCount,
          matchedCount: result.matchedCount,
        });
      } catch (error) {
        handleMongoError(error, res);
      }
    },
  );

  fastify.delete<apiTypes.DeleteIndexRoute>(
    "/:db/:collection/indexes",
    {
      preHandler: [
        validate(dbCollectionSchema, "params"),
        validate(deleteIndexBodySchema, "body"),
      ],
    },

    async (req, res) => {
      try {
        const { db, collection } = req.params;
        const { name } = req.body;
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const result = await dbInstance.collection(collection).dropIndex(name);
        res.send({
          message: "Index deleted successfully",
          result: result,
        });
      } catch (error) {
        handleMongoError(error, res);
      }
    },
  );

  fastify.delete<apiTypes.DeleteOneRoute>(
    "/:db/:collection/:id",
    { preHandler: validate(deleteByIdParamSchema, "params") },
    async (req, res) => {
      try {
        const { db, collection, id } = req.params;
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const result = await dbInstance
          .collection(collection)
          .deleteOne({ _id: new ObjectId(id) });
        if (result.deletedCount === 0) {
          return res.status(404).send({ error: "Document not found" });
        }
        res.send({
          message: "Document deleted successfully",
          deletedCount: result.deletedCount,
        });
      } catch (error) {
        handleMongoError(error, res);
      }
    },
  );

  fastify.delete<apiTypes.DeleteManyRoute>(
    "/:db/:collection",
    { preHandler: [validate(dbCollectionSchema, "params")]},
    async (req, reply) => {
      try {
        const { db, collection } = req.params;
        const { filter } = req.query;

        if (!filter) {
          return reply
            .code(400)
            .send({ error: "Filter is required for deleteMany" });
        }

        const dbInstance = DatabaseService.getInstance().getDatabase(db);

        const filterObject = JSON.parse(filter);
        const mongoFilter = filterObject as Filter<Document>;
        const result = await dbInstance
          .collection(collection)
          .deleteMany(mongoFilter);
        reply.send({
          message: `${result.deletedCount} documents deleted`,
          deletedCount: result.deletedCount,
        });
      } catch (error) {
        // Gestion des erreurs Fastify
        handleMongoError(error, reply);
      }
    },
  );
  
  // api.routes.ts
  
  fastify.post<apiTypes.BulkWriteRoute>(
    "/:db/:collection/bulk",
    {
      preHandler: [ validate(dbCollectionSchema, "params"),
      validate(textSearchQuerySchema, "query")]
    },
    async (req, res) => {
      try {
        const { db, collection } = req.params;
        const { operations, options } = req.body;
        
        // Validation
        if (!Array.isArray(operations) || operations.length === 0) {
          return res.status(400).send({ 
            error: "Operations must be a non-empty array" 
          });
        }
        
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const coll = dbInstance.collection(collection);
        
        // Exécuter les opérations bulk
        const result = await coll.bulkWrite(
          operations,
          options
        );
        
        logger.info(`Bulk operation completed on ${db}.${collection}`);
        
        res.send({
          message: "Bulk operation completed",
          insertedCount: result.insertedCount,
          matchedCount: result.matchedCount,
          modifiedCount: result.modifiedCount,
          deletedCount: result.deletedCount,
          upsertedCount: result.upsertedCount,
          insertedIds: result.insertedIds,
          upsertedIds: result.upsertedIds
        });
      } catch (error: any) {
        // Gérer les erreurs bulk (certaines opérations ont pu réussir)
        if (error.writeErrors) {
          return res.status(207).send({ // 207 Multi-Status
            error: "Bulk operation partially failed",
            writeErrors: error.writeErrors,
            writeConcernErrors: error.writeConcernErrors,
            result: {
              insertedCount: error.result?.insertedCount || 0,
              matchedCount: error.result?.matchedCount || 0,
              modifiedCount: error.result?.modifiedCount || 0,
              deletedCount: error.result?.deletedCount || 0,
              upsertedCount: error.result?.upsertedCount || 0
            }
          });
        }
        
        handleMongoError(error, res);
      }
    }
  );

  fastify.post<apiTypes.AggregateRoute>(
    "/:db/:collection/aggregate",
    {
      preHandler: [
        validate(dbCollectionSchema, "params"),
        encryptSensitiveDataHook,
      ],
    },
    async (req, res) => {
      try {
        const { db, collection } = req.params;
        const pipeline = req.body;

        if (!Array.isArray(pipeline)) {
          return res
            .status(400)
            .send({ error: "Aggregation pipeline must be an array" });
        }
        logger.debug(`Executing aggregation for ${db}.${collection}.`);

        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const result = await dbInstance
          .collection(collection)
          .aggregate(pipeline)
          .toArray();

        res.send({ data: result });
      } catch (error) {
        handleMongoError(error, res);
      }
    },
  );
}
