import type { Request } from 'express';

export interface RequestAuditMeta {
  ipAddress: string;
  userAgent: string;
}

/**
 * Mengambil ip_address dan user_agent dari HTTP request.
 * Tidak pernah mengambil password, token, atau isi cookie.
 */
export function extractRequestMeta(req: Request): RequestAuditMeta {
  const forwarded = req.headers['x-forwarded-for'];
  let ipAddress = '';

  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    ipAddress = forwarded.split(',')[0].trim();
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    ipAddress = forwarded[0].trim();
  } else {
    ipAddress = req.ip || req.socket?.remoteAddress || 'unknown';
  }

  const userAgent = req.get('user-agent') || 'unknown';

  return { ipAddress, userAgent };
}
