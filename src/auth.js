import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError, asyncHandler } from './errors.js';

export function createAuthMiddleware(jwtSecret) {
  return asyncHandler(async (req, _res, next) => {
    const header = req.get('authorization');
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.');
    try {
      const payload = jwt.verify(token, jwtSecret);
      req.user = { id: String(payload.sub), role: payload.role };
      next();
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is invalid or expired.');
    }
  });
}

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') {
    return next(new AppError(403, 'FORBIDDEN', 'Admin access is required.'));
  }
  return next();
}

export function issueToken(user, jwtSecret, expiresIn) {
  return jwt.sign({ role: user.role }, jwtSecret, {
    subject: String(user.id),
    expiresIn
  });
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}
