import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  getAuditLogs,
  getAuditLogById,
  type AuditApiError,
  type AuditLogItem,
  type AuditPagination,
} from '../api/auditApi';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';

interface FilterFormState {
  action: string;
  targetTable: string;
  targetId: string;
  userId: string;
  from: string;
  to: string;
  pageSize: number;
}

const INITIAL_FILTERS: FilterFormState = {
  action: '',
  targetTable: '',
  targetId: '',
  userId: '',
  from: '',
  to: '',
  pageSize: 20,
};

function formatDateTime(iso: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getMetadataField(
  metadata: AuditLogItem['metadata'],
  key: string
): string | null {
  if (!metadata || typeof metadata !== 'object') return null;
  const val = metadata[key];
  if (val === undefined || val === null || val === '') return null;
  return String(val);
}

export default function AuditLogsPage() {
  const { user, loading: authLoading } = useAuth();

  const [formFilters, setFormFilters] = useState<FilterFormState>(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<FilterFormState>(INITIAL_FILTERS);
  const [page, setPage] = useState<number>(1);

  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [pagination, setPagination] = useState<AuditPagination>({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [apiError, setApiError] = useState<AuditApiError | null>(null);

  // State untuk Modal Detail (GET /api/audit-logs/:id)
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<AuditLogItem | null>(null);

  const fetchLogs = async (targetPage: number, filters: FilterFormState) => {
    setLoading(true);
    setApiError(null);
    try {
      const res = await getAuditLogs({
        page: targetPage,
        pageSize: filters.pageSize,
        action: filters.action,
        targetTable: filters.targetTable,
        targetId: filters.targetId,
        userId: filters.userId,
        from: filters.from,
        to: filters.to,
      });
      if (res.data) {
        setItems(res.data.items);
        setPagination(res.data.pagination);
      }
    } catch (err) {
      setApiError(err as AuditApiError);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user || user.role !== 'admin') {
      setLoading(false);
      return;
    }
    fetchLogs(page, appliedFilters);
  }, [authLoading, user, page, appliedFilters]);

  const handleApplyFilter = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedFilters({ ...formFilters });
  };

  const handleResetFilter = () => {
    setFormFilters(INITIAL_FILTERS);
    setPage(1);
    setAppliedFilters(INITIAL_FILTERS);
  };

  const handleOpenDetail = async (id: number) => {
    setModalOpen(true);
    setDetailLoading(true);
    setDetailError(null);
    setSelectedDetail(null);

    try {
      const res = await getAuditLogById(id);
      if (res.data) {
        setSelectedDetail(res.data);
      }
    } catch (err) {
      const e = err as AuditApiError;
      setDetailError(e.message || 'Gagal memuat detail audit log');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedDetail(null);
    setDetailError(null);
  };

  if (authLoading) {
    return <LoadingSpinner />;
  }

  if (!user) {
    return (
      <div className="audit-container">
        <div className="audit-access-card">
          <h2>Autentikasi Diperlukan (401)</h2>
          <p>Silakan login terlebih dahulu dengan akun admin untuk mengakses halaman Audit Log.</p>
          <Link to="/login" className="btn-nav-login">
            Login Sekarang
          </Link>
        </div>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="audit-container">
        <div className="audit-access-card">
          <h2>Akses Ditolak (403)</h2>
          <p>
            Halaman Audit Log hanya dapat diakses oleh pengguna dengan role <strong>admin</strong>.
            Role Anda saat ini: <strong>{user.role}</strong>.
          </p>
          <Link to="/stalls" className="btn-nav-login">
            Kembali ke Daftar Warung
          </Link>
        </div>
      </div>
    );
  }

  const ipAddress = selectedDetail ? getMetadataField(selectedDetail.metadata, 'ip_address') : null;
  const userAgent = selectedDetail ? getMetadataField(selectedDetail.metadata, 'user_agent') : null;
  const metaRole = selectedDetail ? getMetadataField(selectedDetail.metadata, 'role') : null;
  const metaResult = selectedDetail ? getMetadataField(selectedDetail.metadata, 'result') : null;

  return (
    <div className="audit-container">
      <div className="audit-header">
        <div>
          <h1>Audit Log Sistem</h1>
          <p className="audit-subtitle">
            Catatan aktivitas autentikasi dan mutasi data (append-only, khusus admin)
          </p>
        </div>
        <button
          type="button"
          className="btn-audit-secondary"
          onClick={() => fetchLogs(page, appliedFilters)}
          disabled={loading}
        >
          Muat Ulang
        </button>
      </div>

      {/* Form Filter */}
      <form className="audit-filter-card" onSubmit={handleApplyFilter}>
        <div className="audit-filter-grid">
          <div className="audit-field">
            <label htmlFor="filter-action">Action</label>
            <input
              id="filter-action"
              type="text"
              placeholder="cth: LOGIN, LOGOUT, CREATE_MENU"
              value={formFilters.action}
              onChange={(e) => setFormFilters({ ...formFilters, action: e.target.value })}
            />
          </div>

          <div className="audit-field">
            <label htmlFor="filter-targetTable">Target Table</label>
            <input
              id="filter-targetTable"
              type="text"
              placeholder="cth: USERS, MENU_ITEMS"
              value={formFilters.targetTable}
              onChange={(e) => setFormFilters({ ...formFilters, targetTable: e.target.value })}
            />
          </div>

          <div className="audit-field">
            <label htmlFor="filter-targetId">Target ID</label>
            <input
              id="filter-targetId"
              type="text"
              inputMode="numeric"
              placeholder="cth: 1"
              value={formFilters.targetId}
              onChange={(e) => setFormFilters({ ...formFilters, targetId: e.target.value })}
            />
          </div>

          <div className="audit-field">
            <label htmlFor="filter-userId">User ID</label>
            <input
              id="filter-userId"
              type="text"
              inputMode="numeric"
              placeholder="cth: 1"
              value={formFilters.userId}
              onChange={(e) => setFormFilters({ ...formFilters, userId: e.target.value })}
            />
          </div>

          <div className="audit-field">
            <label htmlFor="filter-from">Dari Tanggal (from)</label>
            <input
              id="filter-from"
              type="date"
              value={formFilters.from}
              onChange={(e) => setFormFilters({ ...formFilters, from: e.target.value })}
            />
          </div>

          <div className="audit-field">
            <label htmlFor="filter-to">Sampai Tanggal (to)</label>
            <input
              id="filter-to"
              type="date"
              value={formFilters.to}
              onChange={(e) => setFormFilters({ ...formFilters, to: e.target.value })}
            />
          </div>

          <div className="audit-field">
            <label htmlFor="filter-pageSize">Per Halaman</label>
            <select
              id="filter-pageSize"
              value={formFilters.pageSize}
              onChange={(e) =>
                setFormFilters({ ...formFilters, pageSize: Number(e.target.value) })
              }
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>

        <div className="audit-filter-actions">
          <button type="submit" className="btn-audit-primary">
            Terapkan Filter
          </button>
          <button type="button" className="btn-audit-secondary" onClick={handleResetFilter}>
            Reset Filter
          </button>
        </div>
      </form>

      {/* Error Banner */}
      {apiError && (
        <div className="audit-error-banner" role="alert">
          <strong>{apiError.message}</strong>
          {apiError.errors && apiError.errors.length > 0 && (
            <ul>
              {apiError.errors.map((e, idx) => (
                <li key={idx}>
                  <code>{e.field}</code>: {e.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Tabel Audit Log */}
      {loading ? (
        <LoadingSpinner />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum ada catatan audit"
          subtitle="Tidak ditemukan catatan audit yang sesuai dengan filter yang diterapkan."
        />
      ) : (
        <div className="audit-table-wrapper">
          <table className="audit-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Waktu</th>
                <th>User</th>
                <th>Action</th>
                <th>Target Table</th>
                <th>Target ID</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>#{item.id}</td>
                  <td>{formatDateTime(item.createdAt)}</td>
                  <td>
                    <div className="audit-user-cell">
                      <strong>{item.userName}</strong>
                      <small>
                        ID: {item.userId} &bull; {item.userEmail}
                      </small>
                    </div>
                  </td>
                  <td>
                    <span className={`audit-action-badge action-${item.action.toLowerCase()}`}>
                      {item.action}
                    </span>
                  </td>
                  <td>
                    <code>{item.targetTable}</code>
                  </td>
                  <td>{item.targetId}</td>
                  <td>
                    <button
                      type="button"
                      className="btn-audit-detail"
                      onClick={() => handleOpenDetail(item.id)}
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {!loading && pagination.total > 0 && (
        <div className="audit-pagination">
          <span className="audit-pagination-info">
            Halaman <strong>{pagination.page}</strong> dari{' '}
            <strong>{Math.max(pagination.totalPages, 1)}</strong> (Total{' '}
            <strong>{pagination.total}</strong> catatan)
          </span>
          <div className="audit-pagination-buttons">
            <button
              type="button"
              className="btn-audit-secondary"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              &larr; Sebelumnya
            </button>
            <button
              type="button"
              className="btn-audit-secondary"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya &rarr;
            </button>
          </div>
        </div>
      )}

      {/* Modal Detail (memanggil GET /api/audit-logs/:id) */}
      {modalOpen && (
        <div className="audit-modal-overlay" onClick={handleCloseModal}>
          <div
            className="audit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="audit-modal-header">
              <h2 id="audit-modal-title">
                Detail Audit Log {selectedDetail ? `#${selectedDetail.id}` : ''}
              </h2>
              <button
                type="button"
                className="audit-modal-close"
                onClick={handleCloseModal}
                aria-label="Tutup modal"
              >
                &times;
              </button>
            </div>

            <div className="audit-modal-body">
              {detailLoading ? (
                <LoadingSpinner />
              ) : detailError ? (
                <div className="audit-error-banner">{detailError}</div>
              ) : selectedDetail ? (
                <>
                  <div className="audit-detail-grid">
                    <div className="audit-detail-item">
                      <span className="audit-detail-label">ID</span>
                      <span className="audit-detail-value">#{selectedDetail.id}</span>
                    </div>
                    <div className="audit-detail-item">
                      <span className="audit-detail-label">Waktu</span>
                      <span className="audit-detail-value">
                        {formatDateTime(selectedDetail.createdAt)}
                      </span>
                    </div>
                    <div className="audit-detail-item">
                      <span className="audit-detail-label">User</span>
                      <span className="audit-detail-value">
                        {selectedDetail.userName} (ID: {selectedDetail.userId})
                      </span>
                    </div>
                    <div className="audit-detail-item">
                      <span className="audit-detail-label">Email User</span>
                      <span className="audit-detail-value">{selectedDetail.userEmail}</span>
                    </div>
                    <div className="audit-detail-item">
                      <span className="audit-detail-label">Action</span>
                      <span className="audit-detail-value">
                        <strong>{selectedDetail.action}</strong>
                      </span>
                    </div>
                    <div className="audit-detail-item">
                      <span className="audit-detail-label">Target</span>
                      <span className="audit-detail-value">
                        <code>{selectedDetail.targetTable}</code> #{selectedDetail.targetId}
                      </span>
                    </div>
                    <div className="audit-detail-item">
                      <span className="audit-detail-label">IP Address</span>
                      <span className="audit-detail-value">
                        <code>{ipAddress ?? '-'}</code>
                      </span>
                    </div>
                    <div className="audit-detail-item">
                      <span className="audit-detail-label">Role / Result</span>
                      <span className="audit-detail-value">
                        {metaRole ?? '-'} / {metaResult ?? '-'}
                      </span>
                    </div>
                    <div className="audit-detail-item audit-detail-full">
                      <span className="audit-detail-label">User Agent</span>
                      <span className="audit-detail-value audit-ua-text">
                        {userAgent ?? '-'}
                      </span>
                    </div>
                  </div>

                  <div className="audit-metadata-section">
                    <span className="audit-detail-label">Metadata (JSON)</span>
                    <pre className="audit-metadata-pre">
                      {selectedDetail.metadata !== null
                        ? JSON.stringify(selectedDetail.metadata, null, 2)
                        : 'null'}
                    </pre>
                  </div>
                </>
              ) : null}
            </div>

            <div className="audit-modal-footer">
              <button type="button" className="btn-audit-primary" onClick={handleCloseModal}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
