import type { Request, Response, NextFunction } from 'express';
import { AuditService } from '../services/auditService.ts';
import type { GetAuditLogByIdParams, ListAuditLogsQuery } from '../schemas/auditSchema.ts';

export class AuditController {
  constructor(private readonly service: AuditService = new AuditService()) {}

  getAuditLogs = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = (req as any).validatedQuery as ListAuditLogsQuery;
      const data = await this.service.listAuditLogs(query);
      return res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  };

  getAuditLogById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const params = (req as any).validatedParams as GetAuditLogByIdParams;
      const data = await this.service.getAuditLogById(params.id);
      return res.status(200).json({ status: 'success', data });
    } catch (error) {
      next(error);
    }
  };
}
