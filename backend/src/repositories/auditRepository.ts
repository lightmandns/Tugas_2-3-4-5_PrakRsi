import { and, desc, eq, gte, lt, sql, type SQL } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { auditLogs, users } from '../db/schema.ts';

export type DbInstance = Awaited<ReturnType<typeof getDb>>;
export type DbExecutor = DbInstance | Parameters<Parameters<DbInstance['transaction']>[0]>[0];

export interface CreateAuditInput {
  userId: number;
  action: string;
  targetTable: string;
  targetId: number;
  metadata?: Record<string, unknown> | string | null;
}

export interface AuditListFilter {
  page: number;
  pageSize: number;
  action?: string;
  targetTable?: string;
  targetId?: number;
  userId?: number;
  from?: string;
  to?: string;
}

export interface AuditLogItem {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  action: string;
  targetTable: string;
  targetId: number;
  metadata: Record<string, unknown> | string | null;
  createdAt: string | null;
}

function parseMetadata(raw: string | null): Record<string, unknown> | string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return raw;
  }
}

function toNextDayUtc(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0));
}

function toStartOfDayUtc(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

function formatAuditRow(row: {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  action: string;
  targetTable: string;
  targetId: number;
  metadata: string | null;
  createdAt: Date | null;
}): AuditLogItem {
  return {
    id: row.id,
    userId: row.userId,
    userName: row.userName,
    userEmail: row.userEmail,
    action: row.action,
    targetTable: row.targetTable,
    targetId: row.targetId,
    metadata: parseMetadata(row.metadata),
    createdAt: row.createdAt ? row.createdAt.toISOString() : null,
  };
}

export class AuditRepository {
  async create(input: CreateAuditInput, executor?: DbExecutor) {
    const db = executor ?? (await getDb());
    const serializedMetadata =
      input.metadata === undefined || input.metadata === null
        ? null
        : typeof input.metadata === 'string'
          ? input.metadata
          : JSON.stringify(input.metadata);

    const rows = await db
      .insert(auditLogs)
      .output()
      .values({
        userId: input.userId,
        action: input.action,
        targetTable: input.targetTable,
        targetId: input.targetId,
        metadata: serializedMetadata,
        createdAt: new Date(),
      });
    return rows[0];
  }

  async findPaginated(filter: AuditListFilter) {
    const db = await getDb();
    const conditions: SQL[] = [];

    if (filter.action !== undefined) {
      conditions.push(eq(auditLogs.action, filter.action));
    }
    if (filter.targetTable !== undefined) {
      conditions.push(eq(auditLogs.targetTable, filter.targetTable));
    }
    if (filter.targetId !== undefined) {
      conditions.push(eq(auditLogs.targetId, filter.targetId));
    }
    if (filter.userId !== undefined) {
      conditions.push(eq(auditLogs.userId, filter.userId));
    }
    if (filter.from !== undefined) {
      conditions.push(gte(auditLogs.createdAt, toStartOfDayUtc(filter.from)));
    }
    if (filter.to !== undefined) {
      conditions.push(lt(auditLogs.createdAt, toNextDayUtc(filter.to)));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (filter.page - 1) * filter.pageSize;

    const countQuery = db
      .select({ total: sql<number>`COUNT(*)` })
      .from(auditLogs)
      .innerJoin(users, eq(auditLogs.userId, users.id));

    const [{ total }] = whereClause
      ? await countQuery.where(whereClause)
      : await countQuery;

    const totalNum = Number(total ?? 0);

    const dataQuery = db
      .select({
        id: auditLogs.id,
        userId: auditLogs.userId,
        userName: users.name,
        userEmail: users.email,
        action: auditLogs.action,
        targetTable: auditLogs.targetTable,
        targetId: auditLogs.targetId,
        metadata: auditLogs.metadata,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .innerJoin(users, eq(auditLogs.userId, users.id));

    const rows = whereClause
      ? await dataQuery
          .where(whereClause)
          .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
          .offset(offset)
          .fetch(filter.pageSize)
      : await dataQuery
          .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
          .offset(offset)
          .fetch(filter.pageSize);

    return {
      items: rows.map(formatAuditRow),
      pagination: {
        page: filter.page,
        pageSize: filter.pageSize,
        total: totalNum,
        totalPages: totalNum === 0 ? 0 : Math.ceil(totalNum / filter.pageSize),
      },
    };
  }

  async findById(id: number): Promise<AuditLogItem | null> {
    const db = await getDb();
    const rows = await db
      .select({
        id: auditLogs.id,
        userId: auditLogs.userId,
        userName: users.name,
        userEmail: users.email,
        action: auditLogs.action,
        targetTable: auditLogs.targetTable,
        targetId: auditLogs.targetId,
        metadata: auditLogs.metadata,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .innerJoin(users, eq(auditLogs.userId, users.id))
      .where(eq(auditLogs.id, id));

    if (rows.length === 0) return null;
    return formatAuditRow(rows[0]);
  }
}
