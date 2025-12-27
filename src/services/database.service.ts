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

import { MongoClient, Db } from 'mongodb';
import { mongoConfig } from '../config/mongo.config';
import { logger } from '../config/logger';

export class DatabaseService {
  private static instance: DatabaseService;
  private client: MongoClient | null = null;
  private databases: Map<string, Db> = new Map();
  private readonly uri: string;
  private readonly options: object;

  private constructor() {
    this.uri = mongoConfig.uri;
    this.options = mongoConfig.options;
  }

  static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  async connect(): Promise<void> {
    if (!this.client) {
      this.client = await MongoClient.connect(this.uri, this.options);
      logger.info('Connected to MongoDB server');
    }
  }

  getDatabase(dbName: string): Db {
    if (!this.client) {
      throw new Error('Database not connected. Call connect() first.');
    }
    if (!this.databases.has(dbName)) {
      const db = this.client.db(dbName);
      this.databases.set(dbName, db);
    }
    return this.databases.get(dbName)!;
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
      this.databases.clear();
      logger.info('Disconnected from MongoDB');
    }
  }
}