import { Module } from '@nestjs/common';
import { LiveGateway } from './live.gateway.js';

// Monitorizarea in timp real (lucrarea 12). JwtService vine din AuthModule (modul global).
@Module({
  providers: [LiveGateway],
  exports: [LiveGateway],
})
export class LiveModule {}
