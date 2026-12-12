import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { ADMIN, e2eEnv, EMAIL_DOMAIN, USER } from './env';

/** Migrates the throwaway database and seeds a verified user with a GitHub profile, plus an admin. */
export default async function globalSetup(): Promise<void> {
  const env = e2eEnv();
  const prismaCli = fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url));
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: fileURLToPath(new URL('../apps/api', import.meta.url)),
    env: { ...process.env, DATABASE_URL: env.DATABASE_URL, DIRECT_URL: env.DATABASE_URL },
    stdio: ['ignore', 'ignore', 'inherit'],
  });

  const prisma = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
  try {
    await prisma.user.deleteMany({ where: { email: { endsWith: `@${EMAIL_DOMAIN}` } } });
    await prisma.user.create({
      data: {
        fullName: USER.name,
        email: USER.email,
        passwordHash: await bcrypt.hash(USER.password, 4),
        status: 'active',
        githubProfile: {
          create: {
            githubId: '990000001',
            login: 'e2e-minh',
            name: USER.name,
            bio: 'Backend developer, thích TypeScript và PostgreSQL.',
            htmlUrl: 'https://github.com/e2e-minh',
            publicRepos: 2,
            repos: {
              create: [
                { githubRepoId: '1', name: 'task-api', fullName: 'e2e-minh/task-api', description: 'REST API quản lý công việc với NestJS', htmlUrl: 'https://github.com/e2e-minh/task-api', language: 'TypeScript', topics: ['nestjs', 'postgresql'], stars: 12, isFeatured: true },
                { githubRepoId: '2', name: 'shop-web', fullName: 'e2e-minh/shop-web', description: 'Cửa hàng online bằng Next.js', htmlUrl: 'https://github.com/e2e-minh/shop-web', language: 'TypeScript', topics: ['nextjs', 'react'], stars: 5, isFeatured: true },
              ],
            },
          },
        },
      },
    });
    await prisma.user.create({
      data: { fullName: ADMIN.name, email: ADMIN.email, passwordHash: await bcrypt.hash(ADMIN.password, 4), status: 'active', role: 'admin' },
    });
    // A failed earlier run may have left a template hidden.
    await prisma.template.updateMany({ data: { isActive: true } });
  } finally {
    await prisma.$disconnect();
  }
}
