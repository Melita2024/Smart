import { Router } from 'express';
import { getDashboard, uploadPaymentProof, getPaymentHistory } from '../controllers/tenant.controller';
import { authenticate, requireRole } from '../middleware/auth';
import { upload } from '../middleware/upload';

const router = Router();

router.use(authenticate, requireRole('tenant'));

router.get('/dashboard', getDashboard);
router.post('/payments/upload', upload.single('proof'), uploadPaymentProof);
router.get('/payments/history', getPaymentHistory);

export default router;
