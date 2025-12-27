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

import Joi from "joi";
import { FastifyRequest, FastifyReply } from "fastify";
import { logger } from "../config/logger";

// =====================================================
// SCHEMAS DE BASE RÉUTILISABLES
// =====================================================

export const dbCollectionSchema = Joi.object({
  db: Joi.string().alphanum().min(1).required(),
  collection: Joi.string().alphanum().min(1).required(),
});

export const dbCollectionWithIdSchema = Joi.object({
  db: Joi.string().alphanum().min(1).required(),
  collection: Joi.string().alphanum().min(1).required(),
  id: Joi.string().hex().length(24).required(),
});

export const dbParamSchema = Joi.object({
  db: Joi.string().alphanum().min(1).required(),
});

// =====================================================
// VALIDATION DES OPÉRATEURS MONGODB (SÉCURITÉ)
// =====================================================

const ALLOWED_QUERY_OPERATORS = [
  '$eq', '$ne', '$gt', '$gte', '$lt', '$lte',
  '$in', '$nin', '$exists', '$type', '$regex',
  '$and', '$or', '$not', '$nor',
  '$elemMatch', '$size', '$all'
];

const ALLOWED_UPDATE_OPERATORS = [
  '$set', '$unset', '$inc', '$mul',
  '$min', '$max', '$currentDate',
  '$push', '$pull', '$addToSet', '$pop'
];

// Fonction pour valider récursivement les opérateurs
const validateOperators = (obj: any, allowedOps: string[], path = ''): string | null => {
  if (typeof obj !== 'object' || obj === null) return null;
  
  for (const [key, value] of Object.entries(obj)) {
    const currentPath = path ? `${path}.${key}` : key;
    
    // Si c'est un opérateur MongoDB
    if (key.startsWith('$')) {
      if (!allowedOps.includes(key)) {
        return `Opérateur interdit: ${key} à ${currentPath}`;
      }
    }
    
    // Validation récursive
    if (typeof value === 'object' && value !== null) {
      const error = validateOperators(value, allowedOps, currentPath);
      if (error) return error;
    }
  }
  
  return null;
};

// Custom validator pour filter/query
const safeMongoQueryValidator = (value: any, helpers: Joi.CustomHelpers) => {
  const error = validateOperators(value, ALLOWED_QUERY_OPERATORS);
  if (error) {
    return helpers.error('any.invalid', { message: error });
  }
  return value;
};

// Custom validator pour update
const safeMongoUpdateValidator = (value: any, helpers: Joi.CustomHelpers) => {
  const error = validateOperators(value, ALLOWED_UPDATE_OPERATORS);
  if (error) {
    return helpers.error('any.invalid', { message: error });
  }
  return value;
};

// =====================================================
// SCHEMAS POUR BODY
// =====================================================

export const documentBodySchema = Joi.object()
  .keys({
    _id: Joi.forbidden().messages({
      "any.unknown": "Le champ _id n'est pas autorisé dans le body. Il est dérivé de l'URL ou généré automatiquement.",
    }),
  })
  .pattern(
    Joi.string().pattern(/^(?!\$).*(?<!\$)$/), 
    Joi.any()
  )
  .unknown(true)
  .messages({
    'object.pattern.match': 'Les clés ne peuvent pas commencer par $'
  });

export const updateOneBodySchema = Joi.object()
  .custom(safeMongoUpdateValidator)
  .required();

export const updateManyBodySchema = Joi.object({
  filter: Joi.object().custom(safeMongoQueryValidator).required(),
  update: Joi.object().custom(safeMongoUpdateValidator).required(),
}).required();

export const replaceDocumentBodySchema = Joi.object({
  document: documentBodySchema.required(),
}).required();

export const createIndexBodySchema = Joi.object({
  field: Joi.object()
    .pattern(Joi.string().min(1), Joi.number().valid(1, -1))
    .required(),
  options: Joi.object({
    unique: Joi.boolean(),
    name: Joi.string().trim().min(1),
    background: Joi.boolean(),
    sparse: Joi.boolean(),
  }).unknown(true),
}).required();

export const deleteIndexBodySchema = Joi.object({
  name: Joi.string().trim().min(1).required(),
}).required();

export const createTextIndexBodySchema = Joi.object({
  fields: Joi.object()
    .pattern(Joi.string().min(1), Joi.string().valid('text'))
    .required()
}).required();

