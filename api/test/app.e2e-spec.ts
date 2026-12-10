import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

// Teste end-to-end: pornesc aplicatia completa si trimit cereri HTTP reale.
describe('HealthMonitor API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const modul = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modul.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  // lucrarea 3 -------------------------------------------------------
  it('GET /api/pacienti intoarce lista', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/pacienti')
      .expect(200);
    expect(r.body.length).toBeGreaterThan(0);
  });

  it('GET /api/pacienti/1 intoarce pacientul 1', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/pacienti/1')
      .expect(200);
    expect(r.body).toMatchObject({ id: 1, nume: 'Matei', prenume: 'Ion' });
  });

  it('GET /api/pacienti/99 raspunde cu 404', () => {
    return request(app.getHttpServer()).get('/api/pacienti/99').expect(404);
  });

  it('GET /api/pacienti/abc raspunde cu 400 (ParseIntPipe)', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/pacienti/abc')
      .expect(400);
    expect(r.body.message).toContain('numeric string is expected');
  });

  it('GET /api/parametri: lista, cautarea fara majuscule si 404', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/parametri')
      .expect(200);
    expect(r.body).toHaveLength(5);
    const hr = await request(app.getHttpServer())
      .get('/api/parametri/hr')
      .expect(200);
    expect(hr.body.denumire).toBe('Puls');
    await request(app.getHttpServer()).get('/api/parametri/XYZ').expect(404);
  });
});
