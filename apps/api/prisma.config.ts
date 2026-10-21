import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Fallback lets `prisma generate` run on a fresh clone with no .env yet
    // (generate never connects). Real commands use DATABASE_URL from .env.
    url:
      process.env.DATABASE_URL ??
      'postgresql://velora:velora-dev-password@localhost:5432/velora',
  },
});
