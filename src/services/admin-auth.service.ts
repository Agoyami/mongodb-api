import bcrypt from 'bcrypt';
import { TokenService } from './token.service';
import { AdminCredentials } from '../types/auth.types';


export class AdminAuthService {
  private static instance: AdminAuthService;
  private readonly adminUsers: Map<string, {
    passwordHash: string;
    ownerKey: string;
  }>;

  private constructor() {
    const adminPassword = process.env.ADMIN_PASSWORD;
    const ownerKey = process.env.OWNER_KEY;

    if (!adminPassword || !ownerKey) {
        throw new Error('ADMIN_PASSWORD and OWNER_KEY must be set in environment variables to run the application securely.');
    }
    
    this.adminUsers = new Map();
    this.adminUsers.set('admin', {
      passwordHash: bcrypt.hashSync(adminPassword, 10),
      ownerKey: ownerKey
    });
  }

  static getInstance(): AdminAuthService {
    if (!AdminAuthService.instance) {
      AdminAuthService.instance = new AdminAuthService();
    }
    return AdminAuthService.instance;
  }

  async validateAdmin(credentials: AdminCredentials): Promise<string | null> {
    const user = this.adminUsers.get(credentials.username);
    if (!user) return null;
    const isValidPassword = await bcrypt.compare(credentials.password, user.passwordHash);
    const isValidOwnerKey = credentials.ownerKey === user.ownerKey;
    if (isValidPassword && isValidOwnerKey) {
      return TokenService.getInstance().generateToken(
        credentials.username,
        ['admin', 'read', 'write'],
        true
      );
    }
    return null;
  }
}