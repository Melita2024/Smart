import 'dotenv/config';
import app from './app';
import { prisma } from './utils/prisma';

const PORT = process.env.PORT || 5000;

async function main() {
  await prisma.$connect();
  console.log('✅ Database connected');

  app.listen(PORT, () => {
    console.log(`🚀 Melita API running on port ${PORT}`);
    console.log(`   Environment: ${process.env.NODE_ENV}`);
  });
}

main().catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});
