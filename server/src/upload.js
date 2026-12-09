import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';
import { asyncHandler } from './middleware.js';
import { protect, role } from './middleware.js';
import { Media } from './models/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const uploadDir = path.join(root, 'uploads');
const production = process.env.NODE_ENV === 'production';
if (!production) fs.mkdirSync(uploadDir, { recursive: true });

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

const MAX_FILE_SIZE = 30 * 1024 * 1024;

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 12 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) {
      return cb(Object.assign(new Error(`Unsupported file type: ${file.mimetype}`), { status: 400 }));
    }
    cb(null, true);
  }
});

function localSave(file) {
  const ext = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 8) || '.bin';
  const name = `${crypto.randomUUID()}${ext}`;
  fs.writeFileSync(path.join(uploadDir, name), file.buffer);
  return name;
}

function cloudSave(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: 'auto', folder: 'grace-church', use_filename: false, unique_filename: true },
      (error, result) => (error ? reject(error) : resolve(result))
    );
    stream.end(file.buffer);
  });
}

/**
 * Store an uploaded file and record its URL/public id in MongoDB.
 * Cloudinary is required in production; local disk is a development-only fallback.
 */
export async function storeFile(file, req) {
  if (!file) return null;
  if (!cloudReady && production) {
    throw Object.assign(
      new Error('Cloudinary is not configured, so uploads are disabled. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.'),
      { status: 503 }
    );
  }

  const meta = {
    mime: file.mimetype,
    bytes: file.size,
    originalName: String(file.originalname || '').slice(0, 200),
    uploadedBy: req?.user?._id
  };

  if (cloudReady) {
    const result = await cloudSave(file);
    return Media.create({
      ...meta,
      provider: 'cloudinary',
      url: result.secure_url,
      publicId: result.public_id,
      resourceType: result.resource_type || 'image',
      width: result.width,
      height: result.height,
      format: result.format
    });
  }

  const name = localSave(file);
  const origin = req ? `${req.protocol}://${req.get('host')}` : '';
  return Media.create({
    ...meta,
    provider: 'local',
    url: `${origin}/uploads/${name}`,
    publicId: name,
    resourceType: file.mimetype.startsWith('video/') ? 'video' : file.mimetype.startsWith('audio/') ? 'video' : 'image'
  });
}

async function removeMedia(doc) {
  if (doc.provider === 'cloudinary') {
    await cloudinary.uploader.destroy(doc.publicId, {
      resource_type: doc.resourceType || 'image',
      invalidate: true
    });
  } else if (doc.provider === 'local') {
    const filePath = path.join(uploadDir, path.basename(doc.publicId));
    if (filePath.startsWith(uploadDir) && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  await doc.deleteOne();
}

const protectAdmin = [protect, role('admin', 'editor')];

export function uploadRoutes(router) {
  router.post('/upload', protectAdmin, upload.array('files', 12), asyncHandler(async (req, res) => {
    const files = req.files || [];
    if (!files.length) return res.status(400).json({ message: 'No files uploaded' });
    const media = [];
    for (const file of files) {
      const doc = await storeFile(file, req);
      if (doc) media.push(doc);
    }
    res.status(201).json({
      urls: media.map((m) => m.url),
      media: media.map(({ _id, url, publicId, provider }) => ({ _id, url, publicId, provider })),
      storage: cloudReady ? 'cloudinary' : 'local'
    });
  }));

  // Secure deletion by stored URL (used when an admin removes or replaces media).
  router.delete('/upload', protectAdmin, asyncHandler(async (req, res) => {
    const url = String(req.query.url || req.body?.url || '').trim();
    if (!url) return res.status(400).json({ message: 'A media URL is required' });
    const doc = await Media.findOne({ url });
    if (!doc) return res.status(404).json({ message: 'Media record not found' });
    await removeMedia(doc);
    res.json({ success: true });
  }));

  router.delete('/upload/:id', protectAdmin, asyncHandler(async (req, res) => {
    const doc = await Media.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Media record not found' });
    await removeMedia(doc);
    res.json({ success: true });
  }));
}
