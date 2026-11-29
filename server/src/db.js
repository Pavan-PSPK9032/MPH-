import mongoose from 'mongoose';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

let localProcess;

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

export async function connectDB() {
  const configured = Boolean(process.env.MONGODB_URI);
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27018/grace-church';
  mongoose.set('strictQuery', true);
  if (!configured) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 1200 });
    } catch {
      startLocalMongo();
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
    }
  } else {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  }
  console.log(`[db] connected to ${configured ? 'configured MongoDB' : 'local MongoDB (server/.data)'}`);
  return mongoose.connection;
}

export function closeDB() {
  if (localProcess) localProcess.kill();
  return mongoose.disconnect();
}
