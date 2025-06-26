import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../middleware/authenticate';
import { DatabaseService } from '../services/database.service';
import { ObjectId, MongoServerError, Sort } from 'mongodb';
import { encryptResponse } from '../middleware/encrypt.middleware';
import Joi from 'joi';
import { logger } from '../config/logger';

const router = Router();

const handleMongoError = (error: any, res: Response) => {
    logger.error('MongoDB Error:', error);
    if (error instanceof MongoServerError) {
        switch (error.code) {
            case 11000:
                return res.status(409).json({
                    error: 'Duplicate key error',
                    details: {
                        message: error.message,
                        keyPattern: error.keyPattern,
                        keyValue: error.keyValue
                    }
                });
            default:
                return res.status(500).json({
                    error: 'Database error',
                    code: error.code,
                    details: error.message
                });
        }
    }
    return res.status(500).json({
        error: 'Unknown error',
        details: error.message
    });
};

const dbCollectionSchema = Joi.object({
    db: Joi.string().alphanum().min(1).required(),
    collection: Joi.string().alphanum().min(1).required(),
});

const documentBodySchema = Joi.object().keys({
    _id: Joi.forbidden().messages({ 'any.unknown': 'The _id field is not allowed in the request body. It is derived from the URL or generated automatically.' }),
}).unknown(true);

const mongoFilterSchema = Joi.object().pattern(Joi.string(), Joi.any());
const mongoProjectionSchema = Joi.object().pattern(Joi.string(), Joi.number().valid(0, 1));
const mongoSortSchema = Joi.object().pattern(Joi.string(), Joi.number().valid(-1, 1));

const queryParamsSchema = Joi.object({
    filter: Joi.string().custom((value, helpers) => {
        try {
            JSON.parse(value);
            return value;
        } catch (e) {
            return helpers.error('any.invalid', { message: 'Invalid JSON string for filter' });
        }
    }, 'JSON string for filter').default('{}'),
    projection: Joi.string().custom((value, helpers) => {
        try {
            JSON.parse(value);
            return value;
        } catch (e) {
            return helpers.error('any.invalid', { message: 'Invalid JSON string for projection' });
        }
    }, 'JSON string for projection').default('{}'),
    sort: Joi.string().custom((value, helpers) => {
        try {
            JSON.parse(value);
            return value;
        } catch (e) {
            return helpers.error('any.invalid', { message: 'Invalid JSON string for sort' });
        }
    }, 'JSON string for sort').default('{}'),
    limit: Joi.number().integer().min(0),
    skip: Joi.number().integer().min(0),
    page: Joi.number().integer().min(1).default(1),
    pageSize: Joi.number().integer().min(1).max(100).default(10),
    field: Joi.string().trim().min(1),
    query: Joi.string().custom((value, helpers) => {
        try {
            JSON.parse(value);
            return value;
        } catch (e) {
            return helpers.error('any.invalid', { message: 'Invalid JSON string for query' });
        }
    }, 'JSON string for query').default('{}')
}).unknown(true);

const createIndexSchema = Joi.object({
    field: Joi.object().pattern(Joi.string().min(1), Joi.number().valid(1, -1)).required(),
    options: Joi.object({
        unique: Joi.boolean(),
        name: Joi.string().trim().min(1),
        background: Joi.boolean(),
        sparse: Joi.boolean(),
    }).unknown(true)
}).required();

const deleteIndexSchema = Joi.object({
    name: Joi.string().trim().min(1).required()
}).required();

const validate = (schema: Joi.ObjectSchema, property: 'body' | 'params' | 'query') => {
    return (req: Request, res: Response, next: NextFunction) => {
        const validationResult = schema.validate(req[property], { abortEarly: false });
        if (validationResult.error) {
            const errors = validationResult.error.details.map(detail => detail.message);
            return res.status(400).json({
                error: 'Validation Error',
                details: errors
            });
        }
        next();
    };
};

declare module 'express-serve-static-core' {
    interface Request {
        validatedQueryParams?: {
            filter?: object;
            projection?: object;
            sort?: object;
            limit?: number;
            skip?: number;
            page?: number;
            pageSize?: number;
            field?: string;
            query?: object;
        };
    }
}

