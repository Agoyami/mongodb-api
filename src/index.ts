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

  import buildApp from './app';
import { DatabaseService } from './services/database.service';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const port = parseInt(process.env.PORT || '3000', 10);
const host = process.env.HOST || '0.0.0.0';

async function startServer() {
  let app;
  
  try {
    // Connexion à la base de données
    await DatabaseService.getInstance().connect();
    console.log('Database connected successfully.');

    // Build de l'application Fastify
    app = await buildApp();

    // Démarrage du serveur
    await app.listen({ port, host });
    console.log(`Server running on http://${host}:${port}`);
  } catch (error: unknown) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();