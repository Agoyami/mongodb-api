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

import { CryptoService } from '../services/crypto.service';
import { logger } from '../config/logger';
import * as crypto from 'node:crypto';
import { Buffer } from 'buffer';
import { FastifyReply, FastifyRequest, HookHandlerDoneFunction } from 'fastify';

type ShouldEncryptCondition = boolean | ((req: FastifyRequest, res: FastifyReply, data: any) => boolean);

/**
 * Chiffrement hybride : utilise AES pour les données et RSA pour la clé AES
 * Cela permet de chiffrer des données de n'importe quelle taille
 */
function encryptHybrid(data: any, clientPublicKeyString: string): any {
    try {
        // 1. Générer une clé AES-256 aléatoire et un IV
        const aesKey = crypto.randomBytes(32); // 256 bits
        const iv = crypto.randomBytes(16);
        
        // 2. Chiffrer les données avec AES-256-GCM
        const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
        let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
        encrypted += cipher.final('hex');
        const authTag = cipher.getAuthTag();
        
        // 3. Chiffrer la clé AES avec RSA (la clé fait seulement 32 bytes)
        const cleanedKeyContent = clientPublicKeyString.replace(/\s/g, '');
        const pemFormattedKey = `-----BEGIN PUBLIC KEY-----\n${cleanedKeyContent}\n-----END PUBLIC KEY-----\n`;
        
        const encryptedAesKey = crypto.publicEncrypt(
            {
                key: pemFormattedKey,
                padding: crypto.constants.RSA_PKCS1_OAEP_PADDING
            },
            aesKey
        );
        
        // 4. Retourner l'ensemble : données chiffrées + clé chiffrée + métadonnées
        return {
            type: 'hybrid',
            encryptedData: encrypted,
            iv: iv.toString('hex'),
            authTag: authTag.toString('hex'),
            encryptedKey: encryptedAesKey.toString('hex')
        };
    } catch (error) {
        logger.error('Hybrid encryption error:', error);
        throw new Error('Hybrid encryption failed. Invalid public key or encryption error.');
    }
}

/**
 * Chiffrement asymétrique simple (RSA uniquement)
 * Limité à ~190 bytes de données avec RSA-2048 et OAEP
 * @deprecated Utiliser encryptHybrid pour les données plus grandes
 */
function encryptAsymmetrically(data: any, clientPublicKeyString: string): string {
    try {
        const cleanedKeyContent = clientPublicKeyString.replace(/\s/g, '');
        const pemFormattedKey = `-----BEGIN PUBLIC KEY-----\n${cleanedKeyContent}\n-----END PUBLIC KEY-----\n`;
        const encryptedBuffer = crypto.publicEncrypt(
            {
                key: pemFormattedKey,
                padding: crypto.constants.RSA_PKCS1_OAEP_PADDING
            },
            Buffer.from(JSON.stringify(data))
        );
        return encryptedBuffer.toString('hex');
    } catch (error) {
        throw new Error('Encryption failed. Invalid public key.');
    }
}

export const encryptResponse = (condition: ShouldEncryptCondition = true) => {
    return async (req: FastifyRequest, res: FastifyReply) => {
        const originalSend = res.send.bind(res);

        res.send = function (data: any) {
            let shouldEncrypt = false;
            if (typeof condition === 'boolean') {
                shouldEncrypt = condition;
            } else if (typeof condition === 'function') {
                shouldEncrypt = condition(req, res, data);
            }

            if (shouldEncrypt) {
                const clientPublicKey = req.headers['x-client-public-key'] as string;
                if (clientPublicKey) {
                    try {
                        const dataSize = JSON.stringify(data).length;
                        
                        logger.debug(`Encrypting response (${dataSize} bytes)`);
                        
                        // Utiliser le chiffrement hybride pour toutes les données
                        // C'est plus sûr et plus flexible
                        const encrypted = encryptHybrid(data, clientPublicKey);
                        
                        logger.debug('Data encrypted successfully with hybrid encryption');
                        return originalSend.call(this, encrypted);
                        
                    } catch (error) {
                        logger.error('Encryption failed:', error);
                        res.status(500);
                        return originalSend.call(this, { 
                            error: 'Failed to encrypt response with client public key.',
                            details: error instanceof Error ? error.message : 'Unknown error'
                        });
                    }
                } else {
                    res.status(400);
                    return originalSend.call(this, { 
                        error: 'Asymmetric encryption is required for this endpoint. Missing X-Client-Public-Key header.' 
                    });
                }
            }
            return originalSend.call(this, data);
        };
    };
};


export const encryptSensitiveDataHook = encryptResponse((req, res, data) => {
  const collectionName = (req.params as any).collection;
  const dbName = (req.params as any).db;
  const sensitiveCollections = process.env.SENSITIVE_COLLECTIONS
    ? process.env.SENSITIVE_COLLECTIONS.split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  return (
    (!!collectionName && sensitiveCollections.includes(collectionName)) ||
    (!!dbName && sensitiveCollections.includes(dbName))
  );
});

export const encryptServerInfoHook = encryptResponse((req, res, data) => {
  const sensitiveCollections = process.env.SENSITIVE_COLLECTIONS
    ? process.env.SENSITIVE_COLLECTIONS.split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  
  // Chiffrer si 'server_info' est dans SENSITIVE_COLLECTIONS
  return sensitiveCollections.includes('server_info');
});
