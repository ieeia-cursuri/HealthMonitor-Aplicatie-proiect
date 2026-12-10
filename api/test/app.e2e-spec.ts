import 'dotenv/config';
import '../src/common/bigint-json.js';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

// Teste end-to-end: pornesc aplicatia completa si trimit cereri HTTP reale.
// Necesita baza de date HealthMonitor pornita (cu datele initiale din scripturile sql/).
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

  // lucrarile 3-4 ----------------------------------------------------
  it('GET /api/pacienti intoarce pacientii din baza de date', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/pacienti')
      .expect(200);
    expect(r.body.length).toBeGreaterThanOrEqual(10);
  });

  it('GET /api/pacienti/1: fisa cu medic, dispozitive si consultatii', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/pacienti/1')
      .expect(200);
    expect(r.body).toMatchObject({
      id: 1,
      nume: 'Matei',
      prenume: 'Ion',
      medici: { id: 1 },
    });
    expect(r.body.dispozitive[0].dispozitiv_parametri.length).toBeGreaterThan(
      0,
    );
    expect(r.body.consultatii.length).toBeGreaterThan(0);
  });

  it('orele sunt corecte (sesiunea bazei de date in UTC)', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/pacienti/1')
      .expect(200);
    // in baza: 2027-09-01 10:00 ora Romaniei (+03) = 07:00 UTC
    const c = r.body.consultatii.find((x: { diagnostic: string }) =>
      x.diagnostic.startsWith('Hipertensiune'),
    );
    expect(c.data_consultatie).toBe('2027-09-01T07:00:00.000Z');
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

  it('GET /api/parametri: pragurile sunt numere, nu text', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/parametri')
      .expect(200);
    expect(r.body).toHaveLength(5);
    const hr = r.body.find((p: { cod: string }) => p.cod === 'HR');
    expect(hr).toMatchObject({ denumire: 'Puls', prag_min: 60, prag_max: 100 });
  });

  it('GET /api/medici', async () => {
    const r = await request(app.getHttpServer()).get('/api/medici').expect(200);
    expect(r.body.map((m: { nume: string }) => m.nume)).toContain('Popescu');
  });
});