export const parseAndValidateQueryParams = (req: Request, res: Response, next: NextFunction) => {
    const { value, error } = queryParamsSchema.validate(req.query, {
        abortEarly: false,
        stripUnknown: true,
        convert: true
    });
    if (error) {
        return res.status(400).json({
            error: 'Validation Error',
            details: error.details.map(d => d.message)
        });
    }
    const validatedParams: Request['validatedQueryParams'] = {};
    Object.assign(validatedParams, value);
    try {
        if (typeof validatedParams.filter === 'string') {
            validatedParams.filter = JSON.parse(validatedParams.filter);
        } else if (validatedParams.filter === undefined) {
            validatedParams.filter = {};
        }
        if (typeof validatedParams.projection === 'string') {
            validatedParams.projection = JSON.parse(validatedParams.projection);
        } else if (validatedParams.projection === undefined) {
            validatedParams.projection = {};
        }
        if (typeof validatedParams.sort === 'string') {
            validatedParams.sort = JSON.parse(validatedParams.sort);
        } else if (validatedParams.sort === undefined) {
            validatedParams.sort = {};
        }
        if (typeof validatedParams.query === 'string') {
            validatedParams.query = JSON.parse(validatedParams.query);
        } else if (validatedParams.query === undefined) {
            validatedParams.query = {};
        }
    } catch (e) {
        logger.error('Error parsing JSON query parameters for validatedQueryParams:', e);
        return res.status(400).json({
            error: 'Invalid JSON in query parameters after validation',
            details: (e as Error).message
        });
    }
    req.validatedQueryParams = validatedParams;
    next();
};

const deleteByIdParamsSchema = Joi.object({
    db: Joi.string().trim().min(1).required(),
    collection: Joi.string().trim().min(1).required(),
    id: Joi.string().alphanum().length(24).required()
});

router.use(authenticate);

router.get(
    '/:db/:collection/indexes',
    validate(dbCollectionSchema, 'params'),
    async (req, res) => {
        try {
            const { db, collection } = req.params;
            const dbInstance = DatabaseService.getInstance().getDatabase(db);
            const indexes = await dbInstance.collection(collection).indexes();
            res.json({ indexes });
        } catch (error) {
            handleMongoError(error, res);
        }
    }
);

router.post(
    '/:db/:collection/indexes',
    validate(dbCollectionSchema, 'params'),
    validate(createIndexSchema, 'body'),
    async (req, res) => {
        try {
            const { db, collection } = req.params;
            const { field, options } = req.body;
            const dbInstance = DatabaseService.getInstance().getDatabase(db);
            const indexName = await dbInstance.collection(collection).createIndex(field, options);
            res.status(201).json({
                message: 'Index created successfully',
                indexName: indexName,
            });
        } catch (error) {
            handleMongoError(error, res);
        }
    }
);

router.post('/:db/:collection', validate(dbCollectionSchema, 'params'), async (req, res) => {
    try {
        const { db, collection } = req.params;
        const document = req.body;
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const result = await dbInstance.collection(collection).insertOne(document);
        res.status(201).json({
            message: 'Document inserted',
            insertedId: result.insertedId
        });
    } catch (error) {
        handleMongoError(error, res);
    }
});

router.post('/:db/:collection/many', validate(dbCollectionSchema, 'params'), async (req, res) => {
    try {
        const { db, collection } = req.params;
        const documents = req.body;
        if (!Array.isArray(documents)) {
            return res.status(400).json({ error: 'Body must be an array of documents' });
        }
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const result = await dbInstance.collection(collection).insertMany(documents);
        res.status(201).json({
            message: `${result.insertedCount} documents inserted`,
            insertedCount: result.insertedCount,
            insertedIds: result.insertedIds
        });
    } catch (error) {
        handleMongoError(error, res);
    }
});