export const findOneAndUpdateBodySchema = Joi.object({
  filter: Joi.object().custom(safeMongoQueryValidator).required(),
  update: Joi.object().custom(safeMongoUpdateValidator).required(),
  options: Joi.object().unknown(true).optional(),
}).required();

export const findOneAndDeleteBodySchema = Joi.object({
  filter: Joi.object().custom(safeMongoQueryValidator).required(),
}).required();

export const upsertBodySchema = Joi.object({
  filter: Joi.object().custom(safeMongoQueryValidator).required(),
  update: Joi.object()
    .pattern(
      Joi.string().pattern(/^(?!\$).*(?<!\$)$/),
      Joi.any()
    )
    .required(),
}).required();

export const bulkWriteBodySchema = Joi.object({
  operations: Joi.array()
    .items(
      Joi.object({
        insertOne: Joi.object({ document: documentBodySchema }),
        updateOne: Joi.object({
          filter: Joi.object().custom(safeMongoQueryValidator),
          update: Joi.object().custom(safeMongoUpdateValidator),
          upsert: Joi.boolean()
        }),
        updateMany: Joi.object({
          filter: Joi.object().custom(safeMongoQueryValidator),
          update: Joi.object().custom(safeMongoUpdateValidator),
          upsert: Joi.boolean()
        }),
        deleteOne: Joi.object({
          filter: Joi.object().custom(safeMongoQueryValidator)
        }),
        deleteMany: Joi.object({
          filter: Joi.object().custom(safeMongoQueryValidator)
        }),
        replaceOne: Joi.object({
          filter: Joi.object().custom(safeMongoQueryValidator),
          replacement: documentBodySchema,
          upsert: Joi.boolean()
        })
      }).xor('insertOne', 'updateOne', 'updateMany', 'deleteOne', 'deleteMany', 'replaceOne')
    )
    .min(1)
    .required(),
  options: Joi.object({
    ordered: Joi.boolean(),
    bypassDocumentValidation: Joi.boolean()
  }).optional()
}).required();

export const deleteByIdParamSchema = Joi.object({
  db: Joi.string().alphanum().min(1).required(),
  collection: Joi.string().alphanum().min(1).required(),
  id: Joi.string().hex().length(24).required()
}).required();

export const aggregateBodySchema = Joi.array()
  .items(
    Joi.object().pattern(
      Joi.string(),
      Joi.any()
    )
  )
  .min(1)
  .required();

export const adminLoginBodySchema = Joi.object({
  username: Joi.string().trim().min(1).required(),
  password: Joi.string().min(1).required(),
  ownerKey: Joi.string().min(1).required(),
}).required();

export const tokenBodySchema = Joi.object({
  clientId: Joi.string().trim().min(1).required(),
  permissions: Joi.array().items(Joi.string()).min(1).required(),
}).required();

export const createCollectionBodySchema = Joi.object({
  db: Joi.string().alphanum().min(1).required(),
  collection: Joi.string().alphanum().min(1).required(),
}).required();

export const dropCollectionBodySchema = Joi.object({
  db: Joi.string().alphanum().min(1).required(),
  collection: Joi.string().alphanum().min(1).required(),
}).required();

export const updateCollectionBodySchema = Joi.object({
  db: Joi.string().alphanum().min(1).required(),
  collection: Joi.string().alphanum().min(1).required(),
  newCollectionName: Joi.string().alphanum().min(1).required(),
}).required();

export const listCollectionsBodySchema = Joi.object({
  db: Joi.string().alphanum().min(1).required(),
}).required();

// =====================================================
// SCHEMAS POUR QUERY PARAMS
// =====================================================

export const queryParamsSchema = Joi.object({
  filter: Joi.string()
    .custom((value, helpers) => {
      try {
        const parsed = JSON.parse(value);
        const error = validateOperators(parsed, ALLOWED_QUERY_OPERATORS);
        if (error) {
          return helpers.error('any.invalid', { message: error });
        }
        return value;
      } catch (e) {
        return helpers.error("any.invalid", {
          message: "JSON invalide pour filter",
        });
      }
    }, "JSON string pour filter"),
    
  projection: Joi.string()
    .custom((value, helpers) => {
      try {
        JSON.parse(value);
        return value;
      } catch (e) {
        return helpers.error("any.invalid", {
          message: "JSON invalide pour projection",
        });
      }
    }, "JSON string pour projection"),
    
  sort: Joi.string()
    .custom((value, helpers) => {
      try {
        JSON.parse(value);
        return value;
      } catch (e) {
        return helpers.error("any.invalid", {
          message: "JSON invalide pour sort",
        });
      }
    }, "JSON string pour sort"),
    
  limit: Joi.number().integer().min(0),
  skip: Joi.number().integer().min(0),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
  field: Joi.string().trim().min(1),
  
  query: Joi.string()
    .custom((value, helpers) => {
      try {
        const parsed = JSON.parse(value);
        const error = validateOperators(parsed, ALLOWED_QUERY_OPERATORS);
        if (error) {
          return helpers.error('any.invalid', { message: error });
        }
        return value;
      } catch (e) {
        return helpers.error("any.invalid", {
          message: "JSON invalide pour query",
        });
      }
    }, "JSON string pour query"),
}).unknown(true);

