import 'dotenv/config';
import '../src/common/bigint-json.js';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaExceptionFilter } from '../src/common/prisma-exception.filter.js';

// Teste end-to-end: pornesc aplicatia completa si trimit cereri HTTP reale.
// Necesita baza de date HealthMonitor pornita (cu datele initiale din scripturile sql/).
describe('HealthMonitor API (e2e)', () => {
  let app: INestApplication<App>;
  let tokenAdmin: string;
  let tokenMedic: string; // andrei.popescu@clinica.ro, medicul 1

  // autentificarea cu un cont de test (sql/07_utilizatori.sql)
  const login = async (email: string) => {
    const r = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, parola: 'parola123' })
      .expect(200);
    return r.body.access_token as string;
  };
  // o cerere cu token-ul dat (implicit, administratorul)
  const http = (token = tokenAdmin) =>
    request.agent(app.getHttpServer()).set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    const modul = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modul.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new PrismaExceptionFilter());
    await app.init();
    tokenAdmin = await login('admin@clinica.ro');
    tokenMedic = await login('andrei.popescu@clinica.ro');
  });

  afterAll(async () => {
    await app.close();
  });

  // lucrarile 3-4 ----------------------------------------------------
  it('GET /api/pacienti intoarce o pagina din pacientii bazei de date', async () => {
    const r = await http().get('/api/pacienti').expect(200);
    expect(r.body.total).toBeGreaterThanOrEqual(10);
    expect(r.body).toMatchObject({ pagina: 1, pe_pagina: 20 });
  });

  it('GET /api/pacienti/1: fisa cu medic, dispozitive si consultatii', async () => {
    const r = await http().get('/api/pacienti/1').expect(200);
    expect(r.body).toMatchObject({
      id: 1,
      nume: 'Matei',
      prenume: 'Ion',
      medici: { id: 1 },
    });
    expect(r.body.dispozitive[0].dispozitiv_parametri.length).toBeGreaterThan(0);
    expect(r.body.consultatii.length).toBeGreaterThan(0);
  });

  it('orele sunt corecte (sesiunea bazei de date in UTC)', async () => {
    const r = await http().get('/api/pacienti/1').expect(200);
    // in baza: 2027-09-01 10:00 ora Romaniei (+03) = 07:00 UTC
    const c = r.body.consultatii.find((x: { diagnostic: string }) =>
      x.diagnostic.startsWith('Hipertensiune'),
    );
    expect(c.data_consultatie).toBe('2027-09-01T07:00:00.000Z');
  });

  it('GET /api/pacienti/99 raspunde cu 404', () => {
    return http().get('/api/pacienti/99').expect(404);
  });

  it('GET /api/pacienti/abc raspunde cu 400 (ParseIntPipe)', async () => {
    const r = await http().get('/api/pacienti/abc').expect(400);
    expect(r.body.message).toContain('numeric string is expected');
  });

  it('GET /api/parametri: pragurile sunt numere, nu text', async () => {
    const r = await http().get('/api/parametri').expect(200);
    expect(r.body).toHaveLength(5);
    const hr = r.body.find((p: { cod: string }) => p.cod === 'HR');
    expect(hr).toMatchObject({ denumire: 'Puls', prag_min: 60, prag_max: 100 });
  });

  it('GET /api/medici', async () => {
    const r = await http().get('/api/medici').expect(200);
    expect(r.body.map((m: { nume: string }) => m.nume)).toContain('Popescu');
  });

  // lucrarea 5 -------------------------------------------------------
  const nou = {
    cnp: '2900101226799',
    nume: 'Test',
    prenume: 'Ana',
    data_nasterii: '1990-01-01',
    sex: 'F',
    medic_id: 1,
  };

  it('cautare si paginare: ?cautare=ru&pagina=1&pe_pagina=2', async () => {
    const r = await http().get('/api/pacienti?cautare=ru&pagina=1&pe_pagina=2').expect(200);
    expect(r.body.pe_pagina).toBe(2);
    expect(r.body.date.length).toBeLessThanOrEqual(2);
    for (const p of r.body.date) expect(`${p.nume} ${p.prenume}`.toLowerCase()).toContain('ru');
  });

  it('valideaza datele unui pacient nou: toate erorile deodata', async () => {
    const r = await http()
      .post('/api/pacienti')
      .send({
        cnp: '123',
        nume: '',
        prenume: 'Y',
        data_nasterii: '2000-01-01',
        sex: 'Z',
        medic_id: '1',
        rol: 'x',
      })
      .expect(400);
    const mesaje = r.body.message.join(' | ');
    expect(mesaje).toContain('property rol should not exist');
    expect(mesaje).toContain('CNP');
    expect(mesaje).toContain('sex must be one of the following values: M, F');
    expect(mesaje).toContain('medic_id must be an integer number');
  });

  it('CRUD: creeaza (201), CNP duplicat (409), modifica (200), sterge (204)', async () => {
    const c = await http().post('/api/pacienti').send(nou).expect(201);
    expect(c.body).toMatchObject({ cnp: nou.cnp, nume: 'Test' });
    const id = c.body.id;
    try {
      const d = await http().post('/api/pacienti').send(nou).expect(409);
      expect(d.body).toMatchObject({ cod: 'P2002' });
      const m = await http().patch(`/api/pacienti/${id}`).send({ telefon: '0700111222' }).expect(200);
      expect(m.body).toMatchObject({ telefon: '0700111222', nume: 'Test' });
    } finally {
      await http().delete(`/api/pacienti/${id}`).expect(204);
    }
    await http().delete(`/api/pacienti/${id}`).expect(404);
  });

  it('un medic inexistent este refuzat cu 400 (cheie straina, P2003)', async () => {
    const r = await http()
      .post('/api/pacienti')
      .send({ ...nou, cnp: '2900101226798', medic_id: 999 })
      .expect(400);
    expect(r.body.cod).toBe('P2003');
  });
  // lucrarea 6: ingestia masuratorilor --------------------------------
  describe('POST /api/masuratori', () => {
    const cheie = () => process.env.DEVICE_KEY!;
    const trimite = (corp: object) =>
      request(app.getHttpServer()).post('/api/masuratori').set('x-device-key', cheie()).send(corp);

    it('fara cheia dispozitivului raspunde cu 401', () => {
      return request(app.getHttpServer())
        .post('/api/masuratori')
        .send({ serie: 'HM-CARD-0001', cod: 'HR', valoare: 72 })
        .expect(401);
    });

    it('inregistreaza o masuratoare si genereaza alarma', async () => {
      const r = await trimite({ serie: 'HM-CARD-0001', cod: 'HR', valoare: 131 }).expect(201);
      expect(r.body).toMatchObject({
        pacient_id: 1,
        medic_id: 1,
        cod: 'HR',
        valoare: 131,
        stare: 'PESTE_PRAG',
        alarma: true,
      });
    });

    it('o valoare normala nu genereaza alarma', async () => {
      const r = await trimite({ serie: 'HM-CARD-0001', cod: 'HR', valoare: 72 }).expect(201);
      expect(r.body).toMatchObject({ stare: 'NORMAL', alarma: false });
    });

    it('respinge o valoare imposibila fizic (triggerul din baza de date)', async () => {
      const r = await trimite({ serie: 'HM-CARD-0001', cod: 'HR', valoare: 400 }).expect(400);
      expect(r.body.message).toContain('imposibila');
    });

    it('respinge un dispozitiv necunoscut si un parametru nemasurat (procedura)', async () => {
      const a = await trimite({ serie: 'XX', cod: 'HR', valoare: 70 }).expect(400);
      expect(a.body.message).toBe('Dispozitiv necunoscut: XX');
      const b = await trimite({ serie: 'HM-CARD-0001', cod: 'TEMP', valoare: 37 }).expect(400);
      expect(b.body.message).toBe('Dispozitivul HM-CARD-0001 nu masoara parametrul TEMP');
    });

    it('respinge un moment din viitor (constrangerea ck_mas_timp)', async () => {
      const maine = new Date(Date.now() + 86_400_000).toISOString();
      const r = await trimite({ serie: 'HM-CARD-0001', cod: 'HR', valoare: 72, moment: maine }).expect(400);
      expect(r.body.message).toBe('Momentul masurarii nu poate fi in viitor');
    });
  });
  // lucrarea 7: rapoartele ----------------------------------------------
  describe('rapoarte', () => {
    it('ultimele valori ale pacientului, cu starea fiecareia', async () => {
      const r = await http().get('/api/pacienti/1/ultimele-valori').expect(200);
      expect(r.body.map((u: { cod: string }) => u.cod)).toEqual(['BP_DIA', 'BP_SYS', 'HR', 'SPO2']);
      for (const u of r.body) {
        expect(typeof u.valoare).toBe('number');
        expect(['SUB_PRAG', 'NORMAL', 'PESTE_PRAG']).toContain(u.stare);
      }
    });

    it('seria de timp agregata pe ore', async () => {
      const r = await http().get('/api/pacienti/1/serie?cod=HR&ore=6&pas=1 hour').expect(200);
      expect(r.body.length).toBeGreaterThan(0);
      for (const p of r.body) {
        expect(p.minim).toBeLessThanOrEqual(p.medie);
        expect(p.medie).toBeLessThanOrEqual(p.maxim);
        expect(new Date(p.t).getUTCMinutes()).toBe(0); // intervale de o ora
      }
    });

    it('un pas care nu este in lista este refuzat cu 400', () => {
      return http().get('/api/pacienti/1/serie?cod=HR&pas=7 minutes').expect(400);
    });

    it('statisticile zilnice, pe zilele calendarului local', async () => {
      const r = await http().get('/api/pacienti/1/statistici?zile=2').expect(200);
      const hr = r.body.filter((s: { cod: string }) => s.cod === 'HR');
      expect(hr.length).toBeGreaterThan(0);
      expect(hr.length).toBeLessThanOrEqual(2);
      expect(hr[0].zi).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(hr[0].nr_anormale).toBeLessThanOrEqual(hr[0].nr_valori);
    });

    it('rapoartele unui pacient inexistent raspund cu 404', () => {
      return http().get('/api/pacienti/99/statistici').expect(404);
    });
  });
  // lucrarea 8: autentificare si autorizare ---------------------------
  describe('autentificare si autorizare', () => {
    it('refuza cererile fara token (401)', async () => {
      const r = await request(app.getHttpServer()).get('/api/pacienti').expect(401);
      expect(r.body.message).toBe('Lipseste token-ul de autentificare');
    });

    it('refuza un token modificat (401)', () => {
      return http(tokenMedic + 'x')
        .get('/api/pacienti')
        .expect(401);
    });

    it('acelasi mesaj pentru parola gresita si pentru email inexistent', async () => {
      const a = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'andrei.popescu@clinica.ro', parola: 'gresita' })
        .expect(401);
      const b = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'nimeni@clinica.ro', parola: 'parola123' })
        .expect(401);
      expect(a.body.message).toBe('Email sau parola incorecta');
      expect(b.body.message).toBe(a.body.message);
    });

    it('login: token-ul si datele utilizatorului, fara hash-ul parolei', async () => {
      const r = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'andrei.popescu@clinica.ro', parola: 'parola123' })
        .expect(200);
      expect(r.body.access_token.split('.')).toHaveLength(3); // antet.continut.semnatura
      expect(r.body.utilizator).toEqual({
        id: 2,
        email: 'andrei.popescu@clinica.ro',
        rol: 'MEDIC',
        medic_id: 1,
      });
      const p = await http(tokenMedic).get('/api/auth/profil').expect(200);
      expect(p.body).toMatchObject({ rol: 'MEDIC', medic_id: 1 });
    });

    it('medicul vede doar pacientii lui', async () => {
      const r = await http(tokenMedic).get('/api/pacienti').expect(200);
      expect(r.body.total).toBeGreaterThan(0);
      for (const p of r.body.date) expect(p.medic_id).toBe(1);
      const a = await http().get('/api/pacienti').expect(200);
      expect(a.body.total).toBeGreaterThan(r.body.total);
    });

    it('403 pentru pacientul altui medic, si in rapoarte', async () => {
      const r = await http(tokenMedic).get('/api/pacienti/3').expect(403);
      expect(r.body.message).toBe('Pacientul nu este in grija dumneavoastra');
      await http(tokenMedic).get('/api/pacienti/3/ultimele-valori').expect(403);
      await http(tokenMedic).patch('/api/pacienti/3').send({ telefon: '0700000000' }).expect(403);
    });

    it('doar administratorul creeaza si sterge pacienti (403 pentru medic)', async () => {
      await http(tokenMedic).post('/api/pacienti').send(nou).expect(403);
      const r = await http(tokenMedic).delete('/api/pacienti/5').expect(403);
      expect(r.body.message).toBe('Nu aveti dreptul sa accesati aceasta resursa');
    });

    it('alarmele: medicul vede doar alarmele pacientilor lui', async () => {
      const r = await http(tokenMedic).get('/api/alarme').expect(200);
      expect(r.body.length).toBeGreaterThan(0);
      for (const a of r.body) expect(a.medic_id).toBe(1);
    });

    it('confirmarea alarmei: medicul curant da, administratorul si alt medic nu', async () => {
      const m = await request(app.getHttpServer())
        .post('/api/masuratori')
        .set('x-device-key', process.env.DEVICE_KEY!)
        .send({ serie: 'HM-CARD-0001', cod: 'HR', valoare: 145 })
        .expect(201);
      const alarme = await http(tokenMedic).get('/api/alarme').expect(200);
      const a = alarme.body.find(
        (x: { valoare: number; masurat_la: string }) =>
          x.valoare === 145 && x.masurat_la === m.body.masurat_la,
      );
      expect(a).toBeDefined();
      await http().patch(`/api/alarme/${a.id}/confirma`).expect(403);
      const alt = await login('maria.ionescu@clinica.ro');
      await http(alt).patch(`/api/alarme/${a.id}/confirma`).expect(403);
      const c = await http(tokenMedic).patch(`/api/alarme/${a.id}/confirma`).expect(200);
      expect(c.body.id).toBe(a.id);
      await http(tokenMedic).patch(`/api/alarme/${a.id}/confirma`).expect(409);
      await http(tokenMedic).patch('/api/alarme/999999999/confirma').expect(404);
    });
  });
  // lucrarea 12 ------------------------------------------------------
  describe('monitorizare in timp real (WebSocket)', () => {
    let adresa: string;
    const deschise: Socket[] = [];

    // un client socket.io conectat la /live cu token-ul dat; asteapta conectarea sau respingerea
    const conecteaza = (token: string) =>
      new Promise<Socket>((rezolva) => {
        const s = io(`${adresa}/live`, { auth: { token }, transports: ['websocket'], reconnection: false });
        deschise.push(s);
        s.on('connect', () => setTimeout(() => rezolva(s), 100)); // timp pentru intrarea in camera
        s.on('disconnect', () => rezolva(s));
        s.on('connect_error', () => rezolva(s));
      });
    // masuratorile primite de un client
    const primite = (s: Socket, eveniment = 'masurare') => {
      const lista: { pacient_id: number; cod: string; valoare: number }[] = [];
      s.on(eveniment, (m) => lista.push(m));
      return lista;
    };
    const trimite = (serie: string, cod: string, valoare: number) =>
      request(app.getHttpServer())
        .post('/api/masuratori')
        .set('x-device-key', process.env.DEVICE_KEY!)
        .send({ serie, cod, valoare })
        .expect(201);
    const pauza = (ms: number) => new Promise((r) => setTimeout(r, ms));

    beforeAll(async () => {
      await app.listen(0); // un port liber, ales de sistem
      adresa = await app.getUrl(); // de exemplu http://[::1]:54321
    });

    afterAll(() => deschise.forEach((s) => s.disconnect()));

    it('fara token valid, conexiunea este inchisa', async () => {
      const s = await conecteaza('token-invalid');
      await pauza(200);
      expect(s.connected).toBe(false);
    });

    it('medicul primeste doar masuratorile pacientilor lui; administratorul pe toate', async () => {
      const admin = primite(await conecteaza(tokenAdmin));
      const andrei = primite(await conecteaza(tokenMedic));
      const maria = primite(await conecteaza(await login('maria.ionescu@clinica.ro')));
      await trimite('HM-CARD-0001', 'HR', 77); // pacientul 1, medicul 1 (Andrei Popescu)
      await trimite('HM-CARD-0003', 'HR', 78); // pacientul 3, medicul 2 (Maria Ionescu)
      await pauza(300);
      expect(admin.map((m) => m.valoare)).toEqual([77, 78]);
      expect(andrei.map((m) => m.valoare)).toEqual([77]);
      expect(maria.map((m) => m.valoare)).toEqual([78]);
      expect(andrei[0]).toMatchObject({ pacient_id: 1, cod: 'HR', stare: 'NORMAL', alarma: false });
    });

    it('o valoare anormala produce si evenimentul alarma', async () => {
      const s = await conecteaza(tokenMedic);
      const alarme = primite(s, 'alarma');
      await trimite('HM-CARD-0001', 'HR', 150);
      await trimite('HM-CARD-0001', 'HR', 80);
      await pauza(300);
      expect(alarme).toEqual([expect.objectContaining({ valoare: 150, stare: 'PESTE_PRAG', alarma: true })]);
    });
  });
});
