import multer from 'multer';
import { UniqueConstraintError, ValidationError as SequelizeValidationError } from 'sequelize';
import { ZodError } from 'zod';
import { config } from '../config.js';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFound(req, _res, next) {
  next(new HttpError(404, `No route for ${req.method} ${req.originalUrl}`));
}

const describeZodIssue = (issue) => {
  const field = issue.path.join('.');
  return field ? `${field}: ${issue.message}` : issue.message;
};

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message, details: err.details });
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
    return res.status(400).json({ message: describeZodIssue(err.issues[0]), details });
  }

  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 5 MB or smaller' : err.message;
    return res.status(400).json({ message });
  }

  if (err instanceof UniqueConstraintError) {
    return res.status(409).json({ message: 'That record already exists' });
  }

  if (err instanceof SequelizeValidationError) {
    return res.status(400).json({ message: err.errors[0]?.message || 'Invalid data' });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body is not valid JSON' });
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large' });
  }

  console.error(err);
  return res.status(500).json({
    message: config.isProd ? 'Something went wrong. Please try again.' : err.message
  });
}
