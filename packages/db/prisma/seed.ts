import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_USER_EMAIL ?? 'equipe@entreprise-btp.fr';
  const password = process.env.SEED_USER_PASSWORD ?? 'ChangeMe2026!';
  const name = process.env.SEED_USER_NAME ?? 'Équipe Commerciale';

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, name, isActive: true },
    create: {
      email,
      passwordHash,
      name,
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  console.log(`Seeded shared V1 user: ${user.email} (${user.role})`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
