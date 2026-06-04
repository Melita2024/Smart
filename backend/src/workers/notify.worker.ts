import { Worker, Job } from 'bullmq';
import { redis } from '../utils/redis';
import { sendPushNotification } from '../utils/firebase';
import { prisma } from '../utils/prisma';

interface NotifyJobData {
  userId: string;
  title: string;
  body: string;
  type: string;
  data?: Record<string, unknown>;
}

export const notifyWorker = new Worker<NotifyJobData>(
  'push-notifications',
  async (job: Job<NotifyJobData>) => {
    const { userId, title, body, type, data } = job.data;

    console.log(`📲 Sending push notification to user ${userId}`);

    try {
      // Save notification to database
      await prisma.notification.create({
        data: { userId, title, body, type, data },
      });

      // Get user's device tokens
      const tokens = await prisma.deviceToken.findMany({
        where: { userId },
      });

      if (!tokens.length) {
        console.log(`⚠️  No device tokens for user ${userId}`);
        return { sent: 0 };
      }

      // Send push notifications
      const results = await Promise.allSettled(
        tokens.map((t) =>
          sendPushNotification({
            token: t.token,
            title,
            body,
            data,
          })
        )
      );

      const sent = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.filter((r) => r.status === 'rejected').length;

      console.log(`✅ Push sent to ${sent}/${tokens.length} devices (${failed} failed)`);
      return { sent, failed };
    } catch (error) {
      console.error(`❌ Push notification failed for user ${userId}:`, error);
      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 5,
    limiter: {
      max: 20,
      duration: 1000,
    },
  }
);

notifyWorker.on('completed', (job) => {
  console.log(`✅ Notify job ${job.id} completed`);
});

notifyWorker.on('failed', (job, err) => {
  console.error(`❌ Notify job ${job?.id} failed:`, err.message);
});
