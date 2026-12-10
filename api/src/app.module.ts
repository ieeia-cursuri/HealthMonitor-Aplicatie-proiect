import { Module } from '@nestjs/common';
import { NomenclatoareModule } from './nomenclatoare/nomenclatoare.module.js';
import { PacientiModule } from './pacienti/pacienti.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

// Modulul radacina: aduna modulele aplicatiei.
@Module({
  imports: [PrismaModule, PacientiModule, NomenclatoareModule],
})
export class AppModule {}
