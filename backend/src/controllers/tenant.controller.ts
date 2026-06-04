import { Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { AppError } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';
import { uploadBuffer } from '../utils/cloudinary';
import { notifyUser } from '../utils/notifications';

export const getDashboard = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { userId: req.user!.userId },
      include: {
        user: true,
        property: true,
        payments: { orderBy: { createdAt: 'desc' }, take: 5 },
      },
    });
    if (!tenant) throw new AppError(404, 'Tenant profile not found');

    const currentMonth = new Date().toISOString().slice(0, 7);
    const currentPayment = tenant.payments.find((p) => p.month.startsWith(currentMonth));

    const dueDate = new Date();
    dueDate.setDate(tenant.dueDay);
    const today = new Date();
    const daysRemaining = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    res.json({
      tenant,
      currentPayment,
      daysRemaining,
      isOverdue: daysRemaining < 0 && !currentPayment,
      recentPayments: tenant.payments,
    });
  } catch (err) {
    next(err);
  }
};

export const uploadPaymentProof = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.file) throw new AppError(400, 'Payment proof image is required');

    const { month, amount } = req.body;
    if (!month || !amount) throw new AppError(400, 'month and amount are required');

    const tenant = await prisma.tenant.findUnique({
      where: { userId: req.user!.userId },
      include: { property: { include: { landlord: true } } },
    });
    if (!tenant) throw new AppError(404, 'Tenant profile not found');

    const existing = await prisma.payment.findFirst({
      where: { tenantId: tenant.id, month, status: { in: ['pending', 'confirmed'] } },
    });
    if (existing) throw new AppError(400, `A payment for ${month} already exists`);

    const { url: proofImageUrl, publicId: proofPublicId } = await uploadBuffer(
      req.file.buffer,
      'melita/payment-proofs'
    );

    const payment = await prisma.payment.create({
      data: {
        tenantId: tenant.id,
        month,
        amount: Number(amount),
        proofImageUrl,
        proofPublicId,
      },
      include: { tenant: { include: { user: true } } },
    });

    // Notify landlord
    await notifyUser(
      tenant.property.landlordId,
      'New Payment Proof 📎',
      `${payment.tenant.user.name} uploaded payment proof for ${month}. Amount: XAF ${Number(amount).toLocaleString()}`,
      'proof_uploaded',
      { paymentId: payment.id, tenantId: tenant.id }
    );

    res.status(201).json(payment);
  } catch (err) {
    next(err);
  }
};

export const getPaymentHistory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { userId: req.user!.userId } });
    if (!tenant) throw new AppError(404, 'Tenant profile not found');

    const payments = await prisma.payment.findMany({
      where: { tenantId: tenant.id },
      include: { receipt: true },
      orderBy: { createdAt: 'desc' },
    });

    res.json(payments);
  } catch (err) {
    next(err);
  }
};
