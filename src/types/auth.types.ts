import { Request } from 'express';


export interface ApiKeyData {
  clientId: string;
  permissions: string[];
  expiresAt: number;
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

export interface AuthRequest extends Request {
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