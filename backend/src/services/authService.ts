import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { users } from '../db/schema';
import { UnauthorizedError } from '../errors/UnauthorizedError';
import { AppError } from '../errors/AppError';
import { auditService } from './auditService';
import type { RequestAuditMeta } from '../utils/requestMeta';

const JWT_SECRET = process.env.JWT_SECRET || 'rahasia_negara';

export const authService = {
  async register(data: any) {
    const db = await getDb();

    const existingUser = await db.select().from(users).where(eq(users.email, data.email));
    if (existingUser.length > 0) {
      throw new AppError('Email sudah terdaftar', 400);
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    await db.insert(users).values({
      name: data.name,
      email: data.email,
      passwordHash,
      role: 'customer',
    });

    const newUser = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      })
      .from(users)
      .where(eq(users.email, data.email));

    return newUser[0];
  },

  async login(data: any, reqMeta?: RequestAuditMeta) {
    const db = await getDb();

    const user = await db.select().from(users).where(eq(users.email, data.email));
    if (user.length === 0) {
      throw new UnauthorizedError('Email atau password salah');
    }

    const isPasswordValid = await bcrypt.compare(data.password, user[0].passwordHash);
    if (!isPasswordValid) {
      // Catat kegagalan login (best-effort) tanpa menyimpan password/token
      await auditService.recordAuthBestEffort({
        userId: user[0].id,
        action: 'LOGIN',
        role: user[0].role,
        ipAddress: reqMeta?.ipAddress ?? 'unknown',
        userAgent: reqMeta?.userAgent ?? 'unknown',
        result: 'failure',
      });
      throw new UnauthorizedError('Email atau password salah');
    }

    const token = jwt.sign(
      { id: user[0].id, role: user[0].role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Best-effort: kegagalan menulis audit tidak boleh menggagalkan login
    await auditService.recordAuthBestEffort({
      userId: user[0].id,
      action: 'LOGIN',
      role: user[0].role,
      ipAddress: reqMeta?.ipAddress ?? 'unknown',
      userAgent: reqMeta?.userAgent ?? 'unknown',
      result: 'success',
    });

    return { token };
  },

  async logout(authUser: { id: number; role: string }, reqMeta?: RequestAuditMeta) {
    // Best-effort: kegagalan menulis audit tidak boleh menggagalkan logout
    await auditService.recordAuthBestEffort({
      userId: authUser.id,
      action: 'LOGOUT',
      role: authUser.role,
      ipAddress: reqMeta?.ipAddress ?? 'unknown',
      userAgent: reqMeta?.userAgent ?? 'unknown',
      result: 'success',
    });

    return { message: 'Logout berhasil' };
  },

  async getMe(userId: number) {
    const db = await getDb();

    const user = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId));

    if (user.length === 0) throw new UnauthorizedError('User tidak ditemukan');

    return user[0];
  },
};
