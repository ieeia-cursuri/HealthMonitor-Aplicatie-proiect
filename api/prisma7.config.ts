// Configurarea Prisma CLI (prisma db pull, prisma generate).
// Adresa bazei de date vine din variabila DATABASE_URL (fisierul .env).
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env['DATABASE_URL'],
  },
});
