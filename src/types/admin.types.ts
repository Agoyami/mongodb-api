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

import { BaseDbParams, DbCollectionParams } from './api.types';
import { RouteGenericInterface } from 'fastify';
import { Document } from 'mongodb';

export interface CreateCollectionRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: {
    name: string;
    options?: {
      capped?: boolean;
      size?: number;
      max?: number;
      validator?: Document;
      validationLevel?: 'off' | 'strict' | 'moderate';
      validationAction?: 'error' | 'warn';
    };
  };
}

export interface ListCollectionsRoute extends RouteGenericInterface {
  Params: BaseDbParams;
}

export interface DropCollectionRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
}

export interface UpdateCollectionRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: {
    newCollectionName: string;
  };
}

export interface RenameCollectionRoute extends RouteGenericInterface {
  Params: DbCollectionParams;
  Body: {
    newName: string;
    dropTarget?: boolean;
  };
}

export interface ListDbRoute extends RouteGenericInterface {
  Params: null;
}

export interface DeleteDatabseRoute extends RouteGenericInterface {
  Params: DbCollectionParams;

}
