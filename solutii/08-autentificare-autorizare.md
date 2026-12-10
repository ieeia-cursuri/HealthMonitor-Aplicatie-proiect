## B.8 Lucrarea 8 – Autentificare și autorizare

Autentificarea, guard-ul global, decoratorii și confirmarea alarmelor sunt cele din lecție (secțiunile 8.4–8.6). Rutele publice sunt doar `POST /api/auth/login` și `POST /api/masuratori`, care are guard-ul propriu, cu cheia dispozitivului. Regula „medicul vede doar pacienții lui” se aplică pe toate rutele cu date despre pacienți, prin apelul `this.pacienti.unul(id, u)` înaintea oricărei citiri.

**Resursele API-ului și drepturile** (verificate de testele e2e):

| Resursă | Operații | Cine |
|---|---|---|
| `/api/auth/login`, `/api/auth/profil` | POST, GET | public / autentificat |
| `/api/pacienti`, `/api/pacienti/:id` | GET, POST, PATCH, DELETE | ADMIN: tot; MEDIC: GET, PATCH pe pacienții proprii |
| `/api/medici`, `/api/parametri` | GET | autentificat |
| `/api/masuratori` | POST | dispozitive (cheia `x-device-key`) |
| `/api/pacienti/:id/ultimele-valori`, `/serie`, `/statistici` | GET | ADMIN; medicul curant |
| `/api/alarme`, `/api/alarme/:id/confirma` | GET, PATCH | GET: ADMIN, MEDIC (doar alarmele pacienților proprii); PATCH: medicul curant |

**Testele pentru drepturi** sunt în `api/test/app.e2e-spec.ts`, grupul `autentificare si autorizare`. Cel mai complet este testul confirmării, care parcurge toate cazurile:

```typescript
it('confirmarea alarmei: medicul curant da, administratorul si alt medic nu', async () => {
  const m = await request(app.getHttpServer())
    .post('/api/masuratori')
    .set('x-device-key', process.env.DEVICE_KEY!)
    .send({ serie: 'HM-CARD-0001', cod: 'HR', valoare: 145 })
    .expect(201);
  const alarme = await http(tokenMedic).get('/api/alarme').expect(200);
  const a = alarme.body.find(
    (x: { valoare: number; masurat_la: string }) => x.valoare === 145 && x.masurat_la === m.body.masurat_la,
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
```

```
 Test Files  1 passed (1)
      Tests  31 passed (31)
```

**Extensia E1 (praguri personalizate)**, din soluția Lucrării 5, primește aceleași reguli:

- metodele `PraguriService` primesc utilizatorul curent (`u: UtilizatorCurent`), iar controllerul îl transmite cu `@Utilizator()`;
- fiecare metodă începe cu `await this.pacienti.unul(pacientId, u)`: 404 pentru un pacient inexistent, 403 pentru pacientul altui medic;
- `PUT` și `DELETE` verifică în plus `u.rol === 'MEDIC'`. Administratorul vede pragurile, dar doar medicul curant le stabilește. `stabilit_de` primește `u.medic_id`;
- controllerul primește `@ApiBearerAuth()`.

Testele extensiei: medicul 1 primește 403 la `PUT /api/pacienti/3/praguri/HR` (pacientul medicului 2) și la `GET /api/pacienti/3/praguri`; administratorul primește 403 la `PUT /api/pacienti/1/praguri/HR`.
