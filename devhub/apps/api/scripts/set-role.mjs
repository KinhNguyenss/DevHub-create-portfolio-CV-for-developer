// Grants or removes the admin role. There is deliberately no API for this.
//   npm run admin:grant -w @devhub/api -- someone@example.com
//   npm run admin:revoke -w @devhub/api -- someone@example.com
// Uses DATABASE_URL from devhub/.env (or the environment, e.g. a Render shell).
import { PrismaClient } from '@prisma/client';

const [mode, rawEmail] = process.argv.slice(2);
const email = rawEmail?.trim().toLowerCase();
if (!['grant', 'revoke'].includes(mode) || !email || !email.includes('@')) {
  console.error('Usage: node scripts/set-role.mjs <grant|revoke> <email>');
  process.exit(1);
}

const prisma = new PrismaClient();
try {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, status: true, deletedAt: true } });
  if (!user || user.deletedAt) {
    console.error('No active account with that email.');
    process.exitCode = 1;
  } else {
    await prisma.user.update({ where: { id: user.id }, data: { role: mode === 'grant' ? 'admin' : 'developer' } });
    // The new role is in the next access token: sign out and in again (or wait ~15 min).
    console.log(`${mode === 'grant' ? 'Granted' : 'Revoked'} admin for that account. Sign out and sign in again to apply.`);
  }
} finally {
  await prisma.$disconnect();
}
