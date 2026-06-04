import { Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { AppError } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';

export const getReceipt = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { paymentId } = req.params;

    const receipt = await prisma.receipt.findUnique({
      where: { paymentId },
      include: {
        payment: {
          include: { tenant: { include: { user: true } } },
        },
      },
    });

    if (!receipt) throw new AppError(404, 'Receipt not found');

    // Ensure only the tenant who owns it or the landlord can access
    const userId = req.user!.userId;
    const role = req.user!.role;

    if (role === 'tenant' && receipt.payment.tenant.userId !== userId) {
      throw new AppError(403, 'Access denied');
    }

    res.json(receipt);
  } catch (err) {
    next(err);
  }
};
