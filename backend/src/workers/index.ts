import 'dotenv/config';
import { pdfWorker } from './pdf.worker';
import { notifyWorker } from './notify.worker';
import { emailWorker } from './email.worker';
import { auditWorker } from './audit.worker';
import { redis } from '../utils/redis';

const workers = [pdfWorker, notifyWorker, emailWorker, auditWorker];

console.log('🚀 Starting workers: pdf, notify, email, audit');

const gracefulShutdown = async (signal: string) => {
  console.log(`\n⚠️  ${signal} received. Gracefully shutting down workers...`);

  try {
    await Promise.all(
      workers.map(async (worker) => {
        console.log(`  Closing ${worker.name} worker...`);
        await worker.close();
      })
    );

    console.log('  Closing Redis connection...');
    await redis.quit();

    console.log('✅ All workers closed successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during shutdown:', error);
    process.exit(1);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

console.log('✅ Workers started successfully');
