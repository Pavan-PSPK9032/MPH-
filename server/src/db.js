import mongoose from 'mongoose';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

let localProcess;
let listenersAttached = false;
let lastError = null;

// Keep the reason for a failed connection available to /api/health so a
// deployment problem can be seen from the browser. Never leak the URI.
const cleanError = (err) => String(err?.message || err || 'unknown error')
  .replace(/mongodb(\+srv)?:\/\/[^\s"']+/gi, 'mongodb://***')
  .slice(0, 300);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isProduction = () => process.env.NODE_ENV === 'production';

function startLocalMongo() {
  const candidates = [
    'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe'
  ];
  const exe = process.env.MONGOD_PATH || candidates.find((p) => fs.existsSync(p)) || 'mongod';
  const dataPath = path.join(root, '.data');
  fs.mkdirSync(dataPath, { recursive: true });
  localProcess = spawn(exe, ['--dbpath', dataPath, '--port', '27018', '--bind_ip', '127.0.0.1', '--quiet'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  localProcess.stderr.on('data', (d) => {
    const msg = d.toString().trim();
    if (msg && /error/i.test(msg)) console.error('[mongodb]', msg);
  });
  return 'mongodb://127.0.0.1:27018/grace-church';
}

function attachListeners() {
  if (listenersAttached) return;
  listenersAttached = true;
  mongoose.connection.on('disconnected', () => console.warn('[db] disconnected from MongoDB'));
  mongoose.connection.on('reconnected', () => console.log('[db] reconnected to MongoDB'));
  mongoose.connection.on('error', (err) => console.error('[db] connection error:', err.message));
}

export const isDbConnected = () => mongoose.connection.readyState === 1;

export const dbLastError = () => lastError;

export function dbStatus() {
  return {
    state: mongoose.connection.readyState,
    name: mongoose.connection.name || null,
    host: mongoose.connection.host || null,
    error: isDbConnected() ? null : lastError
  };
}

/**
 * Connect to MongoDB.
 *
 * Production (NODE_ENV=production) always requires MONGODB_URI pointing at
 * MongoDB Atlas and never starts or falls back to a local database.
 * Development may omit MONGODB_URI to use the bundled local MongoDB on 27018.
 */
export async function connectDB() {
  const production = isProduction();
  const configuredUri = (process.env.MONGODB_URI || '').trim();
  mongoose.set('strictQuery', true);
  attachListeners();

  if (production) {
    if (!configuredUri) {
      lastError = 'MONGODB_URI is not set on this server.';
      throw new Error(
        'MONGODB_URI is not set. Production requires a MongoDB Atlas connection string; the local database fallback is disabled.'
      );
    }
    if (/^mongodb(\+srv)?:\/\/(localhost|127\.0\.0\.1)/i.test(configuredUri)) {
      lastError = 'MONGODB_URI points at a local database, which production does not allow.';
      throw new Error(
        'MONGODB_URI points at a local MongoDB instance. Production must use MongoDB Atlas.'
      );
    }
  }

  let uri = configuredUri;
  if (!uri) {
    uri = 'mongodb://127.0.0.1:27018/grace-church';
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 1200, maxPoolSize: 10 });
    } catch {
      console.log('[db] no local MongoDB running — starting one on 127.0.0.1:27018 (development only)');
      startLocalMongo();
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000, maxPoolSize: 10 });
    }
    console.log('[db] connected to local MongoDB (server/.data)');
    lastError = null;
    return mongoose.connection;
  }

  const attempts = production ? 5 : 1;
  let lastFailure;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 15000,
        maxPoolSize: 10,
        retryWrites: true
      });
      console.log(`[db] connected to ${production ? 'MongoDB Atlas' : 'configured MongoDB'} (${mongoose.connection.name})`);
      lastError = null;
      return mongoose.connection;
    } catch (err) {
      lastFailure = err;
      lastError = cleanError(err);
      console.error(`[db] connection attempt ${attempt}/${attempts} failed: ${err.message}`);
      if (attempt < attempts) await sleep(3000 * attempt);
    }
  }
  throw lastFailure;
}

export async function closeDB() {
  if (localProcess) localProcess.kill();
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}
