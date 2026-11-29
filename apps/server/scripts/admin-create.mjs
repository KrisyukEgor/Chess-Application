import { createHash, randomBytes } from 'node:crypto';

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const [email, username] = process.argv.slice(2);
if (!email || !username) {
  console.error('Usage: pnpm --filter @chess/server admin:create -- <email> <username>');
  process.exit(1);
}

const prisma = new PrismaClient();
const password = randomBytes(12).toString('base64url');
const prehash = createHash('sha256').update(password).digest('base64');
const passwordHash = await bcrypt.hash(prehash, 12);
const now = new Date();
const normalized = username.trim().toLowerCase();

try {
  const user = await prisma.user.create({
    data: {
      email: email.trim().toLowerCase(),
      username: username.trim(),
      usernameNormalized: normalized,
      passwordHash,
      role: 'admin',
      consentAt: now,
      emailVerifiedAt: now,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: 'admin:create',
      targetId: user.id,
      reason: 'CLI admin account created',
    },
  });
  console.log(`Admin created: ${user.username} (${user.id})`);
  console.log(`One-time password: ${password}`);
} finally {
  await prisma.$disconnect();
}
