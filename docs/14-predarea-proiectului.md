# Lucrarea 14 – Predarea proiectului

## 14.1 Obiectivul etapei

Proiectul se predă așa cum îl va vedea evaluatorul: clonat din repository, pe alt calculator, pornit doar cu pașii din `README.md`. Lucrarea parcurge această probă pe codul de referință, apoi lista de verificare a predării, fiecare punct cu comanda care îl dovedește. Proba a găsit două probleme reale: o pornire care eșua pe calculatoarele cu proiectul HealthMonitor DB și o scurgere de informații la autentificare. Amândouă sunt corectate în această etapă.

## 14.2 Ce trebuie să știi dinainte

- [Lucrarea 0](00-introducere.md), secțiunea 0.11: grila de evaluare și condiția de acceptare.
- [Lucrarea 8](08-autentificare-autorizare.md): autentificarea cu bcrypt și JWT, filtrarea pe medic.
- [Lucrarea 12](12-monitorizare-timp-real.md): alarmele trimise prin WebSocket.
- [Lucrarea 13](13-livrare-docker.md): sistemul complet în Docker Compose.

## 14.3 Pornirea de la zero, din repository

### Teorie

În folderul de lucru, aplicația pornește aproape sigur. Acolo există însă lucruri care nu sunt în repository:

- fișierul `.env`, exclus din Git;
- `node_modules` și clientul Prisma generat;
- volumul Docker cu baza de date deja creată;
- fișiere create, dar necomise.

Evaluatorul nu le are. De aceea proba se face într-un **folder nou**, cu o clonă proaspătă, urmând **doar** pașii din README. Orice pas care lipsește din README apare imediat. Comenzile din îndrumar:

```powershell
git clone <adresa-repository>
cd <folder>
docker compose down -v                       # sterge o eventuala baza veche (volumul)
docker compose --profile demo up -d --build
# http://localhost:8080
```

`docker compose down -v` șterge și volumul, deci baza se creează din nou din `sql/`. Așa se verifică și scripturile SQL: un script lipsă (de exemplu cel al extensiei) se observă abia pe o bază nouă.

### În proiect

Proba s-a făcut pe tag-ul `etapa-13`, clonat de pe GitHub într-un folder nou, pe calculatorul pe care s-au scris lecțiile. Acolo rulau deja baza de dezvoltare (`hm-db`) și o altă bază PostgreSQL, pe portul 5432. Este situația obișnuită a unui student care a parcurs și proiectul HealthMonitor DB: acela folosește tot containerul `hm-db` și portul 5432.

Prima pornire a eșuat:

```
docker compose up -d db
 Container hm-db  Error response from daemon: Conflict. The container name "/hm-db"
 is already in use by container "f8606a28aad2...". You have to remove (or rename)
 that container to be able to reuse that name.
```

După eliberarea numelui, a eșuat portul:

```
 Container hm-db  Error response from daemon: failed to set up container networking: ...
 Bind for 127.0.0.1:5432 failed: port is already allocated
```

Niciuna nu este o eroare a codului. Amândouă țin de calculator, deci rezolvarea lor trebuie să fie în README. README-ul primește, sub pornirea în Docker, cele trei cazuri:

