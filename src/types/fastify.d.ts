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

import "fastify";

declare module "fastify" {
  interface FastifyRequest {
    validatedQueryParams?: {
      filter?: any;
      projection?: any;
      sort?: any;
      limit?: number;
      skip?: number;
      page?: number;
      pageSize?: number;
      field?: string;
      query?: any;
    };
  }
}

declare module NodeJS {
  interface Process {
    env: {
      JWT_SECRET: string;
      JWT_ADMIN_SECRET: string;
    };
  }
}