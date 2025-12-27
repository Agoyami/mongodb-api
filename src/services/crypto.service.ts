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

import crypto from 'crypto';

export class CryptoService {
  private static instance: CryptoService;
  private algorithm = 'aes-256-gcm';
  private key: Buffer;

  private constructor() {

    const secretKey = process.env.CRYPTO_KEY;
    
    if (!secretKey) {
      throw new Error(
        'CRYPTO_KEY must be set in environment variables. ' +
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
      );
    }

    // Vérifier que la clé fait bien 64 caractères hex (32 bytes)
    if (secretKey.length !== 64) {
      throw new Error(
        'CRYPTO_KEY must be 64 hexadecimal characters (32 bytes). ' +
        `Current length: ${secretKey.length}`
      );
    }

    this.key = Buffer.from(secretKey, 'hex');
  }

  static getInstance(): CryptoService {
    if (!CryptoService.instance) {
      CryptoService.instance = new CryptoService();
    }
    return CryptoService.instance;
  }

  encrypt(data: any): { encrypted: string; iv: string; authTag: string } {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);

    let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
    encrypted += cipher.final('hex');

    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: (cipher as any).getAuthTag().toString('hex')
    };
  }

  decrypt(encrypted: string, iv: string, authTag: string): any {
    const decipher = crypto.createDecipheriv(
      this.algorithm,
      this.key,
      Buffer.from(iv, 'hex')
    );
    (decipher as any).setAuthTag(Buffer.from(authTag, 'hex'));

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return JSON.parse(decrypted);
  }
}