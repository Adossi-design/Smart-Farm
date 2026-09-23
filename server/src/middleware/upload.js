import multer from 'multer';
import { config } from '../config.js';
import { HttpError } from './errors.js';

// Detects the real image type from the file's first bytes; the client-sent mimetype can't be trusted.
export function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

const multerSingleImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 }
}).single('image');

// Accepts an optional single "image" field and verifies it is a JPEG, PNG or WebP.
export function imageUpload(req, res, next) {
  multerSingleImage(req, res, (err) => {
    if (err) return next(err);
    if (req.file) {
      const type = detectImageType(req.file.buffer);
      if (!type) return next(new HttpError(400, 'Image must be a JPEG, PNG or WebP file'));
      req.file.detectedType = type;
    }
    next();
  });
}