router.get(
    '/:db/:collection',
    validate(dbCollectionSchema, 'params'),
    parseAndValidateQueryParams,
    encryptResponse((req, res, data) => {
        const collectionName = req.params.collection;
        const dbName = req.params.db;
        const sensitiveCollections = process.env.SENSITIVE_COLLECTIONS
            ? process.env.SENSITIVE_COLLECTIONS.split(',').map(s => s.trim()).filter(Boolean)
            : [];
        return (!!collectionName && sensitiveCollections.includes(collectionName)) ||
            (!!dbName && sensitiveCollections.includes(dbName));
    }),
    async (req: Request, res: Response) => {
        try {
            const { db, collection } = req.params;
            const filter = req.validatedQueryParams?.filter || {};
            const projection = req.validatedQueryParams?.projection || {};
            const sort = req.validatedQueryParams?.sort || {};
            const page = req.validatedQueryParams?.page || 1;
            const pageSize = req.validatedQueryParams?.pageSize || 10;
            const skip = (page - 1) * pageSize;
            const dbInstance = DatabaseService.getInstance().getDatabase(db);
            const cursor = dbInstance.collection(collection)
                .find(filter)
                .project(projection)
                .skip(skip)
                .limit(pageSize);
            if (sort && Object.keys(sort).length > 0) {
                cursor.sort(sort as Sort);
            }
            const documents = await cursor.toArray();
            const totalDocuments = await dbInstance.collection(collection).countDocuments(filter);
            const totalPages = Math.ceil(totalDocuments / pageSize);
            res.json({
                data: documents,
                pagination: {
                    totalDocuments,
                    totalPages,
                    currentPage: page,
                    pageSize,
                    hasNextPage: page < totalPages,
                    hasPrevPage: page > 1
                }
            });
        } catch (error) {
            handleMongoError(error, res);
        }
    }
);

router.get(
    '/:db/:collection/count',
    validate(dbCollectionSchema, 'params'),
    parseAndValidateQueryParams,
    encryptResponse((req, res, data) => {
        const collectionName = req.params.collection;
        const dbName = req.params.db;
        const sensitiveCollections = process.env.SENSITIVE_COLLECTIONS
            ? process.env.SENSITIVE_COLLECTIONS.split(',').map(s => s.trim()).filter(Boolean)
            : [];
        return (!!collectionName && sensitiveCollections.includes(collectionName)) ||
            (!!dbName && sensitiveCollections.includes(dbName));
    }),
    async (req: Request, res: Response) => {
        try {
            const { db, collection } = req.params;
            const filter = req.validatedQueryParams?.filter || {};
            const dbInstance = DatabaseService.getInstance().getDatabase(db);
            const count = await dbInstance.collection(collection).countDocuments(filter);
            res.json({ count });
        } catch (error) {
            handleMongoError(error, res);
        }
    }
);

router.get(
    '/:db/:collection/distinct',
    parseAndValidateQueryParams,
    encryptResponse((req, res, data) => {
        const collectionName = req.params.collection;
        const dbName = req.params.db;
        const sensitiveCollections = process.env.SENSITIVE_COLLECTIONS
            ? process.env.SENSITIVE_COLLECTIONS.split(',').map(s => s.trim()).filter(Boolean)
            : [];
        return (!!collectionName && sensitiveCollections.includes(collectionName)) ||
            (!!dbName && sensitiveCollections.includes(dbName));
    }),
    async (req: Request, res: Response) => {
        try {
            const { db, collection } = req.params;
            const field = req.validatedQueryParams?.field as string;
            const query = req.validatedQueryParams?.query || {};
            if (!field) {
                return res.status(400).json({ error: 'Field parameter is required for distinct' });
            }
            const dbInstance = DatabaseService.getInstance().getDatabase(db);
            const values = await dbInstance.collection(collection).distinct(field, query);
            res.json({ values });
        } catch (error) {
            handleMongoError(error, res);
        }
    }
);

router.get(
    '/:db/:collection/:id',
    validate(dbCollectionSchema.keys({
        id: Joi.string().hex().length(24).required()
    }).options({ stripUnknown: true }), 'params'),
    encryptResponse((req, res, data) => {
        const collectionName = req.params.collection;
        const dbName = req.params.db;
        const sensitiveCollections = process.env.SENSITIVE_COLLECTIONS
            ? process.env.SENSITIVE_COLLECTIONS.split(',').map(s => s.trim()).filter(Boolean)
            : [];
        return (!!collectionName && sensitiveCollections.includes(collectionName)) ||
            (!!dbName && sensitiveCollections.includes(dbName));
    }),
    async (req: Request, res: Response) => {
        try {
            const { db, collection, id } = req.params;
            const projection = req.validatedQueryParams?.projection || {};
            const dbInstance = DatabaseService.getInstance().getDatabase(db);
            const document = await dbInstance.collection(collection)
                .findOne({ _id: new ObjectId(id) }, { projection });
            if (!document) {
                return res.status(404).json({ error: 'Document not found' });
            }
            res.json(document);
        } catch (error) {
            handleMongoError(error, res);
        }
    }
);

