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

import { AdminAuthService } from '../services/admin-auth.service';
import { TokenService } from '../services/token.service';
import { encryptSensitiveDataHook } from '../middleware/encrypt.middleware';
import { FastifyInstance, FastifyRequest, FastifyReply, HookHandlerDoneFunction } from 'fastify';
import { AdminLoginRoute } from '../types/auth.types';


export default async function authRoutes(fastify: FastifyInstance): Promise<void> {
  
fastify.post('/token', (req: FastifyRequest<{ Body: { clientId: string; permissions: string[] } }>, res: FastifyReply) => {
  const { clientId, permissions } = req.body;
  if (!clientId || !permissions) {
    return res.status(400).send({ error: 'clientId et permissions requis' });
  }
  try {
    const token = TokenService.getInstance().generateToken(clientId, permissions);
    res.send({ token });
  } catch (error) {
    res.status(401).send({ error: 'Échec de génération du token' });
  }
});

fastify.post<AdminLoginRoute>('/admin/login',
  {preHandler: encryptSensitiveDataHook},
  async (req: FastifyRequest<{ Body: { username: string; password: string; ownerKey: string } }>, res: FastifyReply) => {
    const { username, password, ownerKey } = req.body;
    if (!username || !password || !ownerKey) {
      return res.status(400).send({
        error: 'Données manquantes',
        details: {
          username: !username,
          password: !password,
          ownerKey: !ownerKey
        }
      });
    }
    try {
      const token = await AdminAuthService.getInstance().validateAdmin({
        username,
        password,
        ownerKey
      });
      if (!token) {
        return res.status(401).send({
          error: 'Identifiants invalides'
        });
      }
      res.send({ token });
    } catch (error) {
      res.status(500).send({ error: 'Erreur serveur lors de l\'authentification' });
    }
  });
}
