import { Module } from '@nestjs/common';
import { PacientiModule } from './pacienti/pacienti.module.js';
import { ParametriModule } from './parametri/parametri.module.js';

// Modulul radacina: aduna modulele aplicatiei.
@Module({
  imports: [PacientiModule, ParametriModule],
})
export class AppModule {}
