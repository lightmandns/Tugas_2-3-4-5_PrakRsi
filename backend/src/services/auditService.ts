import {
  AuditRepository,
  type AuditListFilter,
  type CreateAuditInput,
  type DbExecutor,
} from '../repositories/auditRepository.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';

export interface AuthAuditPayload {
  userId: number;
  action: 'LOGIN' | 'LOGOUT';
  role: string;
  ipAddress: string;
  userAgent: string;
  result: 'success' | 'failure';
}

export class AuditService {
  constructor(private readonly repository: AuditRepository = new AuditRepository()) {}

  async listAuditLogs(filter: AuditListFilter) {
    return this.repository.findPaginated(filter);
  }

  async getAuditLogById(id: number) {
    const item = await this.repository.findById(id);
    if (!item) {
      throw new NotFoundError('Catatan audit tidak ditemukan');
    }
    return item;
  }

  /**
   * Menulis audit log di dalam transaksi yang sama untuk mutasi data.
   */
  async recordInTransaction(input: CreateAuditInput, tx: DbExecutor) {
    return this.repository.create(input, tx);
  }

  /**
   * Menulis audit LOGIN/LOGOUT secara best-effort:
   * kegagalan menulis audit tidak boleh menggagalkan proses autentikasi.
   */
  async recordAuthBestEffort(payload: AuthAuditPayload): Promise<boolean> {
    try {
      await this.repository.create({
        userId: payload.userId,
        action: payload.action,
        targetTable: 'USERS',
        targetId: payload.userId,
        metadata: {
          role: payload.role,
          ip_address: payload.ipAddress,
          user_agent: payload.userAgent,
          result: payload.result,
        },
      });
      return true;
    } catch (error) {
      console.error(`[AUDIT BEST-EFFORT FAILED] action=${payload.action} userId=${payload.userId}:`, error);
      return false;
    }
  }
}

export const auditService = new AuditService();