export const deleteManyQuerySchema = Joi.object({
  filter: Joi.string()
    .custom((value, helpers) => {
      try {
        const parsed = JSON.parse(value);
        const error = validateOperators(parsed, ALLOWED_QUERY_OPERATORS);
        if (error) {
          return helpers.error('any.invalid', { message: error });
        }
        return value;
      } catch (e) {
        return helpers.error("any.invalid", {
          message: "JSON invalide pour filter",
        });
      }
    }, "JSON string pour filter")
    .required(),
}).unknown(false);

export const textSearchQuerySchema = Joi.object({
  text: Joi.string().trim().min(1).required(),
}).unknown(false);

// =====================================================
// FONCTIONS DE VALIDATION
// =====================================================

export const validate = (
  schema: Joi.ObjectSchema,
  property: "body" | "params" | "query",
) => {
  return async (req: FastifyRequest, res: FastifyReply) => {
    const validationResult = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: property === 'params', // Strip unknown seulement pour params
    });
    
    if (validationResult.error) {
      const errors = validationResult.error.details.map(
        (detail) => detail.message,
      );
      return res.status(400).send({
        error: "Erreur de validation",
        details: errors,
      });
    }
    
    // Mettre à jour les données validées
    if (property === 'params' || property === 'query') {
      (req as any)[property] = validationResult.value;
    }
  };
};

export const parseAndValidateQueryParams = async (
  req: FastifyRequest,
  res: FastifyReply,
) => {
  const { value, error } = queryParamsSchema.validate(req.query, {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });
  
  if (error) {
    return res.status(400).send({
      error: "Erreur de validation",
      details: error.details.map((d) => d.message),
    });
  }
  
  const validatedParams: FastifyRequest["validatedQueryParams"] = {};
  Object.assign(validatedParams, value);
  
  try {
    // Parse filter avec validation des opérateurs
    if (typeof validatedParams.filter === "string") {
      const parsed = JSON.parse(validatedParams.filter);
      const filterError = validateOperators(parsed, ALLOWED_QUERY_OPERATORS);
      if (filterError) {
        return res.status(400).send({
          error: "Validation Error",
          details: filterError,
        });
      }
      validatedParams.filter = parsed;
    }
    if (!validatedParams.filter || typeof validatedParams.filter !== 'object') {
      validatedParams.filter = {};
    }
    
    // Parse projection
    if (typeof validatedParams.projection === "string") {
      validatedParams.projection = JSON.parse(validatedParams.projection);
    }
    if (!validatedParams.projection || typeof validatedParams.projection !== 'object') {
      validatedParams.projection = {};
    }
    
    // Parse sort
    if (typeof validatedParams.sort === "string") {
      validatedParams.sort = JSON.parse(validatedParams.sort);
    }
    if (!validatedParams.sort || typeof validatedParams.sort !== 'object') {
      validatedParams.sort = {};
    }
    
    // Parse query avec validation des opérateurs
    if (typeof validatedParams.query === "string") {
      const parsed = JSON.parse(validatedParams.query);
      const queryError = validateOperators(parsed, ALLOWED_QUERY_OPERATORS);
      if (queryError) {
        return res.status(400).send({
          error: "Validation Error",
          details: queryError,
        });
      }
      validatedParams.query = parsed;
    }
    if (!validatedParams.query || typeof validatedParams.query !== 'object') {
      validatedParams.query = {};
    }
    
  } catch (e) {
    logger.error("Erreur de parsing des paramètres JSON:", e);
    return res.status(400).send({
      error: "JSON invalide dans les paramètres après validation",
      details: (e as Error).message,
    });
  }
  
  req.validatedQueryParams = validatedParams;
};