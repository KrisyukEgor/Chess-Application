import { PrismaClient } from '@prisma/client';

const [id] = process.argv.slice(2);
if (!id) {
  console.error('Usage: pnpm --filter @chess/server admin:disable -- <user-id>');
  process.exit(1);
}

const prisma = new PrismaClient();

try {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error('User not found');
  if (user.role !== 'admin') throw new Error('User is not an administrator');

  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { role: 'player' } }),
    prisma.session.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: now },
    }),
  ]);
  await prisma.auditLog.create({
    data: {
      actorId: id,
      action: 'admin:disable',
      targetId: id,
      reason: 'CLI role revoked',
    },
  });
  console.log(`Admin role disabled for ${user.username}`);
} finally {
  await prisma.$disconnect();
}
