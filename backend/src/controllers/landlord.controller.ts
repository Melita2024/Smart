import { Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { prisma } from '../utils/prisma';
import { AppError } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';
import { notifyUser } from '../utils/notifications';
import { generateReceiptPdf } from '../utils/pdfGenerator';
import { uploadBuffer } from '../utils/cloudinary';

export const getDashboard = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const landlordId = req.user!.userId;

    const properties = await prisma.property.findMany({
      where: { landlordId },
      include: { tenants: { include: { payments: { orderBy: { createdAt: 'desc' }, take: 1 } } } },
    });

    const allTenants = properties.flatMap((p) => p.tenants);
    const currentMonth = new Date().toISOString().slice(0, 7);

    const paid = allTenants.filter((t) =>
      t.payments.some((p) => p.month.startsWith(currentMonth) && p.status === 'confirmed')
    ).length;

    const pending = allTenants.filter((t) =>
      t.payments.some((p) => p.month.startsWith(currentMonth) && p.status === 'pending')
    ).length;

    const late = allTenants.filter((t) =>
      !t.payments.some((p) => p.month.startsWith(currentMonth))
    ).length;

    const recentPayments = await prisma.payment.findMany({
      where: { tenant: { property: { landlordId } } },
      include: { tenant: { include: { user: true, property: true } } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    res.json({
      totalProperties: properties.length,
      totalTenants: allTenants.length,
      paid,
      pending,
      late,
      collectionRate: allTenants.length > 0 ? Math.round((paid / allTenants.length) * 100) : 0,
      recentPayments,
    });
  } catch (err) {
    next(err);
  }
};

export const getProperties = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const properties = await prisma.property.findMany({
      where: { landlordId: req.user!.userId },
      include: { tenants: { include: { user: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(properties);
  } catch (err) {
    next(err);
  }
};

export const createProperty = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { name, location, unitCount } = req.body;
    if (!name || !location || !unitCount) throw new AppError(400, 'name, location and unitCount are required');

    const property = await prisma.property.create({
      data: { name, location, unitCount: Number(unitCount), landlordId: req.user!.userId },
    });
    res.status(201).json(property);
  } catch (err) {
    next(err);
  }
};

export const getTenants = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { status } = req.query;
    const currentMonth = new Date().toISOString().slice(0, 7);

    const tenants = await prisma.tenant.findMany({
      where: { property: { landlordId: req.user!.userId } },
      include: {
        user: true,
        property: true,
        payments: { where: { month: { startsWith: currentMonth } }, orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });

    const enriched = tenants.map((t) => ({
      ...t,
      currentPaymentStatus: t.payments[0]?.status ?? 'late',
    }));

    const filtered = status && status !== 'all'
      ? enriched.filter((t) => t.currentPaymentStatus === status)
      : enriched;

    res.json(filtered);
  } catch (err) {
    next(err);
  }
};

export const addTenant = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { name, email, phone, unit, monthlyAmount, dueDay, propertyId } = req.body;
    if (!name || !email || !unit || !monthlyAmount || !propertyId) {
      throw new AppError(400, 'name, email, unit, monthlyAmount and propertyId are required');
    }

    const property = await prisma.property.findFirst({
      where: { id: propertyId, landlordId: req.user!.userId },
    });
    if (!property) throw new AppError(404, 'Property not found');

    const hashedPassword = await (await import('bcryptjs')).hash('tenant123', 10);

    const user = await prisma.user.create({
      data: { email, name, phone, password: hashedPassword, role: 'tenant' },
    });

    const tenant = await prisma.tenant.create({
      data: {
        userId: user.id,
        propertyId,
        unit,
        monthlyAmount: Number(monthlyAmount),
        dueDay: dueDay ? Number(dueDay) : 1,
      },
      include: { user: true, property: true },
    });

    await notifyUser(
      user.id,
      'Welcome to Melita',
      `You have been added as a tenant at ${property.name}, Unit ${unit}. Your temporary password is: tenant123`,
      'welcome'
    );

    res.status(201).json(tenant);
  } catch (err) {
    next(err);
  }
};

export const getPendingPayments = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const payments = await prisma.payment.findMany({
      where: {
        status: 'pending',
        tenant: { property: { landlordId: req.user!.userId } },
      },
      include: { tenant: { include: { user: true, property: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(payments);
  } catch (err) {
    next(err);
  }
};

export const confirmPayment = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { paymentId } = req.params;

    const payment = await prisma.payment.findFirst({
      where: { id: paymentId, tenant: { property: { landlordId: req.user!.userId } } },
      include: { tenant: { include: { user: true, property: true } } },
    });
    if (!payment) throw new AppError(404, 'Payment not found');
    if (payment.status !== 'pending') throw new AppError(400, 'Payment is not pending');

    const updated = await prisma.payment.update({
      where: { id: paymentId },
      data: { status: 'confirmed', confirmedAt: new Date() },
    });

    // Generate PDF receipt
    const receiptId = uuidv4();
    const pdfBuffer = await generateReceiptPdf({
      receiptId,
      tenantName: payment.tenant.user.name,
      tenantEmail: payment.tenant.user.email,
      propertyName: payment.tenant.property.name,
      unit: payment.tenant.unit,
      month: payment.month,
      amount: payment.amount,
      confirmedAt: new Date(),
      transactionRef: `TXN-${paymentId.slice(0, 8).toUpperCase()}`,
    });

    const { url: pdfUrl, publicId } = await uploadBuffer(pdfBuffer, 'melita/receipts', 'raw');

    await prisma.receipt.create({
      data: { id: receiptId, paymentId, pdfUrl, publicId },
    });

    await notifyUser(
      payment.tenant.userId,
      'Payment Confirmed ✅',
      `Your payment of XAF ${payment.amount.toLocaleString()} for ${payment.month} has been confirmed. Your receipt is ready.`,
      'payment_confirmed',
      { paymentId, receiptUrl: pdfUrl }
    );

    res.json({ payment: updated, receiptUrl: pdfUrl });
  } catch (err) {
    next(err);
  }
};

export const rejectPayment = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { paymentId } = req.params;
    const { reason } = req.body;
    if (!reason) throw new AppError(400, 'Rejection reason is required');

    const payment = await prisma.payment.findFirst({
      where: { id: paymentId, tenant: { property: { landlordId: req.user!.userId } } },
      include: { tenant: { include: { user: true } } },
    });
    if (!payment) throw new AppError(404, 'Payment not found');
    if (payment.status !== 'pending') throw new AppError(400, 'Payment is not pending');

    const updated = await prisma.payment.update({
      where: { id: paymentId },
      data: { status: 'rejected', rejectionReason: reason },
    });

    await notifyUser(
      payment.tenant.userId,
      'Payment Rejected ❌',
      `Your payment proof for ${payment.month} was rejected. Reason: ${reason}. Please re-upload.`,
      'payment_rejected',
      { paymentId, reason }
    );

    res.json(updated);
  } catch (err) {
    next(err);
  }
};
