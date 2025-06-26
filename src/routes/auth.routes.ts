import { Router } from 'express';
import { AdminAuthService } from '../services/admin-auth.service';
import { TokenService } from '../services/token.service';
import { encryptResponse } from '../middleware/encrypt.middleware';

const router = Router();

router.post('/token', (req, res) => {
  const { clientId, permissions } = req.body;
  if (!clientId || !permissions) {
    return res.status(400).json({ error: 'clientId et permissions requis' });
  }
  try {
    const token = TokenService.getInstance().generateToken(clientId, permissions);
    res.json({ token });
  } catch (error) {
    res.status(401).json({ error: 'Échec de génération du token' });
  }
});

router.post('/admin/login',
  encryptResponse((req, res, data) => {
    const sensitiveCollections = process.env.SENSITIVE_COLLECTIONS
      ? process.env.SENSITIVE_COLLECTIONS.split(',').map(s => s.trim())
      : [];
    return process.env.ENABLE_ENCRYPTION === 'true' && sensitiveCollections.includes('admin_login_response');
  }),
  async (req, res) => {
    const { username, password, ownerKey } = req.body;
    if (!username || !password || !ownerKey) {
      return res.status(400).json({
        error: 'Données manquantes',
        details: {
          username: !username,
          password: !password,
          ownerKey: !ownerKey
        }
      });
    }
    try {
      const token = await AdminAuthService.getInstance().validateAdmin({
        username,
        password,
        ownerKey
      });
      if (!token) {
        return res.status(401).json({
          error: 'Identifiants invalides'
        });
      }
      res.json({ token });
    } catch (error) {
      res.status(500).json({ error: 'Erreur serveur lors de l\'authentification' });
    }
  });

export default router;