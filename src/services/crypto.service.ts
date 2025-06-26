import crypto from 'crypto';

/**
 * Description placeholder
 *
 * @export
 * @class CryptoService
 * @typedef {CryptoService}
 */
export class CryptoService {
  /**
 * Description placeholder
 *
 * @private
 * @static
 * @type {CryptoService}
 */
  private static instance: CryptoService;
  /**
 * Description placeholder
 *
 * @private
 * @type {string}
 */
  private algorithm = 'aes-256-gcm';
  /**
 * Description placeholder
 *
 * @private
 * @type {Buffer}
 */
  private key: Buffer;

  /**
 * Creates an instance of CryptoService.
 *
 * @constructor
 * @private
 */
  private constructor() {
    const secretKey = process.env.CRYPTO_KEY || crypto.randomBytes(32).toString('hex');
    this.key = Buffer.from(secretKey, 'hex');
  }

  /**
 * Description placeholder
 *
 * @static
 * @returns {CryptoService} 
 */
  static getInstance(): CryptoService {
    if (!CryptoService.instance) {
      CryptoService.instance = new CryptoService();
    }
    return CryptoService.instance;
  }

  /**
 * Description placeholder
 *
 * @param {*} data 
 * @returns {{ encrypted: string; iv: string; authTag: string }} 
 */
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

  /**
 * Description placeholder
 *
 * @param {string} encrypted 
 * @param {string} iv 
 * @param {string} authTag 
 * @returns {*} 
 */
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