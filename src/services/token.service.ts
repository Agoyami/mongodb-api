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

import jwt from 'jsonwebtoken';
import { TokenPayload } from '../types/auth.types';

export class TokenService {
  private static instance: TokenService;
  private readonly secret: string;
  private readonly adminSecret: string;

  private constructor() {
    const jwtSecret = process.env.JWT_SECRET;
    const jwtAdminSecret = process.env.JWT_ADMIN_SECRET;

    if (!jwtSecret || !jwtAdminSecret) {
      throw new Error(
        'JWT_SECRET and JWT_ADMIN_SECRET must be set in environment variables. ' +
        'Please check your .env file.'
      );
    }

    this.secret = jwtSecret;
    this.adminSecret = jwtAdminSecret;
  }

  static getInstance(): TokenService {
    if (!TokenService.instance) {
      TokenService.instance = new TokenService();
    }
    return TokenService.instance;
  }

  generateToken(clientId: string, permissions: string[], isAdmin = false): string {
    const secret = isAdmin ? this.adminSecret : this.secret;
    return jwt.sign(
      { clientId, permissions, isAdmin },
      secret,
      { expiresIn: isAdmin ? '4h' : '1h' }
    );
  }

  verifyToken(token: string): TokenPayload {
    try {
      return jwt.verify(token, this.secret) as TokenPayload;
    } catch (error) {
      return jwt.verify(token, this.adminSecret) as TokenPayload;
    }
  }
}