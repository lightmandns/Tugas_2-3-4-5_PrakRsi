import { Router } from 'express';
import { AuditController } from '../controllers/auditController.ts';
import { authenticate, authorize } from '../middlewares/authMiddleware.ts';
import { validate } from '../middlewares/validateMiddleware.ts';
import { getAuditLogByIdSchema, listAuditLogsSchema } from '../schemas/auditSchema.ts';

const auditRouter = Router();
const controller = new AuditController();

// Seluruh endpoint audit log hanya dapat diakses oleh role admin (401 tanpa token, 403 non-admin)
auditRouter.use(authenticate, authorize(['admin']));

auditRouter.get('/', validate(listAuditLogsSchema), (req, res, next) => {
  // #swagger.tags = ['Audit']
  // #swagger.summary = 'Daftar audit log dengan filter dan pagination (admin-only)'
  // #swagger.security = [{ "bearerAuth": [] }]
  // #swagger.parameters['page'] = { in: 'query', type: 'integer', description: 'Nomor halaman (default 1, minimal 1)' }
  // #swagger.parameters['pageSize'] = { in: 'query', type: 'integer', description: 'Jumlah item per halaman (default 20, rentang 1-100)' }
  // #swagger.parameters['action'] = { in: 'query', type: 'string', description: 'Filter exact match action (cth: LOGIN, LOGOUT, CREATE_MENU)' }
  // #swagger.parameters['targetTable'] = { in: 'query', type: 'string', description: 'Filter exact match targetTable (cth: USERS, MENU_ITEMS)' }
  // #swagger.parameters['targetId'] = { in: 'query', type: 'integer', description: 'Filter targetId (bilangan bulat positif)' }
  // #swagger.parameters['userId'] = { in: 'query', type: 'integer', description: 'Filter userId (bilangan bulat positif)' }
  // #swagger.parameters['from'] = { in: 'query', type: 'string', description: 'Batas awal tanggal inklusif (YYYY-MM-DD)' }
  // #swagger.parameters['to'] = { in: 'query', type: 'string', description: 'Batas akhir tanggal inklusif (YYYY-MM-DD)' }
  // #swagger.responses[200] = { description: 'Daftar audit log beserta metadata pagination' }
  // #swagger.responses[400] = { description: 'Validasi query gagal' }
  // #swagger.responses[401] = { description: 'Belum/tidak terautentikasi' }
  // #swagger.responses[403] = { description: 'Akses ditolak (khusus role admin)' }
  return controller.getAuditLogs(req, res, next);
});

auditRouter.get('/:id', validate(getAuditLogByIdSchema), (req, res, next) => {
  // #swagger.tags = ['Audit']
  // #swagger.summary = 'Detail satu catatan audit log berdasarkan ID (admin-only)'
  // #swagger.security = [{ "bearerAuth": [] }]
  // #swagger.parameters['id'] = { in: 'path', required: true, type: 'integer', description: 'ID catatan audit log' }
  // #swagger.responses[200] = { description: 'Detail satu catatan audit log' }
  // #swagger.responses[400] = { description: 'ID tidak valid' }
  // #swagger.responses[401] = { description: 'Belum/tidak terautentikasi' }
  // #swagger.responses[403] = { description: 'Akses ditolak (khusus role admin)' }
  // #swagger.responses[404] = { description: 'Catatan audit tidak ditemukan' }
  return controller.getAuditLogById(req, res, next);
});

export { auditRouter };
