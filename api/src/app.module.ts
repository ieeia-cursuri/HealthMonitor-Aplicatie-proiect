import { Module } from '@nestjs/common';
import { AlarmeModule } from './alarme/alarme.module.js';
import { AuthModule } from './auth/auth.module.js';
import { MasuratoriModule } from './masuratori/masuratori.module.js';
import { NomenclatoareModule } from './nomenclatoare/nomenclatoare.module.js';
import { PacientiModule } from './pacienti/pacienti.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

// Modulul radacina: aduna modulele aplicatiei.
@Module({
  imports: [PrismaModule, AuthModule, PacientiModule, NomenclatoareModule, MasuratoriModule, AlarmeModule],
})
export class AppModule {}