| Mesaj | Rezolvare |
|---|---|
| `The container name "/hm-db" is already in use` | `docker compose down` în folderul celuilalt proiect. Containerul se șterge, datele lui rămân în volum. |
| `Bind for 127.0.0.1:5432 failed: port is already allocated` | `DB_PORT=5433` în `.env` |
| portul 8080 ocupat | `WEB_PORT=8081` în `.env` (interfața: http://localhost:8081) |

### Rezultat

Cu celălalt proiect oprit și un fișier `.env` cu două linii (`DB_PORT=5433`, `WEB_PORT=8081`), clona pornește în 10 secunde (imaginile erau deja construite):

```
SERVICE     STATUS                   PORTS
db          Up 5 seconds (healthy)   127.0.0.1:5433->5432/tcp
api         Up 1 second              3000/tcp
simulator   Up 1 second
web         Up 1 second              0.0.0.0:8081->80/tcp, [::]:8081->80/tcp
```

`git status` nu arată fișierul `.env`: este exclus din Git. Baza a fost creată de la zero: 14 133 de măsurători din `sql/`, plus cele trimise de simulator. Autentificarea și rutele SPA răspund prin nginx.

> [!NOTE]
> `docker compose down` în celălalt proiect nu pierde date: volumul rămâne, iar la următorul `docker compose up` baza revine așa cum era. Pe calculatorul de test, baza de dezvoltare avea 15 369 de măsurători înainte și după probă.

## 14.4 Lista de verificare

### Teorie

Lista din îndrumar este criteriul de acceptare a proiectului. Pentru fiecare punct, nu e suficient să **credem** că e îndeplinit: îl arătăm cu o comandă sau cu o pagină. O regulă verificată doar în interfață nu este o regulă: oricine poate trimite cereri direct la API, cu `curl` sau cu Swagger.

### În proiect

Comenzile au rulat pe clona proaspătă, cu interfața pe portul 8082. `$T` este token-ul lui `andrei.popescu@clinica.ro` (medic), `$A` cel al administratorului.

| Punct | Comanda | Rezultat |
|---|---|---|
| README: pornire, conturi | citirea lui, apoi proba din 14.3 | aplicația pornește doar cu pașii lui |
| rutele sunt protejate | `curl /api/pacienti` (fără token) | `401 Lipseste token-ul de autentificare` |
| datele sunt validate | `POST /api/pacienti` cu `{"nume":""}`, ca administrator | `400` cu lista câmpurilor greșite |
| rutele sunt documentate | `GET /api/docs-json` | 15 operații. Toate au `bearer`, mai puțin `login` (publică) și `POST /api/masuratori` (antetul `x-device-key`) |
| testele e2e trec | `node tests/ruleaza.mjs` | toate testele trec (secțiunea Testează) |
| medicul vede doar pacienții lui, **în API** | `GET /api/pacienti/3` cu `$T` | `403 Pacientul nu este in grija dumneavoastra` |
| serverul folosește `hm_app` | `pg_stat_activity` (mai jos) | conexiunile serverului sunt ale lui `hm_app` |
| niciun secret în Git | `git ls-files \| grep .env`; `git check-ignore -v .env api/.env` | doar `.env.example` și `api/.env.example` sunt în Git; `.env` este ignorat de `.gitignore` |
| istoricul Git | `git log --oneline`; `git tag` | un commit și un tag pentru fiecare lucrare (`etapa-00` … `etapa-13`) |

Conexiunile la bază, văzute din PostgreSQL:

```sql
SELECT usename, count(*) FROM pg_stat_activity
WHERE datname = 'healthmonitor' AND usename IS NOT NULL GROUP BY usename;
```

```
 usename  | count
----------+-------
 hm_app   |     4
 postgres |     1
```

Cele 4 conexiuni `hm_app` sunt ale serverului (pool-ul Prisma). Conexiunea `postgres` este chiar `psql`-ul care a rulat interogarea.

Interfața se verifică în browser, cu fiecare cont: login, lista de pacienți, fișa, formularul, graficele, alarmele, monitorizarea live. Codul de referință nu are pagini de extensie. La proiectul propriu, lista include și paginile extensiei alese.

### Rezultat

Toate punctele sunt îndeplinite pe clona `etapa-13`. O greșeală de securitate a trecut însă de listă: nu o prinde niciun test, iar lista nu o cere explicit. Este subiectul secțiunii următoare.

## 14.5 O scurgere de informații: timpul de răspuns la autentificare

### Teorie

La un login greșit, serverul răspunde la fel, cu `401 Email sau parola incorecta`, fie că emailul nu există, fie că parola e greșită (Lucrarea 8). Scopul: un atacator să nu poată afla ce conturi există. Mesajul identic nu ajunge însă. Contează și **timpul** răspunsului.

`bcrypt.compare` este lent intenționat: cu costul 10, durează zeci de milisecunde. Dacă serverul o apelează doar când contul există, răspunsul pentru un email inexistent vine mult mai repede. Diferența se vede din afară, fără acces la cod. Este un **atac prin canal lateral de timp** (*timing attack*). Rezolvarea: comparația se face întotdeauna. Când contul nu există, parola se compară cu un hash fals, cu același cost.

### În proiect

Codul din Lucrarea 8 (`api/src/auth/auth.service.ts`):

```ts
if (!u || !u.activ || !(await bcrypt.compare(parola, u.parola_hash))) {
```

Pentru `u === null`, operatorul `||` se oprește la `!u`, deci `bcrypt.compare` nu mai rulează. Codul corectat:

```ts
// Hash-ul unei parole oarecare, cu acelasi cost (10) ca hash-urile din baza de date.
// Pentru un email inexistent comparam parola cu el, ca raspunsul sa dureze la fel:
// altfel, timpul de raspuns ar dezvalui ce conturi exista (lucrarea 14).
const HASH_FALS = bcrypt.hashSync('parola-pentru-conturi-inexistente', 10);
...
    // comparatia se face mereu, chiar si fara cont: acelasi mesaj si acelasi timp
    // pentru email gresit si parola gresita, deci nu dezvaluim ce conturi exista
    const parolaCorecta = await bcrypt.compare(parola, u?.parola_hash ?? HASH_FALS);
    if (!u || !u.activ || !parolaCorecta) {
```

`HASH_FALS` se calculează o singură dată, la încărcarea modulului. Un test unitar nou, `api/src/auth/auth.service.spec.ts`, verifică regula fără bază de date. `PrismaService` este înlocuit cu un obiect care nu găsește utilizatorul, iar testul cere ca `bcrypt.compare` să fi fost apelat:

```ts
const compara = vi.spyOn(bcrypt, 'compare');
await expect(serviciu(null).login('nimeni@clinica.ro', 'oarecare')).rejects.toThrow(
  UnauthorizedException,
);
expect(compara).toHaveBeenCalledTimes(1);
```

Testele unitare (`*.spec.ts`) rulează la `npm test` înaintea celor e2e. Ele nu intră în imaginea Docker: `tsconfig.build.json` le exclude din compilare.

### Rezultat

Timpii măsurați pe serverul de dezvoltare, câte 8 login-uri cu parolă greșită (prima cerere include încălzirea serverului):

| Email | Înainte (ms) | După (ms) |
|---|---|---|
| `admin@clinica.ro` (există) | 90 – 128 | 88 – 105 |
| `nimeni@clinica.ro` (nu există) | 7 – 8 | 88 – 91 |

Înainte, un singur login era suficient pentru a afla dacă un email are cont. După corectură, timpii sunt la fel. Testul nou trece cu corectura și pică fără ea:

```
× email inexistent: parola se verifica tot cu bcrypt (acelasi timp de raspuns)
Tests  1 failed | 1 passed (2)
```

> [!WARNING]
> Toate testele e2e treceau și cu codul vechi: ele verifică **ce** răspunde serverul, nu **cât** durează. Greșelile de securitate de acest fel se găsesc citind codul cu întrebarea „ce află un atacator din răspuns?”.

## 14.6 Prezentarea

### Teorie

Fiecare student are 10–15 minute. Prezentarea arată aplicația funcționând de la zero, nu doar slide-uri. Apoi studentul răspunde la întrebări din listele de la sfârșitul lucrărilor, pe codul propriu. Ordinea propusă:

1. pornirea din repository (`docker compose --profile demo up -d --build`);
2. autentificarea ca administrator: toți pacienții, crearea unui pacient;
3. autentificarea ca medic: doar pacienții lui; `403` la un pacient străin, arătat în Swagger;
4. fluxul complet: simulatorul trimite o valoare anormală → alarma apare live → medicul o confirmă;
5. extensia proprie, în API și în interfață;
6. întrebările.

### În proiect

Fluxul de la pasul 4 a fost parcurs pe clona proaspătă, cu un script care face ce face interfața: login ca medic, conexiune WebSocket la `/live` prin nginx, apoi confirmarea. Prima alarmă a sosit după 30 de secunde, la o valoare a pulsului de peste 100 bpm:

```
alarma live dupa 30 s: {"id":14215,"pacient_id":1,"medic_id":1,"cod":"HR","unitate":"bpm",
  "valoare":101,"masurat_la":"2026-12-10T16:22:43.686Z","stare":"PESTE_PRAG","alarma":true}
GET /api/alarme      → {"id":233,"tip":"PESTE_PRAG","pacient":"Matei Ion","cod":"HR","valoare":101,
                        "prag_min":60,"prag_max":100, ...}
PATCH /api/alarme/233/confirma → 200 {"id":233,"confirmata_la":"2026-12-10T16:22:43.777Z"}
```

În interfață, aceiași pași se văd pe pagina **Monitorizare live** (Figura 10), apoi pe pagina **Alarme** (Figura 9), unde medicul apasă „Confirmă”.

### Rezultat

Simulatorul adaugă o abatere mare cu probabilitatea de 5% la fiecare citire (`probAnomalie` din `pump-sensor-values.ts`), iar nu orice abatere depășește pragul. Momentul alarmei nu se poate deci alege. Pentru o prezentare sigură, valoarea anormală se poate trimite direct, cu cheia dispozitivului (Lucrarea 6). În PowerShell:

```powershell
Invoke-RestMethod -Method Post http://localhost:8080/api/masuratori -Headers @{ 'x-device-key' = 'cheie-dispozitive-dev' } -ContentType 'application/json' -Body '{"serie":"HM-CARD-0001","cod":"HR","valoare":140}'
```

Răspunsul are `"stare":"PESTE_PRAG","alarma":true`, iar alarma apare imediat pe paginile medicului `andrei.popescu@clinica.ro`.

## Testează

```powershell
node tests/ruleaza.mjs
cd api
npm test
```

`npm test` din `api/` rulează acum două suite: testele unitare (2, din `auth.service.spec.ts`) și cele e2e. `tests/structura/14_predare.test.mjs` verifică trei lucruri:

- README-ul descrie pornirea în Docker și conflictele de nume și de port;
- niciun fișier `.env` nu este în Git;
- autentificarea compară parola și când contul nu există.

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Clonați repository-ul propriu într-un folder nou și porniți-l urmând **doar** README-ul. Completați README-ul cu orice pas lipsă.
> - Parcurgeți lista de verificare din 14.4 pe proiectul propriu, cu comenzile de acolo, și notați rezultatul fiecărui punct.
> - Căutați în codul propriu de autentificare scurgerea din 14.5 și corectați-o, cu un test.
> - Pregătiți prezentarea după ordinea din 14.6.

> [!IMPORTANT]
> Aplicația pornește din repository cu `docker compose up`, pe o bază nouă, iar fiecare punct din lista de verificare are o comandă care îl dovedește.

Soluția temei: [`solutii/14-predarea-proiectului.md`](../solutii/14-predarea-proiectului.md).

## Lucrează singur

Pornind de la `etapa-14`, adăugați aplicației extensia aleasă, de la baza de date până la interfață. Soluțiile lucrărilor 5, 8, 10 și 11 arată drumul pentru extensia E1 (praguri personalizate). Apoi repetați proba din 14.3: scriptul SQL al extensiei trebuie să fie în `sql/`, ca să ruleze pe o bază nouă.

## Întrebări de verificare

1. De ce proba de predare se face pe o clonă nouă, nu în folderul de lucru?

<details>
<summary>Răspuns</summary>

Folderul de lucru conține lucruri care nu sunt în repository: fișierul `.env`, `node_modules`, clientul Prisma generat, volumul Docker cu baza deja creată, fișiere necomise. Aplicația poate porni acolo chiar dacă README-ul sau repository-ul sunt incomplete. Clona nouă are exact ce primește evaluatorul.

În proba din această lucrare, clona a scos la iveală conflictul de nume `hm-db` și portul ocupat. În folderul de lucru, ele nu apăreau niciodată.

</details>

2. De ce restricția „medicul vede doar pacienții lui” trebuie verificată în API, nu doar în interfață?

<details>
<summary>Răspuns</summary>

Interfața este doar un client al API-ului. Oricine are un token valid poate trimite cereri direct, cu `curl`, Postman sau Swagger, ocolind interfața. Dacă restricția există doar în interfață (de exemplu, lista nu afișează pacienții altor medici), `GET /api/pacienti/3` ar întoarce totuși datele.

De aceea regula este în serviciul NestJS și răspunde cu `403`. Interfața doar o reflectă, ca să nu afișeze butoane care ar da eroare.

</details>

3. Mesajul de eroare la login este identic pentru email greșit și parolă greșită. De ce nu este suficient?

<details>
<summary>Răspuns</summary>

Atacatorul vede și cât durează răspunsul. Dacă `bcrypt.compare` (lent intenționat) rulează doar pentru conturile existente, un email inexistent primește răspunsul de aproximativ 15 ori mai repede (7 ms față de 90 ms în proiectul nostru). Din timp se află ce conturi există, iar atacul cu parole se concentrează pe ele.

Rezolvarea este ca `bcrypt.compare` să ruleze mereu: pentru un cont inexistent, cu un hash fals de același cost.

</details>

## Corecturi la lecțiile anterioare

Tag-urile publicate nu se modifică, de aceea corecturile sunt notate aici:

- **Lucrarea 13**, secțiunea „Ce s-a schimbat”: `.env.example` de la rădăcină nu apare în etapa 13. El exista din etapa 0 (doar cu `DB_PORT`) și primește în etapa 13 variabilele lui Docker Compose: `WEB_PORT`, `JWT_SECRET`, `DEVICE_KEY`, `DB_PASSWORD`.
- **Lucrarea 9**: README-ul primește în etapa 9 secțiunea „Pornirea aplicației” (serverul, simulatorul, interfața, conturile de test). Lecția 9 nu o pomenește în „Ce s-a schimbat”.
- **Lucrarea 8**: autentificarea dezvăluia prin timpul de răspuns ce conturi există (secțiunea 14.5). Corectura este în etapa 14.

## Ce s-a schimbat

```powershell
git diff etapa-13 etapa-14 --stat
```

- `api/src/auth/auth.service.ts`: comparația parolei se face și când contul nu există (`HASH_FALS`).
- Apare `api/src/auth/auth.service.spec.ts`, primul test unitar al serverului.
- `README.md`: ce faci când pornirea în Docker eșuează (numele `hm-db`, portul bazei, portul interfeței).
- Apare `tests/structura/14_predare.test.mjs`.
