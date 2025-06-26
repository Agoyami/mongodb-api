import { MongoClientOptions } from 'mongodb';
import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const uri = process.env.MONGO_URI;
if (!uri) {
  throw new Error('MONGO_URI is not defined in environment variables');
}

export const mongoConfig = {
  uri,
  options: {
    useUnifiedTopology: true,
    readPreference: 'nearest'
  } as MongoClientOptions
};