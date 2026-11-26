import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const userId = 'owner';

try {
  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, email: process.env.GOOGLE_ALLOWED_EMAIL || process.env.OWNER_EMAIL || 'owner@localhost' },
  });
  console.log('Seeded the owner account. Teams and agents are created by the owner.');
} finally {
  await prisma.$disconnect();
}
