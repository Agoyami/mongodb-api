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

import Fastify, { FastifyError } from 'fastify';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import cors from '@fastify/cors';
import authRoutes from './routes/auth.routes';
import apiRoutes from './routes/api.routes';
import adminRoutes from './routes/admin.routes';

const app = Fastify({
  logger: process.env.NODE_ENV === 'production' ? false : true
});

// Enregistrement des plugins Fastify
async function registerPlugins() {
  // Helmet pour la sécurité
  await app.register(helmet);

  // CORS
  await app.register(cors);
  
  // Rate limiting
  await app.register(rateLimit, {
    max: 100,
    timeWindow: '15 minutes'
  });
}

// Health check route
app.get('/health', async (request, reply) => {
  return {
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'api-mongo'
  };
});

// Enregistrement des routes
async function registerRoutes() {
  await app.register(authRoutes, { prefix: '/auth' });
  await app.register(apiRoutes, { prefix: '/api' });
  await app.register(adminRoutes, { prefix: '/admin' });
}

// Gestionnaire d'erreurs global
app.setErrorHandler((error: FastifyError, request, reply) => {

  app.log.error(error, 'Erreur globale détectée');
  
  if (error.statusCode) {
    return reply.status(error.statusCode).send({
      error: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
  
  // Erreur générique
  reply.status(500).send({ 
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'An error occurred'
  });
});

// Initialisation
async function build() {
  await registerPlugins();
  await registerRoutes();
  return app;
}

export default build;