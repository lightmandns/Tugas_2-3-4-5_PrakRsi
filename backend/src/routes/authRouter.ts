import { Router } from 'express';
import { register, login, logout, getMe } from '../controllers/authController';
import { validate } from '../middlewares/validateMiddleware';
import { registerSchema, loginSchema } from '../schemas/authSchema';
import { authenticate } from '../middlewares/authMiddleware';

const router = Router();

// Endpoint Publik
router.post('/register', validate(registerSchema), (req, res, next) => {
  // #swagger.tags = ['Auth']
  // #swagger.summary = 'Registrasi user baru'
  // #swagger.parameters['body'] = { in: 'body', required: true, schema: { $ref: '#/definitions/RegisterInput' } }
  // #swagger.responses[201] = { description: 'User berhasil didaftarkan' }
  return register(req, res, next);
});

router.post('/login', validate(loginSchema), (req, res, next) => {
  // #swagger.tags = ['Auth']
  // #swagger.summary = 'Login dan mencatat audit LOGIN (best-effort)'
  // #swagger.parameters['body'] = { in: 'body', required: true, schema: { $ref: '#/definitions/LoginInput' } }
  // #swagger.responses[200] = { description: 'Login berhasil, mengembalikan JWT token' }
  // #swagger.responses[401] = { description: 'Email atau password salah' }
  return login(req, res, next);
});

// Endpoint Terlindungi
router.post('/logout', authenticate, (req, res, next) => {
  // #swagger.tags = ['Auth']
  // #swagger.summary = 'Logout dan mencatat audit LOGOUT beserta IP & User-Agent (best-effort)'
  // #swagger.security = [{ "bearerAuth": [] }]
  // #swagger.responses[200] = { description: 'Logout berhasil dan dicatat ke audit log (best-effort)' }
  // #swagger.responses[401] = { description: 'Belum/tidak terautentikasi' }
  return logout(req, res, next);
});

router.get('/me', authenticate, (req, res, next) => {
  // #swagger.tags = ['Auth']
  // #swagger.summary = 'Ambil profil user yang sedang login'
  // #swagger.security = [{ "bearerAuth": [] }]
  // #swagger.responses[200] = { description: 'Data profil user' }
  // #swagger.responses[401] = { description: 'Belum/tidak terautentikasi' }
  return getMe(req, res, next);
});

export { router as authRouter };
