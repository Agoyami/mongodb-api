const env = process.env.NODE_ENV || 'development';


const shouldLog = (level: 'debug' | 'info' | 'warn' | 'error') => {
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