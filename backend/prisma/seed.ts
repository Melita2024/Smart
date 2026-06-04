import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('landlord123', 10);

  const landlord = await prisma.user.upsert({
    where: { email: 'landlord@melita.com' },
    update: {},
    create: {
      email: 'landlord@melita.com',
      password: hashedPassword,
      name: 'Property Owner',
      role: Role.landlord,
    },
  });

  console.log('✅ Seeded landlord:', landlord.email);
  console.log('   Password: landlord123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
