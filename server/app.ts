import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { checkDbHealth } from './db.js';
import { venuesRouter } from './routes/venues.js';
import { gamersRouter } from './routes/gamers.js';
import { lfgRouter } from './routes/lfg.js';

dotenv.config();

export const apiApp = express();

apiApp.use(cors());
apiApp.use(express.json({ limit: '5mb' }));

apiApp.get('/api/health', async (_req, res) => {
  try {
    const db = await checkDbHealth();
    res.json({
      status: 'ok',
      service: 'Xcore Vietnam Pilot API',
      database: 'PostgreSQL 16 + PostGIS',
      postgisVersion: db.postgisVersion,
    });
  } catch (err) {
    res.status(503).json({
      status: 'degraded',
      error: err instanceof Error ? err.message : 'Database connection error',
    });
  }
});

apiApp.use('/api/venues', venuesRouter);
apiApp.use('/api/gamers', gamersRouter);
apiApp.use('/api/lfg', lfgRouter);
