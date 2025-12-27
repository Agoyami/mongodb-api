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

import { FastifyReply, HookHandlerDoneFunction } from 'fastify';
import { AuthRequest } from '../types/auth.types';

export const checkAdmin = (req: AuthRequest, res: FastifyReply, done: HookHandlerDoneFunction) => {
  if (!req.auth?.isAdmin) {
    return res.status(403).send({
      error: 'Forbidden',
      message: 'Admin access required'
    });
  }
  done();
};