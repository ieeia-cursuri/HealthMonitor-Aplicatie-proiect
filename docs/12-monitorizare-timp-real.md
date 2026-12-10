# Lucrarea 12 – Monitorizare în timp real: WebSocket

## 12.1 Obiectivul etapei

Valorile trimise de dispozitive apar pe ecranul medicului **în momentul în care ajung la server**, fără ca pagina să le ceară. Serverul primește un canal WebSocket (Socket.IO), cu autentificare și cu „camere”: fiecare medic primește doar datele pacienților lui. Interfața primește pagina de monitorizare live.

## 12.2 Ce trebuie să știi dinainte

- [Lucrarea 6](06-ingestia-masuratorilor.md): `POST /api/masuratori`, `MasuratoriService.inregistreaza` și simulatorul care trimite valori la server.
- [Lucrarea 8](08-autentificare-autorizare.md): token-ul JWT și `JwtService`.
- [Lucrarea 9](09-interfata-web.md): proxy-ul Vite pentru `/socket.io` (`ws: true`), `useEffect`.
- [Lucrarea 11](11-grafice-alarme.md): reîmprospătarea periodică (`refetchInterval`).

## 12.3 De ce WebSocket?

### Teorie

Până acum, interfața cerea periodic datele: alarmele la 15 secunde, graficul la 30 de secunde. Această **interogare periodică** (*polling*) este simplă, dar are două neajunsuri:

- o alarmă poate fi văzută cu o întârziere de până la un interval;
- serverul răspunde la multe cereri inutile, al căror răspuns este „nimic nou”.

În HTTP, serverul doar răspunde: nu poate trimite nimic dacă nu a fost întrebat. **WebSocket** este un protocol în care conexiunea dintre browser și server rămâne deschisă. Oricare dintre ei poate trimite mesaje oricând, deci serverul **trimite** datele în momentul în care apar. Este echivalentul modern al comunicației prin socket TCP, cu avantajul că funcționează direct în browser. Conexiunea începe ca o cerere HTTP obișnuită, cu antetul `Upgrade: websocket`, apoi rămâne deschisă.

**Socket.IO** este o bibliotecă peste WebSocket, cu două părți: serverul (`socket.io`) și clientul (`socket.io-client`). Ea adaugă:

- **evenimente cu nume**: `emit('masurare', date)` la un capăt, `on('masurare', ...)` la celălalt;
- **reconectarea automată**, după o întrerupere a rețelei;
- **spațiile de nume** (*namespaces*), de exemplu `/live`;
- **camerele** (*rooms*): grupuri de conexiuni cu un nume, cărora serverul le trimite un mesaj o singură dată.

## 12.4 Gateway-ul

### Teorie

În NestJS, un canal WebSocket este un **gateway**: o clasă cu decoratorul `@WebSocketGateway`, care este și un provider obișnuit, deci poate fi injectat în servicii. Metoda `handleConnection` (din interfața `OnGatewayConnection`) este apelată la fiecare conexiune nouă. Acolo verificăm token-ul și punem clientul în camera potrivită.

Pachetele noi ale serverului, instalate din folderul `api/`:

```powershell
npm install @nestjs/websockets@12 @nestjs/platform-socket.io@12
```

- **@nestjs/websockets** – decoratorii pentru gateway-uri;
- **@nestjs/platform-socket.io** – legătura cu biblioteca `socket.io`, pe care o instalează automat.

Gateway-ul folosește același port ca API-ul (3000): Socket.IO se atașează serverului HTTP existent, pe calea `/socket.io/`.

### În proiect

`api/src/live/live.gateway.ts`:

```typescript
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
```

- **Autentificarea.** Clientul se conectează la spațiul de nume `/live` și trimite token-ul JWT în `auth`. Același `JwtService` din Lucrarea 8 îl verifică. Fără token valid, conexiunea este închisă.
- **Camerele.** Fiecare client intră într-o cameră: `admin` sau `medic:<id>`. O măsurătoare este trimisă doar în camera administratorilor și în camera medicului curant al pacientului. Regula „medicul vede doar pacienții lui” se aplică astfel și în timp real. Un client aflat în ambele camere primește mesajul o singură dată.
- **Evenimentele.** `masurare` pleacă pentru fiecare valoare, iar `alarma` doar pentru valorile care au generat o alarmă.

`LiveModule` (`api/src/live/live.module.ts`) declară și exportă gateway-ul. `MasuratoriModule` îl importă, iar `MasuratoriService` îl apelează după fiecare înregistrare:

```typescript
constructor(
  private readonly prisma: PrismaService,
  private readonly live: LiveGateway,
) {}

// ... in inregistreaza(), dupa citirea masuratorii complete:
this.live.trimiteMasurare(m); // in timp real, catre medicul curant si administratori
return m;
```

Orice valoare primită de la un dispozitiv ajunge deci imediat la medic. `Masurare` are deja tot ce trebuie: pacientul, medicul curant, starea și dacă a generat o alarmă (Lucrarea 6).

### Rezultat

La fiecare conexiune, jurnalul serverului arată utilizatorul:

