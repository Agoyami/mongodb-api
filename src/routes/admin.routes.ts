import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { checkAdmin } from '../middleware/checkAdmin';
import { DatabaseService } from '../services/database.service';
import { encryptResponse } from '../middleware/encrypt.middleware';
import Joi from 'joi';
import { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger';

const router = Router();

const validateDbParam = (req: Request, res: Response, next: NextFunction) => {
    const schema = Joi.object({
        db: Joi.string().trim().min(1).required()
    });
    const { error } = schema.validate(req.params);
    if (error) {
        return res.status(400).json({
            error: 'Validation Error',
            message: `Invalid database name parameter: ${error.details[0].message}`
        });
    }
    next();
};


router.use(authenticate, checkAdmin);

router.get(
    '/databases',
    encryptResponse((req, res, data) => {
        const sensitiveCollections = process.env.SENSITIVE_COLLECTIONS
            ? process.env.SENSITIVE_COLLECTIONS.split(',').map(s => s.trim())
            : [];
        return process.env.ENABLE_ENCRYPTION === 'true' && sensitiveCollections.includes('databases_list');
    }),
    async (req, res) => {
        try {
            const dbInstance = DatabaseService.getInstance().getDatabase('admin');
            const admin = dbInstance.admin();
            const dbs = await admin.listDatabases();
            logger.debug('Listed databases.');
            res.json({ databases: dbs.databases });
        } catch (error: any) {
            logger.error('Erreur de listage des bases', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: 'Failed to list databases',
                details: error.message || 'An unexpected error occurred'
            });
        }
    }
);

router.get(
    '/info',
    encryptResponse((req, res, data) => {
        const sensitiveCollectionsArray = process.env.SENSITIVE_COLLECTIONS
            ? process.env.SENSITIVE_COLLECTIONS.split(',').map(s => s.trim())
            : [];
        return process.env.ENABLE_ENCRYPTION === 'true' && sensitiveCollectionsArray.includes('server_info');
    }),
    async (req, res) => {
        try {
            const dbInstance = DatabaseService.getInstance().getDatabase('admin');
            const buildInfo = await dbInstance.admin().buildInfo();
            logger.debug('Retrieved server info.');
            res.json({
                version: buildInfo.version,
                gitVersion: buildInfo.gitVersion,
                sysInfo: buildInfo.sysInfo,
                bits: buildInfo.bits,
                debug: buildInfo.debug,
            });
        } catch (error: any) {
            logger.error('Error retrieving server information', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: 'Failed to retrieve server information',
                details: error.message || 'An unexpected error occurred'
            });
        }
    }
);

export default router;