import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';

// Transforma erorile Prisma in raspunsuri HTTP cu sens, in loc de "500 Internal server error".
// Codurile Prisma: https://www.prisma.io/docs/orm/reference/error-reference
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(e: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const raspuns = host.switchToHttp().getResponse<Response>();
    const [status, mesaj] =
      e.code === 'P2002'
        ? [HttpStatus.CONFLICT, 'Exista deja o inregistrare cu aceasta valoare unica']
        : e.code === 'P2003'
          ? [HttpStatus.BAD_REQUEST, 'Referinta catre o inregistrare inexistenta sau folosita in alta parte']
          : e.code === 'P2025'
            ? [HttpStatus.NOT_FOUND, 'Inregistrarea nu exista']
            : [HttpStatus.INTERNAL_SERVER_ERROR, 'Eroare la accesul bazei de date'];
    raspuns.status(status).json({ statusCode: status, message: mesaj, cod: e.code });
  }
}
