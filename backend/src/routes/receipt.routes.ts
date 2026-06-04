import { Router } from 'express';
import { getReceipt } from '../controllers/receipt.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/:paymentId', getReceipt);

export default router;
