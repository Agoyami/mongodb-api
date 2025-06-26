import jwt from 'jsonwebtoken';
import { TokenPayload } from '../types/auth.types';

export class TokenService {
  private static instance: TokenService;
  private readonly secret: string;
  private readonly adminSecret: string;

  private constructor() {
    this.secret = process.env.JWT_SECRET || 'your-secret-key';
    this.adminSecret = process.env.JWT_ADMIN_SECRET || 'admin-secret-key';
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