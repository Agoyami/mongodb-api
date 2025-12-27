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

import { FastifyReply } from "fastify";
import { MongoServerError } from "mongodb";
import { logger } from "../config/logger";

// ============================================
// CODES D'ERREUR STANDARDISÉS
// ============================================
enum ErrorCode {
  // Validation (400)
  VALIDATION_FAILED = "VALIDATION_FAILED",
  INVALID_JSON = "INVALID_JSON",
  INVALID_OBJECT_ID = "INVALID_OBJECT_ID",
  INVALID_PARAMETERS = "INVALID_PARAMETERS",
  
  // Authentication (401)
  INVALID_TOKEN = "INVALID_TOKEN",
  TOKEN_EXPIRED = "TOKEN_EXPIRED",
  MISSING_TOKEN = "MISSING_TOKEN",
  
  // Authorization (403)
  INSUFFICIENT_PERMISSIONS = "INSUFFICIENT_PERMISSIONS",
  ADMIN_REQUIRED = "ADMIN_REQUIRED",
  PROTECTED_RESOURCE = "PROTECTED_RESOURCE",
  
  // Not Found (404)
  RESOURCE_NOT_FOUND = "RESOURCE_NOT_FOUND",
  DOCUMENT_NOT_FOUND = "DOCUMENT_NOT_FOUND",
  COLLECTION_NOT_FOUND = "COLLECTION_NOT_FOUND",
  DATABASE_NOT_FOUND = "DATABASE_NOT_FOUND",
  INDEX_NOT_FOUND = "INDEX_NOT_FOUND",
  
  // Conflict (409)
  DUPLICATE_KEY = "DUPLICATE_KEY",
  INDEX_ALREADY_EXISTS = "INDEX_ALREADY_EXISTS",
  COLLECTION_ALREADY_EXISTS = "COLLECTION_ALREADY_EXISTS",
  INDEX_CONFLICT = "INDEX_CONFLICT",
  
  // Unprocessable (422)
  INVALID_OPERATION = "INVALID_OPERATION",
  VALIDATION_RULE_FAILED = "VALIDATION_RULE_FAILED",
  
  // Server Errors (500)
  DATABASE_ERROR = "DATABASE_ERROR",
  INTERNAL_ERROR = "INTERNAL_ERROR",
  UNKNOWN_ERROR = "UNKNOWN_ERROR",
  
  // Service Unavailable (503)
  DATABASE_UNAVAILABLE = "DATABASE_UNAVAILABLE",
  SERVICE_UNAVAILABLE = "SERVICE_UNAVAILABLE",
}

// ============================================
// INTERFACE D'ERREUR STANDARDISÉE
// ============================================

export interface ApiError {
  error: string;
  code: ErrorCode;
  message: string;
  details?: any;
  timestamp?: string;
  path?: string;
}

// ============================================
// CLASSE D'ERREUR PERSONNALISÉE
// ============================================

export class ApiException extends Error {
  constructor(
    public statusCode: number,
    public code: ErrorCode,
    public details?: any
  ) {
    super(code);
    this.name = "ApiException";
  }
}

/* ============================================
 HELPER POUR CRÉER DES ERREURS
 ============================================
 */

export class MongoError {
  // 400 Bad Request
  static validationError(details: string[] | any): ApiException {
    return new ApiException(400, ErrorCode.VALIDATION_FAILED, details);
  }

  static invalidJson(message: string): ApiException {
    return new ApiException(400, ErrorCode.INVALID_JSON, { message });
  }

  static invalidObjectId(id: string): ApiException {
    return new ApiException(400, ErrorCode.INVALID_OBJECT_ID, { id });
  }

  // 401 Unauthorized
  static invalidToken(): ApiException {
    return new ApiException(401, ErrorCode.INVALID_TOKEN, {
      message: "Token is invalid or malformed"
    });
  }

  static tokenExpired(): ApiException {
    return new ApiException(401, ErrorCode.TOKEN_EXPIRED, {
      message: "Token has expired"
    });
  }

  static missingToken(): ApiException {
    return new ApiException(401, ErrorCode.MISSING_TOKEN, {
      message: "Authorization header is required"
    });
  }

  // 403 Forbidden
  static insufficientPermissions(required: string[]): ApiException {
    return new ApiException(403, ErrorCode.INSUFFICIENT_PERMISSIONS, {
      message: "You don't have the required permissions",
      required
    });
  }

  static adminRequired(): ApiException {
    return new ApiException(403, ErrorCode.ADMIN_REQUIRED, {
      message: "Admin access required for this operation"
    });
  }

  static protectedResource(resource: string): ApiException {
    return new ApiException(403, ErrorCode.PROTECTED_RESOURCE, {
      message: `Cannot modify protected resource: ${resource}`,
      resource
    });
  }

  // 404 Not Found
  static documentNotFound(id?: string): ApiException {
    return new ApiException(404, ErrorCode.DOCUMENT_NOT_FOUND, {
      message: "Document not found",
      id
    });
  }

  static collectionNotFound(collection: string): ApiException {
    return new ApiException(404, ErrorCode.COLLECTION_NOT_FOUND, {
      message: `Collection '${collection}' not found`,
      collection
    });
  }

  static databaseNotFound(database: string): ApiException {
    return new ApiException(404, ErrorCode.DATABASE_NOT_FOUND, {
      message: `Database '${database}' not found`,
      database
    });
  }

  static indexNotFound(indexName: string): ApiException {
    return new ApiException(404, ErrorCode.INDEX_NOT_FOUND, {
      message: `Index '${indexName}' not found`,
      indexName
    });
  }

