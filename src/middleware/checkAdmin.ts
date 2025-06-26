import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types/auth.types';

export const checkAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.auth?.isAdmin) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Admin access required'
    });
  }
  next();
};