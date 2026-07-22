import mongoose from 'mongoose';

/**
 * Mongoose buffers commands while a connection is pending, which turns a bad
 * MONGO_URI into a 10s hang instead of an error. Fail fast instead.
 */
mongoose.set('strictQuery', true);

export async function connectDB(uri: string): Promise<void> {
  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10_000,
    });
    console.log(`[db] Connected to MongoDB: ${conn.connection.name}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(
      `\n[db] Could not connect to MongoDB.\n  ${message}\n\n` +
        `Check MONGO_URI in server/.env, and that your IP is whitelisted\n` +
        `under Atlas > Network Access.\n`,
    );
    process.exit(1);
  }
}

export async function disconnectDB(): Promise<void> {
  await mongoose.connection.close();
}
