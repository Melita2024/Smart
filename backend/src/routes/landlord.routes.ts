import { Router } from 'express';
import {
  getDashboard,
  getProperties,
  createProperty,
  getTenants,
  addTenant,
  getPendingPayments,
  confirmPayment,
  rejectPayment,
} from '../controllers/landlord.controller';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireRole('landlord'));

router.get('/dashboard', getDashboard);

router.get('/properties', getProperties);
router.post('/properties', createProperty);

router.get('/tenants', getTenants);
router.post('/tenants', addTenant);

router.get('/payments/pending', getPendingPayments);
router.patch('/payments/:paymentId/confirm', confirmPayment);
router.patch('/payments/:paymentId/reject', rejectPayment);

export default router;
