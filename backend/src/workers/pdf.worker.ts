import { Worker, Job } from 'bullmq';
import { redis } from '../utils/redis';
import { generateReceiptPdf } from '../utils/pdfGenerator';
import { uploadBuffer } from '../utils/s3';
import { prisma } from '../utils/prisma';

interface PdfJobData {
  paymentId: string;
  tenantName: string;
  tenantEmail: string;
  propertyName: string;
  unit: string;
  month: string;
  amount: number;
  confirmedAt: Date;
  transactionRef: string;
}

export const pdfWorker = new Worker<PdfJobData>(
  'pdf-generation',
  async (job: Job<PdfJobData>) => {
    const { paymentId, ...receiptData } = job.data;

    console.log(`📄 Generating PDF receipt for payment ${paymentId}`);

    try {
      // Generate PDF buffer
      const pdfBuffer = await generateReceiptPdf({
        receiptId: paymentId,
        ...receiptData,
      });

      // Upload to S3/MinIO
      const { url: pdfUrl, key: publicId } = await uploadBuffer(
        pdfBuffer,
        'receipts',
        `receipt-${paymentId}.pdf`,
        'application/pdf'
      );

      // Save receipt record
      await prisma.receipt.create({
        data: {
          paymentId,
          pdfUrl,
          publicId,
        },
      });

      console.log(`✅ PDF receipt generated: ${pdfUrl}`);
      return { pdfUrl, publicId };
    } catch (error) {
      console.error(`❌ PDF generation failed for payment ${paymentId}:`, error);
      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 3,
    limiter: {
      max: 10,
      duration: 1000,
    },
  }
);

pdfWorker.on('completed', (job) => {
  console.log(`✅ PDF job ${job.id} completed`);
});

pdfWorker.on('failed', (job, err) => {
  console.error(`❌ PDF job ${job?.id} failed:`, err.message);
});
