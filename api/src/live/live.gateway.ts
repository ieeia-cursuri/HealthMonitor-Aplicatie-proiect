import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { UtilizatorCurent } from '../auth/auth.decorators.js';
import type { Masurare } from '../masuratori/masuratori.service.js';

// Canal WebSocket (socket.io) pe care serverul "impinge" masuratorile noi catre browser.
// Fiecare client intra intr-o "camera": medicul primeste doar datele pacientilor lui.
@WebSocketGateway({ namespace: '/live', cors: { origin: true } })
export class LiveGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;
  private readonly log = new Logger(LiveGateway.name);

  constructor(private readonly jwt: JwtService) {}

  // la conectare, clientul trimite token-ul JWT (handshake.auth.token)
  async handleConnection(client: Socket) {
    try {
      const u = await this.jwt.verifyAsync<UtilizatorCurent>(client.handshake.auth?.token);
      await client.join(u.rol === 'ADMIN' ? 'admin' : `medic:${u.medic_id}`);
      this.log.log(`conectat ${u.email}`);
    } catch {
      client.disconnect(true); // fara token valid nu primeste date
    }
  }

  // apelata dupa fiecare masuratoare inregistrata: o primesc administratorii si medicul curant
  trimiteMasurare(m: Masurare) {
    const camere = ['admin', `medic:${m.medic_id}`];
    this.server.to(camere).emit('masurare', m);
    if (m.alarma) this.server.to(camere).emit('alarma', m);
  }
}
