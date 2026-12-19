import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db, isDatabaseConfigured } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { eq } from 'drizzle-orm';

export interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
  userRole?: 'player' | 'admin';
}

export function getAdminEmailSet(): Set<string> {
  const single = process.env.ADMIN_EMAIL ?? '';
  const list = process.env.ADMIN_EMAILS ?? '';
  return new Set(
    `${single},${list}`
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function validateAuthEnvironment(): {
  ok: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];
  if (getAdminEmailSet().size === 0) {
    warnings.push(
      'ADMIN_EMAIL / ADMIN_EMAILS is unset; email-based admin promotion is disabled.'
    );
  }
  for (const w of warnings) {
    console.warn(`[auth] ${w}`);
  }
  return { ok: true, warnings };
}

export function isAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return getAdminEmailSet().has(email.trim().toLowerCase());
}

export async function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        req.user = decoded;
        req.userRole = isAdminEmail(decoded.email) ? 'admin' : 'player';
      } catch {
        // Optional auth treats expired/malformed token as guest
      }
    }
  }
  next();
}

export async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing Bearer token' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty Bearer token' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const email = (decoded.email || '').toLowerCase();
    const adminAllowed = isAdminEmail(email);

    let dbRole: string | undefined;
    if (isDatabaseConfigured) {
      const existing = await db
        .select({ role: users.role })
        .from(users)
        .where(eq(users.uid, decoded.uid))
        .limit(1);
      dbRole = existing[0]?.role;
    }

    const resolvedRole: 'player' | 'admin' =
      adminAllowed || dbRole === 'admin' ? 'admin' : 'player';
    req.userRole = resolvedRole;
    next();
  } catch (err) {
    console.error('Firebase token verification error:', err);
    res.status(401).json({ error: 'Unauthorized: Invalid Firebase token' });
  }
}

export async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized: Authentication required' });
    return;
  }
  if (req.userRole !== 'admin') {
    res.status(403).json({ error: 'Forbidden: Administrator role required' });
    return;
  }
  next();
}
