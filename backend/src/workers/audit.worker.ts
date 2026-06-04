import { Worker, Job } from 'bullmq';
import { redis } from '../utils/redis';
import { prisma } from '../utils/prisma';

interface AuditJobData {
  userId: string;
  action: string;
  entity: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export const auditWorker = new Worker<AuditJobData>(
  'audit-logging',
  async (job: Job<AuditJobData>) => {
    const { userId, action, entity, entityId, metadata, ipAddress, userAgent } = job.data;

    console.log(`📝 Logging audit: ${action} on ${entity}/${entityId} by user ${userId}`);

    try {
      await prisma.$executeRaw`
        INSERT INTO audit_logs (user_id, action, entity, entity_id, metadata, ip_address, user_agent, created_at)
        VALUES (${userId}, ${action}, ${entity}, ${entityId}, ${JSON.stringify(metadata || {})}, ${ipAddress}, ${userAgent}, NOW())
      `;

      console.log(`✅ Audit log saved`);
      return { userId, action };
    } catch (error) {
      console.error(`❌ Audit logging failed:`, error);
      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 10,
    limiter: {
      max: 50,
      duration: 1000,
    },
  }
);

auditWorker.on('completed', (job) => {
  console.log(`✅ Audit job ${job.id} completed`);
});

auditWorker.on('failed', (job, err) => {
  console.error(`❌ Audit job ${job?.id} failed:`, err.message);
});
