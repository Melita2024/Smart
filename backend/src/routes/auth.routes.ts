import { Router } from 'express';
import { login, logout, refresh, registerDeviceToken } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.post('/login', login);
router.post('/refresh', refresh);
router.post('/logout', authenticate, logout);
router.post('/device-token', authenticate, registerDeviceToken);

export default router;
