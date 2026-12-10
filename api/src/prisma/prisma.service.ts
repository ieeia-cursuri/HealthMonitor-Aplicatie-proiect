import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

// Un singur client Prisma pentru toata aplicatia, injectat in servicii.
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL,
        // Prisma transmite si citeste momentele de timp in UTC; sesiunea bazei de date
        // trebuie sa lucreze tot in UTC, altfel orele se decaleaza cu fusul orar al serverului.
        options: '-c timezone=UTC',
      }),
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
