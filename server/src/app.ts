import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { config, ensureDirectories } from './config';
import { getDb } from './repositories/db';
import { getConverterStatus } from './services/conversion';
import sessionsRouter from './routes/sessions';
import presentationsRouter from './routes/presentations';
import questionsRouter from './routes/questions';

export function createApp() {
  ensureDirectories();
  getDb();

  const app = express();

  app.use(
    cors({
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use('/api/sessions', sessionsRouter);
  app.use('/api/sessions/:sessionId/document', presentationsRouter);
  app.use('/api/sessions/:sessionId/questions', questionsRouter);

  const healthHandler = (_req: Request, res: Response) => {
    const db = getDb();
    let dbOk = false;
    try {
      db.prepare('SELECT 1').get();
      dbOk = true;
    } catch {
      dbOk = false;
    }

    const converters = getConverterStatus();

    res.json({
      status: dbOk ? 'ok' : 'degraded',
      db: dbOk ? 'connected' : 'error',
      appsScriptConfigured: Boolean(config.GOOGLE_APPS_SCRIPT_URL),
      converters,
      syncIntervalSeconds: config.QUESTION_SYNC_INTERVAL_SECONDS,
      env: config.NODE_ENV,
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[error]', err.message);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' } });
  });

  return app;
}

if (require.main === module) {
  const app = createApp();
  const { PORT, HOST } = config;
  app.listen(PORT, HOST, () => {
    console.log(`LiveConnect server running at http://${HOST}:${PORT}`);
    console.log(`Health check: http://${HOST}:${PORT}/health`);
  });
}

export default createApp;
