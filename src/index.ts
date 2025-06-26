import app from './app';
import { DatabaseService } from './services/database.service';
import dotenv from 'dotenv';
import path from 'path';
import { logger } from './config/logger';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const port = process.env.PORT || 3000;


async function startServer() {
  try {

    await DatabaseService.getInstance().connect();
    logger.info('Database connected successfully.');

    app.listen(port, () => {
      logger.info(`Server running on port ${port}`);
    });
  } catch (error: any) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();