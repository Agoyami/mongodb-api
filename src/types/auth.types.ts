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

import { FastifyRequest } from "fastify";

export interface ApiKeyData {
  clientId: string;
  permissions: string[];
  expiresAt: number;
}

// 1. Définir l'interface de votre corps de requête
interface AdminLoginBody {
    username: string;
    password: string;
    ownerKey: string;
}

// 2. Définir l'interface générique de la Route
export interface AdminLoginRoute {
    Body: AdminLoginBody;
    // Header: { 'x-client-public-key': string }; // Si vous voulez typer les headers
    // Response: { 200: { token: string }, 400: { error: string } }
}
export interface SecurityConfig {
  jwt: {
    secret: string;
    expiresIn: string;
  };
  apiKeys: {
    masterKey: string;
    clientKeys: Map<string, ApiKeyData>;
  };
  encryption: {
    algorithm: string;
    masterKey: string;
    keyExchangePairs: Map<string, KeyPairInfo>;
  };
}

export interface KeyPairInfo {
  publicKey: string;
  privateKey: string;
  expiresAt: number;
}

export interface DecodedToken {
  clientId: string;
  permissions: string[];
  iat: number;
  exp: number;
}

export interface AuthRequest extends FastifyRequest {
  auth?: {
    clientId: string;
    permissions: string[];
    isAdmin?: boolean;
  };
 
}

export interface AdminCredentials {
  username: string;
  password: string;
  ownerKey: string;
}

export interface TokenPayload {
  clientId: string;
  permissions: string[];
  isAdmin: boolean;
  exp: number;
  iat: number;
}