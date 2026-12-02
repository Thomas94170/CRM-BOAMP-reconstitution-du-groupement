import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.SEED_USER_EMAIL ?? 'thomas.devweb94@gmail.com').trim().toLowerCase();
  const password = process.env.SEED_USER_PASSWORD ?? 'Thomas1985!!!';
  const name = process.env.SEED_USER_NAME ?? 'Thomas';

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, name, isActive: true, role: UserRole.ADMIN },
    create: {
      email,
      passwordHash,
      name,
      role: UserRole.ADMIN,
      isActive: true,
      isFirstConnexion: false,
    },
  });

  console.log(`Seeded V1 user: ${user.name} <${user.email}> (${user.role})`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