  // 409 Conflict
  static duplicateKey(keyPattern: any, keyValue: any): ApiException {
    return new ApiException(409, ErrorCode.DUPLICATE_KEY, {
      message: "Duplicate key violation",
      keyPattern,
      keyValue
    });
  }

  static indexAlreadyExists(indexName: string): ApiException {
    return new ApiException(409, ErrorCode.INDEX_ALREADY_EXISTS, {
      message: `Index '${indexName}' already exists`,
      indexName
    });
  }

  static collectionAlreadyExists(collection: string): ApiException {
    return new ApiException(409, ErrorCode.COLLECTION_ALREADY_EXISTS, {
      message: `Collection '${collection}' already exists`,
      collection
    });
  }

  // 422 Unprocessable Entity
  static invalidOperation(message: string): ApiException {
    return new ApiException(422, ErrorCode.INVALID_OPERATION, { message });
  }

  static validationRuleFailed(details: any): ApiException {
    return new ApiException(422, ErrorCode.VALIDATION_RULE_FAILED, details);
  }

  // 500 Internal Server Error
  static databaseError(error: Error): ApiException {
    return new ApiException(500, ErrorCode.DATABASE_ERROR, {
      message: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    });
  }

  static internalError(error: Error): ApiException {
    return new ApiException(500, ErrorCode.INTERNAL_ERROR, {
      message: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    });
  }

  // 503 Service Unavailable
  static databaseUnavailable(): ApiException {
    return new ApiException(503, ErrorCode.DATABASE_UNAVAILABLE, {
      message: "Database connection is unavailable"
    });
  }
}

// ============================================
// GESTIONNAIRE D'ERREURS MONGODB
// ============================================

export function handleMongoError(error: any, res: FastifyReply): void {
  logger.error("MongoDB Error:", error);

  if (error instanceof MongoServerError) {
    switch (error.code) {
      // 11000 - Duplicate Key Error
      case 11000:
        return sendError(
          res,
          409,
          ErrorCode.DUPLICATE_KEY,
          "Duplicate key error",
          {
            message: error.message,
            keyPattern: error.keyPattern,
            keyValue: error.keyValue
          }
        );

      // 26 - Namespace not found (collection doesn't exist)
      case 26:
        return sendError(
          res,
          404,
          ErrorCode.COLLECTION_NOT_FOUND,
          "Collection not found",
          { codeName: error.codeName }
        );

      // 48 - Collection already exists
      case 48:
        return sendError(
          res,
          409,
          ErrorCode.COLLECTION_ALREADY_EXISTS,
          "Collection already exists",
          { message: error.message }
        );

      // 85 - Index options conflict
      case 85:
        return sendError(
          res,
          409,
          ErrorCode.INDEX_ALREADY_EXISTS,
          "Index already exists with different options",
          { message: error.message }
        );

      // 86 - Index key specs conflict
      case 86:
        return sendError(
          res,
          409,
          ErrorCode.INDEX_CONFLICT,
          "Index with same name but different keys already exists",
          { message: error.message }
        );

      // 27 - Index not found
      case 27:
        return sendError(
          res,
          404,
          ErrorCode.INDEX_NOT_FOUND,
          "Index not found",
          { message: error.message }
        );

      // 121 - Document validation failed
      case 121:
        return sendError(
          res,
          422,
          ErrorCode.VALIDATION_RULE_FAILED,
          "Document validation failed",
          { 
            message: error.message,
            errInfo: error.errInfo 
          }
        );

      // Autres erreurs MongoDB
      default:
        return sendError(
          res,
          500,
          ErrorCode.DATABASE_ERROR,
          "Database error",
          {
            code: error.code,
            codeName: error.codeName,
            message: error.message
          }
        );
    }
  }

  // ApiException personnalisée
  if (error instanceof ApiException) {
    return sendError(
      res,
      error.statusCode,
      error.code,
      error.message,
      error.details
    );
  }

  // Erreur inconnue
  return sendError(
    res,
    500,
    ErrorCode.UNKNOWN_ERROR,
    "An unexpected error occurred",
    {
      message: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    }
  );
}

// ============================================
// HELPER POUR ENVOYER LES ERREURS
// ============================================

function sendError(
  res: FastifyReply,
  statusCode: number,
  code: ErrorCode,
  message: string,
  details?: any
): void {
  const errorResponse: ApiError = {
    error: getErrorTitle(statusCode),
    code,
    message,
    details,
    timestamp: new Date().toISOString()
  };

  // Ne pas inclure la stack trace en production
  if (process.env.NODE_ENV !== "development" && details?.stack) {
    delete details.stack;
  }

  res.status(statusCode).send(errorResponse);
}

// ============================================
// HELPER POUR TITRES D'ERREUR
// ============================================

function getErrorTitle(statusCode: number): string {
  const titles: Record<number, string> = {
    400: "Bad Request",
    401: "Unauthorized",
    403: "Forbidden",
    404: "Not Found",
    409: "Conflict",
    422: "Unprocessable Entity",
    429: "Too Many Requests",
    500: "Internal Server Error",
    503: "Service Unavailable"
  };
  return titles[statusCode] || "Error";
}

// ============================================
// MIDDLEWARE GLOBAL D'ERREURS POUR FASTIFY
// ============================================

export function setupErrorHandler(fastify: any): void {
  fastify.setErrorHandler((error: any, request: any, reply: FastifyReply) => {
    // Log l'erreur
    logger.error("Unhandled error:", {
      error: error.message,
      stack: error.stack,
      url: request.url,
      method: request.method
    });

    // Gérer l'erreur
    handleMongoError(error, reply);
  });
}