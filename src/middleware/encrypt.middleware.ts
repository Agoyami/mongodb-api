// src/middleware/encrypt.middleware.ts (VERSION FINALE)
import { Request, Response, NextFunction } from 'express';
import { CryptoService } from '../services/crypto.service';
import { logger } from '../config/logger';
import * as crypto from 'node:crypto';
import { Buffer } from 'buffer';

type ShouldEncryptCondition = boolean | ((req: Request, res: Response, data: any) => boolean);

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
    return (req: Request, res: Response, next: NextFunction) => {
        const originalJson = res.json;

        res.json = function (data: any) {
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
                        const encryptedString = encryptAsymmetrically(data, clientPublicKey);
                        return originalJson.call(this, encryptedString);
                    } catch (error) {
                        res.status(500);
                        return originalJson.call(this, { error: 'Failed to encrypt response with client public key.' });
                    }
                } else {
                    res.status(400);
                    return originalJson.call(this, { error: 'Asymmetric encryption is required for this endpoint. Missing X-Client-Public-Key header.' });
                }
            }
            return originalJson.call(this, data);
        };

        next();
    };
};