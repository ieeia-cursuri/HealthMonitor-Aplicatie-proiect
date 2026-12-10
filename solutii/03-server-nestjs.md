## B.3 Lucrarea 3 – Primul server NestJS

**Cele patru adrese** (tab-ul *Network*):

| Cerere | Cod | Răspuns |
|----|----|----|
| `GET /api/pacienti` | 200 | lista celor doi pacienți din memorie |
| `GET /api/pacienti/1` | 200 | `{"id":1,"nume":"Matei","prenume":"Ion"}` |
| `GET /api/pacienti/99` | 404 | `{"message":"Pacientul 99 nu exista","error":"Not Found","statusCode":404}` |
| `GET /api/pacienti/abc` | 400 | `{"message":"Validation failed (numeric string is expected)", …}` |

**Modulul `parametri`**, cu datele în memorie, generat cu `nest generate module/controller/service parametri`. Codul unui parametru se caută fără să conteze literele mari sau mici. Codul este în etapă: [`api/src/parametri/parametri.service.ts`](../api/src/parametri/parametri.service.ts) și [`parametri.controller.ts`](../api/src/parametri/parametri.controller.ts).

```typescript
  // codul se cauta fara sa conteze literele mari sau mici
  unul(cod: string): Parametru {
    const p = this.parametri.find((x) => x.cod === cod.toUpperCase());
    if (!p) throw new NotFoundException(`Parametrul ${cod} nu exista`);
    return p;
  }
```

Modulul se adaugă în `imports` din `AppModule` (generatorul o face singur). Testul e2e verifică trei lucruri și trece: lista are 5 elemente, `/api/parametri/hr` întoarce pulsul, iar `/api/parametri/XYZ` dă 404.

**Resursele REST** ale aplicației (fișierul `docs/resurse.md` al studentului), inclusiv extensia E1:

| Resursă | Operații | Cine |
|----|----|----|
| `/api/auth/login`, `/api/auth/profil` | POST, GET | public / autentificat |
| `/api/pacienti`, `/api/pacienti/:id` | GET, POST, PATCH, DELETE | ADMIN: tot; MEDIC: GET, PATCH pe pacienții proprii |
| `/api/medici`, `/api/parametri` | GET | autentificat |
| `/api/masuratori` | POST | dispozitive (cheie `x-device-key`) |
| `/api/pacienti/:id/ultimele-valori`, `/serie`, `/statistici`, `/episoade` | GET | ADMIN; medicul curant |
| `/api/alarme`, `/api/alarme/:id/confirma` | GET, PATCH | GET: ADMIN, MEDIC; PATCH: medicul curant |
| `/api/pacienti/:id/praguri`, `/api/pacienti/:id/praguri/:cod` (E1) | GET, PUT, DELETE | GET: ADMIN, medicul curant; PUT, DELETE: medicul curant |
| WebSocket `/live` | evenimentele `masurare`, `alarma` | camera `admin` sau `medic:<id>` |