router.put('/:db/:collection/:id',
    validate(dbCollectionSchema.keys({
        id: Joi.string().hex().length(24).required()
    }).options({ stripUnknown: true }), 'params'),
    validate(documentBodySchema, 'body'),
    async (req, res) => {
        try {
            const { db, collection, id } = req.params;
            const update = req.body;
            const dbInstance = DatabaseService.getInstance().getDatabase(db);
            const result = await dbInstance.collection(collection)
                .updateOne(
                    { _id: new ObjectId(id) },
                    update
                );
            if (result.matchedCount === 0) {
                return res.status(404).json({ error: 'Document not found' });
            }
            res.json({
                message: 'Document updated',
                modifiedCount: result.modifiedCount,
                matchedCount: result.matchedCount
            });
        } catch (error) {
            handleMongoError(error, res);
        }
    }
);

router.put('/:db/:collection', validate(dbCollectionSchema, 'params'), validate(dbCollectionSchema, 'params'),
    validate(documentBodySchema, 'body'), async (req, res) => {
        try {
            const { db, collection } = req.params;
            const { filter, update } = req.body;
            if (!filter || !update) {
                return res.status(400).json({ error: 'Filter and update documents are required' });
            }
            const dbInstance = DatabaseService.getInstance().getDatabase(db);
            const result = await dbInstance.collection(collection)
                .updateMany(filter, { $set: update });
            res.json({
                message: `${result.modifiedCount} documents updated`,
                modifiedCount: result.modifiedCount,
                matchedCount: result.matchedCount
            });
        } catch (error) {
            handleMongoError(error, res);
        }
    });

router.delete(
    '/:db/:collection/indexes',
    validate(dbCollectionSchema, 'params'),
    validate(deleteIndexSchema, 'body'),
    async (req, res) => {
        try {
            const { db, collection } = req.params;
            const { name } = req.body;
            const dbInstance = DatabaseService.getInstance().getDatabase(db);
            const result = await dbInstance.collection(collection).dropIndex(name);
            res.json({
                message: 'Index deleted successfully',
                result: result,
            });
        } catch (error) {
            handleMongoError(error, res);
        }
    }
);

router.delete(
    '/:db/:collection/:id',
    validate(deleteByIdParamsSchema, 'params'),
    async (req, res) => {
        try {
            const { db, collection, id } = req.params;
            const dbInstance = DatabaseService.getInstance().getDatabase(db);
            const result = await dbInstance.collection(collection).deleteOne({ _id: new ObjectId(id) });
            if (result.deletedCount === 0) {
                return res.status(404).json({ error: 'Document not found' });
            }
            res.json({
                message: 'Document deleted successfully',
                deletedCount: result.deletedCount
            });
        } catch (error) {
            handleMongoError(error, res);
        }
    }
);

router.delete('/:db/:collection', validate(dbCollectionSchema, 'params'), async (req, res) => {
    try {
        const { db, collection } = req.params;
        const { filter } = req.query;
        if (!filter) {
            return res.status(400).json({ error: 'Filter is required for deleteMany' });
        }
        const dbInstance = DatabaseService.getInstance().getDatabase(db);
        const result = await dbInstance.collection(collection)
            .deleteMany(JSON.parse(String(filter)));
        res.json({
            message: `${result.deletedCount} documents deleted`,
            deletedCount: result.deletedCount
        });
    } catch (error) {
        handleMongoError(error, res);
    }
});

router.post(
    '/:db/:collection/aggregate',
    validate(dbCollectionSchema, 'params'),
    encryptResponse((req, res, data) => {
        const collectionName = req.params.collection;
        const sensitiveCollections = process.env.SENSITIVE_COLLECTIONS
            ? process.env.SENSITIVE_COLLECTIONS.split(',').map(s => s.trim()).filter(Boolean)
            : [];
        return !!collectionName && sensitiveCollections.includes(collectionName);
    }),
    async (req: Request, res: Response) => {
        try {
            const { db, collection } = req.params;
            const pipeline = req.body;

            if (!Array.isArray(pipeline)) {
                return res.status(400).json({ error: 'Aggregation pipeline must be an array' });
            }
            logger.debug(`Executing aggregation for ${db}.${collection}.`);

            const dbInstance = DatabaseService.getInstance().getDatabase(db);
            const result = await dbInstance.collection(collection).aggregate(pipeline).toArray();

            res.json({ data: result });
        } catch (error) {
            handleMongoError(error, res);
        }
    }
);

export default router;