// Temporary harness: boots the API against an in-memory MongoDB so the full
// stack can be driven in a browser without touching a real Atlas cluster.
// Deleted once verification is done.
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.MONGOMS_VERSION ??= '5.0.22';
const mongo = await MongoMemoryServer.create();
process.env.MONGO_URI = mongo.getUri('inventory');
console.log('[verify] in-memory mongo ready');

await import('./src/index.js');
