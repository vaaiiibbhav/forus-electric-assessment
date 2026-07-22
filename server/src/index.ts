import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';

async function bootstrap(): Promise<void> {
  await connectDB(env.MONGO_URI);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[server] Listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  /** Drain in-flight requests and close the DB before exiting. */
  const shutdown = (signal: string) => {
    console.log(`\n[server] ${signal} received, shutting down...`);
    server.close(() => {
      void disconnectDB().then(() => process.exit(0));
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void bootstrap();
