import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { checkDbHealth, connectionSource, listDetectedDbEnvKeys } from './db.js';
import { ensureExtendedSchema } from './bootstrapSchema.js';
import { attachSessionUser } from './middleware/auth.js';
import {
  globalErrorHandler,
  requestContextMiddleware,
} from './middleware/requestContext.js';
import { venuesRouter } from './routes/venues.js';
import { gamersRouter } from './routes/gamers.js';
import { lfgRouter } from './routes/lfg.js';
import { authRouter } from './routes/auth.js';
import { adminRouter } from './routes/admin.js';
import { regionsRouter } from './routes/regions.js';
import { telemetryRouter } from './routes/telemetry.js';
import { geoRouter } from './routes/geo.js';

dotenv.config();

export const apiApp = express();

apiApp.use(requestContextMiddleware);
apiApp.use(cors({ origin: true, credentials: true }));
apiApp.use(express.json({ limit: '5mb' }));

apiApp.get('/api/health', async (req, res) => {
  try {
    const db = await checkDbHealth();
    res.status(db.ok ? 200 : 503).json({
      status: db.ok ? 'ok' : 'degraded',
      service: 'Xcore Vietnam Pilot API',
      database: 'PostgreSQL 16 + PostGIS',
      requestId: req.requestId,
      ...db,
    });
  } catch (err) {
    res.status(503).json({
      status: 'degraded',
      envSource: connectionSource,
      detectedDbEnvKeys: listDetectedDbEnvKeys(),
      requestId: req.requestId,
      error: err instanceof Error ? err.message : 'Database connection error',
    });
  }
});

apiApp.use(async (req, res, next) => {
  try {
    await ensureExtendedSchema();
    next();
  } catch (err) {
    console.error('Schema bootstrap error:', err);
    res.status(503).json({
      error: err instanceof Error ? err.message : 'Database initialization error',
      requestId: req.requestId,
    });
  }
});

apiApp.use(attachSessionUser);

apiApp.use('/api/auth', authRouter);
apiApp.use('/api/regions', regionsRouter);
apiApp.use('/api/geo', geoRouter);
apiApp.use('/api/telemetry', telemetryRouter);
apiApp.use('/api/admin', adminRouter);
apiApp.use('/api/venues', venuesRouter);
apiApp.use('/api/gamers', gamersRouter);
apiApp.use('/api/lfg', lfgRouter);

apiApp.use(globalErrorHandler);
