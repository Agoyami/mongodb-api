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

import { TokenService } from '../services/token.service';
import { AuthRequest, TokenPayload } from '../types/auth.types';
import { logger } from '../config/logger';
import { FastifyReply } from 'fastify';



export const authenticate = async (
    req: AuthRequest,
    res: FastifyReply,
): Promise<void | Response> => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).send({
                error: 'Unauthorized',
                message: 'No valid authentication token provided'
            });
        }

        const token = authHeader.split(' ')[1];
        if (!token) {
            return res.status(401).send({
                error: 'Unauthorized',
                message: 'Token is required'
            });
        }

        try {
            const decoded: TokenPayload = TokenService.getInstance().verifyToken(token);
            req.auth = decoded;
        } catch (error) {
            logger.error('[Authenticate Middleware] Invalid token error:', error);
            return res.status(401).send({
                error: 'Unauthorized',
                message: 'Invalid token'
            });
        }
    } catch (error) {
        logger.error('[Authenticate Middleware] General authentication error:', error);
        return res.status(500).send({
            error: 'Internal Server Error',
            message: 'Authentication failed'
        });
    }
    console.log('Authentication successful');
};