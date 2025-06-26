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