```
[Nest] 200744  - 12/10/2026, 6:01:45 PM     LOG [LiveGateway] conectat andrei.popescu@clinica.ro
```

## 12.5 Pagina de monitorizare

### Teorie

Conexiunea WebSocket este un **efect**, ca o cerere sau un cronometru: ceva din afara lui React, pornit de componentă. Se deschide în `useEffect`, la afișarea paginii. Funcția întoarsă de `useEffect` (funcția de **curățenie**, *cleanup*) o închide când utilizatorul părăsește pagina. Fără ea, fiecare vizită pe pagină ar deschide o conexiune nouă, iar cele vechi ar continua să primească date.

Datele primite prin WebSocket nu trec prin TanStack Query: sunt un flux de evenimente, nu răspunsul unei cereri. Le păstrăm în `useState`. Actualizarea se face cu o funcție (`setJurnal((j) => [m, ...j])`), care primește mereu valoarea curentă a stării.

Pachetul nou al interfeței, instalat din folderul `web/`:

```powershell
npm install socket.io-client@4
```

> [!WARNING]
> `socket.io-client` depinde de pachetul `ws` (versiunea 8.21), care are o vulnerabilitate cunoscută, corectată în 8.23. `npm install` raportează „3 high severity vulnerabilities”. Corectura este o **suprascriere** (*override*) în `package.json`. Ea obligă npm să folosească versiunea corectată, chiar dacă pachetul care o cere specifică alta:
>
> ```json
> "overrides": {
>   "ws": "^8.23.2"
> }
> ```
>
> După `npm install`, `npm audit` raportează „found 0 vulnerabilities”. Aceeași suprascriere este în `api/package.json`, unde `socket.io-client` este folosit de teste.

### În proiect

Tipul `MasurareLive` (în `web/src/api.ts`) descrie măsurătoarea trimisă de server. Pagina `web/src/pages/Monitor.tsx`:

```tsx
export default function Monitor() {
  const [conectat, setConectat] = useState(false)
  const [ultimele, setUltimele] = useState<Record<string, MasurareLive>>({}) // cheia: pacient-parametru
  const [jurnal, setJurnal] = useState<MasurareLive[]>([])

  useEffect(() => {
    // conexiunea la spatiul de nume /live, cu token-ul JWT (serverul alege camera dupa el)
    const socket = io('/live', { auth: { token: token.citeste() } })
    socket.on('connect', () => setConectat(true))
    socket.on('disconnect', () => setConectat(false))
    socket.on('masurare', (m: MasurareLive) => {
      setUltimele((u) => ({ ...u, [`${m.pacient_id}-${m.cod}`]: m }))
      setJurnal((j) => [m, ...j].slice(0, 15))
    })
    return () => {
      socket.disconnect() // la parasirea paginii inchidem conexiunea
    }
  }, [])

  const carduri = Object.values(ultimele).sort((a, b) => a.pacient_id - b.pacient_id || a.cod.localeCompare(b.cod))
  // ...
}
```

Pagina are trei părți:

- **Eticheta de conexiune**: „conectat” sau „deconectat”.
- **Câte un card pentru fiecare pacient și parametru**, cu ultima valoare primită. O valoare nouă pentru aceeași pereche înlocuiește cardul, pentru că are aceeași cheie (`1-HR`). Cardul are culoarea stării: chenar verde, albastru sau roșu, iar fundalul devine roșu pentru valorile peste prag.
- **Un jurnal cu ultimele 15 valori primite.** Valorile care au generat alarme sunt marcate cu „ALARMĂ”.

`io('/live')`, fără adresă de server, se conectează la originea paginii: în dezvoltare, la Vite. Vite transmite conexiunea mai departe serverului NestJS, prin proxy-ul `/socket.io` cu `ws: true`, configurat din Lucrarea 9.

### Rezultat

Cu serverul, interfața și simulatorul pornite (`PERIOADA_MS=2000` pentru o valoare la 2 secunde), medicul Andrei Popescu vede doar pacienții 1 și 2. Simulatorul trimite valori și pentru pacientul 4 (dispozitivul `HM-THERM-001`, temperatura), dar ele nu ajung la el.

![Monitorizare live: valorile trimise de simulator (medicul Andrei Popescu)](img/web-monitor.png)

*Figura 10: Monitorizare live*

În același timp:

- Maria Ionescu, medicul pacientului 4, vede doar cardul `Pacient 4 · TEMP`;
- administratorul vede toate cele 7 carduri.

Filtrarea se face pe server, prin camere: un medic nici nu primește datele celorlalți. Se poate verifica în *Network → WS*: la conexiunea `/socket.io/…`, tab-ul *Messages* arată fiecare eveniment `masurare` primit.

## Testează

Fiecare comandă rulează în terminalul ei:

```powershell
cd api; npm run start:dev
cd web; npm run dev                       # http://localhost:5173/monitor
cd simulator; $env:PERIOADA_MS=2000; npm start
```

Toate testele:

```powershell
node tests/ruleaza.mjs
```

