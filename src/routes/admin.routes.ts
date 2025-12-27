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
import { checkAdmin } from "../middleware/checkAdmin";
import { DatabaseService } from "../services/database.service";
import { encryptSensitiveDataHook, encryptServerInfoHook } from "../middleware/encrypt.middleware";
import { logger } from "../config/logger";
import { FastifyInstance } from "fastify";
import * as apiTypes from "../types/admin.types";

export default async function adminRoutes(
  fastify: FastifyInstance,
): Promise<void> {
  fastify.addHook("onRequest", authenticate);
  fastify.addHook("onRequest", checkAdmin);

  /*
  permet de lister les bases de données
  */
  fastify.get<apiTypes.ListDbRoute>(
    "/databases",
    { preHandler: encryptSensitiveDataHook },
    async (req, res) => {
      try {
        const dbInstance = DatabaseService.getInstance().getDatabase("admin");
        const admin = dbInstance.admin();
        const dbs = await admin.listDatabases();
        logger.debug("Listed databases.");
        res.send({ databases: dbs.databases });
      } catch (error: any) {
        logger.error("Erreur de listage des bases", error);
        res.status(500).send({
          error: "Internal Server Error",
          message: "Failed to list databases",
          details: error.message || "An unexpected error occurred",
        });
      }
    },
  );

  fastify.post<apiTypes.DeleteDatabseRoute>(
    "/:db",
    { preHandler: encryptSensitiveDataHook },
    async (req, res) => {
      try {
        const { db } = req.params;
        const protectedDbs = ["admin", "local", "config"];
        if (protectedDbs.includes(db)) {
          return res.status(403).send({
            error: "Cannot drop protected database",
            database: db,
            protected: protectedDbs,
          });
        }

        if (process.env.protectDB && process.env.protectDB.includes(db)) {
          return res.status(403).send({
            error: "Cannot drop protected database",
            database: db,
            protected: protectedDbs,
          });
        }
        
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        await dbInstance.dropDatabase();

        logger.debug("Database deleted.");
        res
          .status(200)
          .send({ message: `Database ${db} deleted successfully`, database: db, result: res, warning: "This action cannot be undone." });
      } catch (error: any) {
        logger.error("Erreur de suppression de la base", error);
        res.status(500).send({
          error: "Internal Server Error",
          message: "Failed to delete database",
          details: error.message || "An unexpected error occurred",
        });
      }
    },
  );
  

  fastify.get("/info", { preHandler: encryptServerInfoHook }, async (req, res) => {
      try {
        const dbInstance = DatabaseService.getInstance().getDatabase("admin");
        const buildInfo = await dbInstance.admin().buildInfo();
        logger.debug("Retrieved server info.");
        res.send({
          version: buildInfo.version,
          gitVersion: buildInfo.gitVersion,
          sysInfo: buildInfo.sysInfo,
          bits: buildInfo.bits,
          debug: buildInfo.debug,
        });
        logger.info("Server information sent to admin user.");
      } catch (error: any) {
        logger.error("Error retrieving server information", error);
        res.status(500).send({
          error: "Internal Server Error",
          message: "Failed to retrieve server information",
          details: error.message || "An unexpected error occurred",
        });
      }
    });
  
  
  fastify.post<apiTypes.CreateCollectionRoute>(
    "/create-collection",
    { preHandler: encryptSensitiveDataHook },
    async (req, res) => {
      try {
        const { db, collection } = req.params;
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        await dbInstance.createCollection(collection);
        res.send({
          message: `Collection ${collection} created in database ${db}.`,
        });

        logger.info(
          `Collection ${collection} created in database ${db} by admin user.`,
        );
      } catch (error: any) {
        logger.error("Error creating collection", error);
        res.status(500).send({
          error: "Internal Server Error",
          message: "Failed to create collection",
          details: error.message || "An unexpected error occurred",
        });
      }
    },
  );

  fastify.post<apiTypes.DropCollectionRoute>(
    "/drop-collection",
    { preHandler: encryptSensitiveDataHook },
    async (req, res) => {
      try {
        const { db, collection } = req.params;
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        await dbInstance.dropCollection(collection);
        res.send({
          message: `Collection ${collection} dropped from database ${db}.`,
        });

        logger.info(
          `Collection ${collection} dropped from database ${db} by admin user.`,
        );
      } catch (error: any) {
        logger.error("Error dropping collection", error);
        res.status(500).send({
          error: "Internal Server Error",
          message: "Failed to drop collection",
          details: error.message || "An unexpected error occurred",
        });
      }
    },
  );

  fastify.post<apiTypes.UpdateCollectionRoute>(
    "/update-collection",
    { preHandler: encryptSensitiveDataHook },
    async (req, res) => {
      try {
        const { db, collection } = req.params;
        const { newCollectionName } = req.body;
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        await dbInstance.renameCollection(collection, newCollectionName);
        res.send({
          message: `Collection ${collection} renamed to ${newCollectionName} in database ${db}.`,
        });

        logger.info(
          `Collection ${collection} renamed to ${newCollectionName} in database ${db} by admin user.`,
        );
      } catch (error: any) {
        logger.error("Error updating collection", error);
        res.status(500).send({
          error: "Internal Server Error",
          message: "Failed to update collection",
          details: error.message || "An unexpected error occurred",
        });
      }
    },
  );

  fastify.get<apiTypes.ListCollectionsRoute>(
    "/list-collections",
    { preHandler: encryptSensitiveDataHook },
    async (req, res) => {
      try {
        const { db } = req.params;
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const collections = await dbInstance.listCollections().toArray();
        res.send({ collections });

        logger.info(`Collections listed for database ${db} by admin user.`);
      } catch (error: any) {
        logger.error("Error listing collections", error);
        res.status(500).send({
          error: "Internal Server Error",
          message: "Failed to list collections",
          details: error.message || "An unexpected error occurred",
        });
      }
    },
  );
}
