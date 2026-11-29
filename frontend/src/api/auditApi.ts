import BASE_URL, { getToken, type ApiResponse } from './config';

// Derives http://localhost:3000/api from http://localhost:3000/api/v1
const API_ROOT = BASE_URL.replace(/\/v1\/?$/, '');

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

export interface AuditPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AuditLogListData {
  items: AuditLogItem[];
  pagination: AuditPagination;
}

export interface AuditLogQueryParams {
  page?: number;
  pageSize?: number;
  action?: string;
  targetTable?: string;
  targetId?: string;
  userId?: string;
  from?: string;
  to?: string;
}

export interface ValidationErrorItem {
  field: string;
  message: string;
}

export interface AuditApiError {
  status: string;
  message: string;
  errors?: ValidationErrorItem[];
  statusCode: number;
}

async function auditFetch<T>(path: string): Promise<ApiResponse<T>> {
  const token = getToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    const response = await fetch(`${API_ROOT}${path}`, { headers });
    const text = await response.text();
    let json: any = {};
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = { message: text };
      }
    }

    if (!response.ok) {
      const err: AuditApiError = {
        status: json.status || 'error',
        message: json.message || `Request gagal (${response.status})`,
        errors: Array.isArray(json.errors) ? json.errors : undefined,
        statusCode: response.status,
      };
      throw err;
    }

    return json as ApiResponse<T>;
  } catch (error: any) {
    if (error && typeof error.statusCode === 'number') {
      throw error;
    }
    throw {
      status: 'error',
      message: 'Gagal terhubung ke server backend.',
      statusCode: 0,
    } satisfies AuditApiError;
  }
}

export async function getAuditLogs(
  params: AuditLogQueryParams = {}
): Promise<ApiResponse<AuditLogListData>> {
  const search = new URLSearchParams();
  if (params.page !== undefined) search.set('page', String(params.page));
  if (params.pageSize !== undefined) search.set('pageSize', String(params.pageSize));
  if (params.action?.trim()) search.set('action', params.action.trim());
  if (params.targetTable?.trim()) search.set('targetTable', params.targetTable.trim());
  if (params.targetId?.trim()) search.set('targetId', params.targetId.trim());
  if (params.userId?.trim()) search.set('userId', params.userId.trim());
  if (params.from?.trim()) search.set('from', params.from.trim());
  if (params.to?.trim()) search.set('to', params.to.trim());

  const qs = search.toString();
  return auditFetch<AuditLogListData>(`/audit-logs${qs ? `?${qs}` : ''}`);
}

export async function getAuditLogById(id: number): Promise<ApiResponse<AuditLogItem>> {
  return auditFetch<AuditLogItem>(`/audit-logs/${id}`);
}
