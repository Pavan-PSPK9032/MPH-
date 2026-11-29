import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';
import { asyncHandler } from './middleware.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const uploadDir = path.join(root, 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const cloudReady = Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
if (cloudReady) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true
  });
}

const ALLOWED = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/svg+xml',
  'video/mp4', 'video/webm', 'video/quicktime', 'audio/mpeg', 'audio/mp4', 'audio/wav'
]);

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024, files: 12 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) return cb(new Error(`Unsupported file type: ${file.mimetype}`));
    cb(null, true);
  }
});

function localSave(file) {
  const ext = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 8) || '.bin';
  const name = `${crypto.randomUUID()}${ext}`;
  fs.writeFileSync(path.join(uploadDir, name), file.buffer);
  return `/uploads/${name}`;
}

function cloudSave(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: 'auto', folder: 'grace-church', use_filename: false, unique_filename: true },
      (error, result) => (error ? reject(error) : resolve(result.secure_url))
    );
    stream.end(file.buffer);
  });
}

export async function storeFile(file) {
  if (!file) return null;
  return cloudReady ? cloudSave(file) : localSave(file);
}

export function uploadRoutes(router) {
  router.post('/upload', protectAdmin, upload.array('files', 12), asyncHandler(async (req, res) => {
    const files = req.files || [];
    if (!files.length) return res.status(400).json({ message: 'No files uploaded' });
    const urls = [];
    for (const file of files) urls.push(await storeFile(file));
    res.status(201).json({ urls, storage: cloudReady ? 'cloudinary' : 'local' });
  }));
}

import { protect, role } from './middleware.js';
const protectAdmin = [protect, role('admin', 'editor')];
