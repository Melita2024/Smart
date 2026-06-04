import { Worker, Job } from 'bullmq';
import { redis } from '../utils/redis';
import { sendEmail } from '../utils/email';

interface EmailJobData {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{
    filename: string;
    path?: string;
    content?: Buffer;
  }>;
}

export const emailWorker = new Worker<EmailJobData>(
  'email-sending',
  async (job: Job<EmailJobData>) => {
    const { to, subject, html, attachments } = job.data;

    console.log(`📧 Sending email to ${to}: ${subject}`);

    try {
      await sendEmail({
        to,
        subject,
        html,
        attachments,
      });

      console.log(`✅ Email sent to ${to}`);
      return { to, subject };
    } catch (error) {
      console.error(`❌ Email failed to ${to}:`, error);
      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 2,
    limiter: {
      max: 10,
      duration: 1000,
    },
  }
);

emailWorker.on('completed', (job) => {
  console.log(`✅ Email job ${job.id} completed`);
});

emailWorker.on('failed', (job, err) => {
  console.error(`❌ Email job ${job?.id} failed:`, err.message);
});
