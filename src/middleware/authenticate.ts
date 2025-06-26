import { Response, NextFunction } from 'express';
import { TokenService } from '../services/token.service';
import { AuthRequest, TokenPayload } from '../types/auth.types';
import { logger } from '../config/logger';

export const authenticate = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void | Response> => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'No valid authentication token provided'
            });
        }

        const token = authHeader.split(' ')[1];
        if (!token) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Token is required'
            });
        }

        try {
            const decoded: TokenPayload = TokenService.getInstance().verifyToken(token);
            req.auth = decoded;
            next();
        } catch (error) {
            logger.error('[Authenticate Middleware] Invalid token error:', error);
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Invalid token'
            });
        }
    } catch (error) {
        logger.error('[Authenticate Middleware] General authentication error:', error);
        return res.status(500).json({
            error: 'Internal Server Error',
            message: 'Authentication failed'
        });
    }
};