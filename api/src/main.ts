import 'dotenv/config';
import './common/bigint-json.js';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { PrismaExceptionFilter } from './common/prisma-exception.filter.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // toate rutele API-ului incep cu /api (le deosebim de paginile interfetei web)
  app.setGlobalPrefix('api');
  // validarea automata a DTO-urilor, pentru toate rutele
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  // erorile cunoscute ale bazei de date devin raspunsuri 409 / 400 / 404
  app.useGlobalFilters(new PrismaExceptionFilter());

  // documentatia API-ului: http://localhost:3000/api/docs
  const config = new DocumentBuilder()
    .setTitle('HealthMonitor API')
    .setDescription('API-ul aplicatiei de monitorizare a pacientilor')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, config));

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