**Testele e2e ale serverului** (`api/test/app.e2e-spec.ts`, grupul `monitorizare in timp real`). Ele pornesc serverul pe un port liber (`app.listen(0)`) și se conectează cu `socket.io-client`, ca browserul:

```typescript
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
```

Celelalte două teste verifică respingerea unui token invalid și evenimentul `alarma` pentru o valoare anormală.

```
 Test Files  1 passed (1)
      Tests  34 passed (34)
```

**Testul interfeței** (`web/test/monitor.test.tsx`) înlocuiește `socket.io-client` cu un socket simulat (`vi.mock`). Testul „trimite” singur evenimentele și verifică patru lucruri:

- conectarea la `/live` cu token-ul;
- eticheta „conectat”;
- înlocuirea cardului la o valoare nouă, cu jurnalul și marcajul „ALARMĂ”;
- închiderea conexiunii la părăsirea paginii.

```
 Test Files  4 passed (4)
      Tests  18 passed (18)
```

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Implementați gateway-ul și pagina de monitorizare.
> - Deschideți aplicația în două browsere, cu doi medici diferiți. Verificați că fiecare vede doar pacienții lui.
> - Afișați o notificare vizibilă (de exemplu, un banner) la evenimentul `alarma`, oriunde s-ar afla medicul în aplicație.
> - Măsurați întârzierea: diferența dintre momentul măsurării (simulator) și momentul afișării.

> [!IMPORTANT]
> Monitorizarea live funcțională, cu filtrarea pe medic.

Soluția temei: [`solutii/12-monitorizare-timp-real.md`](../solutii/12-monitorizare-timp-real.md).

## Lucrează singur

Acum aplicația pornește din patru terminale: baza de date, serverul, interfața și simulatorul. Pornind de la `etapa-12`, gândește-te cum ai livra aplicația unui spital: ce ar trebui să instaleze, ce comenzi ar rula, cum ar ajunge interfața compilată (`npm run build`) la browser fără Vite? Compară cu Lucrarea 13: `git diff etapa-12 etapa-13 --stat`.

## Întrebări de verificare

1. Ce diferență este între polling și WebSocket? Când este suficient polling-ul?

<details>
<summary>Răspuns</summary>

La **polling**, clientul întreabă periodic serverul dacă există date noi. O informație nouă este văzută cu o întârziere de până la un interval, iar multe cereri sunt inutile: răspunsul este „nimic nou”.

Cu **WebSocket**, conexiunea rămâne deschisă, iar serverul trimite datele în momentul în care apar. Întârzierea este minimă și nu există cereri inutile. Costul: o conexiune permanentă pentru fiecare client și un server mai complicat.

Polling-ul este suficient când datele se schimbă rar sau când o întârziere de câteva zeci de secunde este acceptabilă: statisticile zilnice, lista pacienților, graficul pe 7 zile. Pentru alarme și monitorizarea live, unde contează fiecare secundă, se folosește WebSocket.

</details>

2. Ce sunt camerele (rooms) și de ce le folosim?

<details>
<summary>Răspuns</summary>

O cameră este un **grup de conexiuni** cu un nume. Serverul trimite un mesaj camerei o singură dată, iar mesajul ajunge la toți membrii ei. La conectare, fiecare client este pus în camera rolului său (`admin` sau `medic:<id>`). O măsurătoare este trimisă doar în camera administratorilor și în cea a medicului curant.

Astfel, regula „medicul vede doar pacienții lui” se aplică și în timp real, iar fiecare client primește doar datele care îl privesc. Filtrarea se face pe server: datele celorlalți medici nici nu pleacă spre browser.

</details>

3. Ce se întâmplă dacă pagina nu închide conexiunea în funcția de curățenie din `useEffect`?

<details>
<summary>Răspuns</summary>

Conexiunea rămâne deschisă după ce utilizatorul părăsește pagina, iar la fiecare revenire pe pagină se deschide încă una. Conexiunile se acumulează:

- serverul trimite aceleași mesaje de mai multe ori;
- browserul consumă memorie;
- handler-ele vechi încearcă să actualizeze starea unei componente care nu mai este afișată.

În dezvoltare, `StrictMode` montează componentele de două ori tocmai ca astfel de scăpări să fie observate devreme.

</details>

## Ce s-a schimbat

```powershell
git diff etapa-11 etapa-12 --stat
```

- `api/package.json`: `@nestjs/websockets`, `@nestjs/platform-socket.io`; `socket.io-client` pentru teste; suprascrierea pentru `ws`.
- Apare `api/src/live/` (gateway-ul și modulul). `MasuratoriModule` importă `LiveModule`, iar `MasuratoriService` trimite fiecare măsurătoare prin WebSocket.
- `api/test/app.e2e-spec.ts`: 3 teste noi (34 în total).
- `web/package.json`: `socket.io-client` și suprascrierea pentru `ws`.
- `web/src/api.ts`: tipul `MasurareLive`.
- `web/src/pages/Monitor.tsx`: pagina de monitorizare.
- `web/src/index.css`: cardurile valorilor și jurnalul.
- Teste: `web/test/monitor.test.tsx`, `tests/structura/12_live.test.mjs`.
