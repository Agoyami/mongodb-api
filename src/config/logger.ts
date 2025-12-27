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

type Environment = 'development' | 'production' | 'test';
const env: Environment = (process.env.NODE_ENV as Environment) || 'development';

const shouldLog = (level: 'debug' | 'info' | 'warn' | 'error'): boolean => {
  if (env === 'production') return level === 'error' || level === 'warn';
  if (env === 'test') return false;
  return true;
};

export const logger = {
    debug: (msg: string, ...args: any[]) => shouldLog('debug') && console.debug(`[DEBUG] ${msg}`, ...args),
    info: (msg: string, ...args: any[]) => shouldLog('info') && console.info(`[INFO] ${msg}`, ...args),
    warn: (msg: string, ...args: any[]) => shouldLog('warn') && console.warn(`[WARN] ${msg}`, ...args),
    error: (msg: string, ...args: any[]) => shouldLog('error') && console.error(`[ERROR] ${msg}`, ...args),
};