# Introducere

## 0.1 Obiectivul etapei

Afli ce construim: o **aplicație web** prin care medicul urmărește de la distanță starea pacienților. Afli din ce părți este formată aplicația și cu ce tehnologii o scriem. Pornești baza de date a proiectului cu o singură comandă și înveți să folosești repository-ul de pe GitHub: cum alegi o etapă, cum o descarci și cum îi rulezi testele.

## 0.2 Ce trebuie să știi dinainte

Proiectul continuă proiectul **HealthMonitor DB** ([github.com/ieeia-cursuri/HealthMonitor-DataBase-proiect](https://github.com/ieeia-cursuri/HealthMonitor-DataBase-proiect)), în care s-a construit baza de date PostgreSQL. **Nu este obligatoriu să-l fi parcurs.** Baza de date este inclusă complet în acest repository (folderul `sql/`). Ea se creează și se populează singură la prima pornire, iar [Anexa A](anexa-a-baza-de-date.md) explică fiecare tabel și fiecare script.

Ai nevoie de noțiuni de programare (variabile, funcții, clase) și de câteva noțiuni SQL (`SELECT`, `JOIN`). Restul se explică pe parcurs.

## 0.3 Aplicația HealthMonitor

### Teorie

O **aplicație web** rulează în browser, dar datele ei stau pe un **server**. Browserul cere datele prin rețea, folosind protocolul **HTTP**. Serverul le citește din baza de date și le trimite înapoi, de obicei în format **JSON** (text cu structura obiectelor JavaScript). Partea de pe server se numește **API** (*Application Programming Interface*): o listă de adrese, numite *rute*, prin care alte programe cer sau trimit date. Exemplu: `GET /api/pacienti` cere lista pacienților.

### În proiect

O clinică monitorizează pacienți care stau acasă. Fiecare pacient poartă dispozitive (brățări, plasturi) care măsoară periodic pulsul, tensiunea, saturația de oxigen și temperatura. La sfârșitul lucrărilor, aplicația are **patru părți**:

- **baza de date PostgreSQL** a proiectului HealthMonitor DB, cu mici completări (conturi de utilizator, drepturi pentru aplicație);
- **serverul (API-ul)**, scris în **NestJS** (Node.js, limbajul TypeScript), care expune datele prin cereri HTTP și accesează baza de date prin **Prisma**;
- **interfața web**, scrisă în **React** și construită cu **Vite**, prin care medicul vede pacienții, graficele, alarmele și valorile în timp real;
- **simulatorul de senzori**, un program TypeScript care joacă rolul dispozitivelor purtate de pacienți și trimite valori către server.

![Arhitectura aplicației HealthMonitor](img/arhitectura.png)

*Figura 1: Arhitectura aplicației HealthMonitor*

### Rezultat

Fluxul complet, pe care îl prezinți la predare: simulatorul trimite o valoare anormală → baza de date generează o alarmă → serverul o „împinge” prin WebSocket în browser → medicul o vede imediat și o confirmă.

## 0.4 Tehnologiile folosite

| Componentă | Tehnologie (versiunea folosită) | Rol |
|----|----|----|
| Limbaj | TypeScript 7, Node.js 24 LTS | același limbaj pe server, în browser și în simulator |
| Server | NestJS 12 | organizarea codului în module, controllere, servicii; validare; securitate |
| Acces la date | Prisma ORM 7 + driverul pg | interogări tipizate și SQL direct pentru rapoarte |
| Interfață | React 19, Vite 8, React Router 8 | componente, rutare, server de dezvoltare rapid |
| Date în interfață | TanStack Query 5 | cereri către API, cache, reîmprospătare automată |
| Grafice | Recharts 3 | evoluția parametrilor în timp |
| Timp real | Socket.IO 4 (WebSocket) | serverul „împinge” valorile noi către browser |
| Teste | Vitest 4 + Supertest | teste automate ale simulatorului și ale API-ului |
| Livrare | Docker, Docker Compose, nginx | pornirea întregului sistem cu o singură comandă |

> [!WARNING]
> Ecosistemul JavaScript evoluează repede. Exemplele au fost scrise și testate cu versiunile din tabel, fixate în fișierele `package.json` ale proiectului. Dacă la instalare apar versiuni majore noi, cu altă sintaxă, instalează versiunea folosită în îndrumar (de exemplu `npm install prisma@7`), apoi discută cu cadrul didactic trecerea la versiunea nouă. La redactare existau deja Prisma 8 (în test) și Vitest 5; proiectul rămâne la Prisma 7 și Vitest 4.

## 0.5 Organizarea proiectului

### Teorie

Un **monorepo** este un singur repository Git care conține mai multe aplicații. Avantajul: o modificare care atinge baza de date, serverul și interfața deodată ajunge într-un singur commit, iar oricine clonează repository-ul primește tot sistemul.

### În proiect

```
HealthMonitor-Aplicatie-proiect/
├── docker-compose.yml   baza de date; din lucrarea 13, toată aplicația
├── README.md            prezentare, pornire, cuprinsul etapelor
├── sql/                 scripturile bazei: 01-06 (Anexa A) + 07, 08 (aplicația web)
├── data/                fișierul CSV importat de sql/02_seed.sql
├── simulator/           simulatorul de senzori (lucrările 1, 2 și 6)
├── api/                 serverul NestJS (lucrările 3-8 și 12)
├── web/                 interfața React (lucrările 9-12)
├── docs/                lecțiile (acest text) și anexele
├── tests/               testele automate și baza de test
├── solutii/             soluțiile temelor (Anexa B)
├── scripts/             generarea documentului Word
├── word/                documentul Word generat
└── model/               modelul Word al îndrumarului (nu se modifică)
```

Folderele `simulator/`, `api/` și `web/` apar pe rând, în lucrările în care se construiesc.

### Rezultat

La `etapa-00`, repository-ul conține doar baza de date, lecțiile și testele. Codul aplicației începe în Lucrarea 1.

## 0.6 Baza de date, inclusă în proiect

### Teorie

Imaginea oficială `postgres` din Docker are o regulă utilă: la **prima** pornire, când volumul cu date este gol, rulează automat, în ordine alfabetică, toate scripturile `.sql` din folderul `/docker-entrypoint-initdb.d`. Dacă montăm acolo folderul `sql/` al proiectului, baza se creează și se populează fără nicio comandă manuală.

### În proiect

Fișierul [`docker-compose.yml`](../docker-compose.yml) montează folderele `sql/` și `data/` în container:

```yaml
    volumes:
      - hm-data:/var/lib/postgresql                   # datele bazei (persista intre reporniri)
      - ./sql:/docker-entrypoint-initdb.d:ro          # scripturile 01-06, rulate la prima pornire
      - ./data:/data:ro                               # fisierul CSV importat de 02_seed.sql
```

Scripturile `sql/01_schema.sql` … `sql/06_roles.sql` sunt starea finală a proiectului HealthMonitor DB: 8 tabele, datele de referință pentru profilul cardiac, măsurătorile simulate pentru ultimele 7 zile, view-urile, procedurile, triggerele și utilizatorii cu drepturi minime. Le găsești explicate, cu tot codul, în [Anexa A](anexa-a-baza-de-date.md).

Pornirea, din folderul proiectului (cu Docker Desktop pornit):

```powershell
docker compose up -d db
docker exec -it hm-db psql -U postgres -d healthmonitor -c "SELECT count(*) FROM masuratori;"
```

### Rezultat

În jurnalul containerului (`docker logs hm-db`) se văd scripturile rulate la prima pornire:

```
/usr/local/bin/docker-entrypoint.sh: running /docker-entrypoint-initdb.d/01_schema.sql
/usr/local/bin/docker-entrypoint.sh: running /docker-entrypoint-initdb.d/02_seed.sql
/usr/local/bin/docker-entrypoint.sh: running /docker-entrypoint-initdb.d/03_generator.sql
/usr/local/bin/docker-entrypoint.sh: running /docker-entrypoint-initdb.d/04_views.sql
/usr/local/bin/docker-entrypoint.sh: running /docker-entrypoint-initdb.d/05_plpgsql.sql
/usr/local/bin/docker-entrypoint.sh: running /docker-entrypoint-initdb.d/06_roles.sql
PostgreSQL init process complete; ready for start up.
```

Iar interogarea întoarce numărul de măsurători generate (valoarea exactă depinde de ora la care pornești baza):

```
 count 
-------
 14175
(1 row)
```

> [!WARNING]
> Scripturile de inițializare rulează **doar pe un volum gol**. Dacă modifici un script din `sql/` sau vrei măsurători proaspete (generatorul produce valori pentru ultimele 7 zile față de momentul rulării), recreează baza: `docker compose down -v`, apoi `docker compose up -d db`. Opțiunea `-v` șterge volumul cu date.

> [!NOTE]
> Portul 5432 este deja ocupat dacă pe calculator rulează alt server PostgreSQL. Creează în folderul proiectului un fișier `.env` cu linia `DB_PORT=5433`. Docker Compose îl citește automat și publică baza pe portul 5433. Fișierul `.env` nu se pune în Git.

Cine a parcurs proiectul HealthMonitor DB poate folosi baza proprie, cu varianta proprie. Condiția este ca scripturile ei să ruleze în ordine pe o bază goală, exact cum cerea predarea acelui proiect.

## 0.7 Varianta individuală și extensia

Fiecare student păstrează **profilul de pacient și extensia** din proiectul HealthMonitor DB, sau le primește acum de la cadrul didactic dacă nu a parcurs acel proiect. Exemplele din lecții folosesc profilul cardiac (puls, tensiune, saturație de oxigen, temperatură). Fiecare student le adaptează la parametrii variantei proprii.

Extensia (praguri personalizate, tratamente, mentenanța dispozitivelor etc.) trebuie să primească în aplicație **un modul propriu în API și cel puțin o pagină în interfață**, proiectate de student, fără exemplu în lecții. Ca model de nivel de detaliu, soluțiile temelor (folderul `solutii/`) rezolvă extensia **E1 – praguri personalizate**, de la baza de date până în interfață.

## 0.8 Cum folosești repository-ul

### Teorie

Un **tag** Git este un nume fix dat unui commit. Fiecare lucrare are un tag `etapa-NN`, care conține proiectul exact în starea de la sfârșitul lucrării: codul, lecția, testele și soluția temei. Un tag publicat nu se mai modifică. O corectură apare într-o etapă următoare.

### În proiect

```powershell
git clone https://github.com/ieeia-cursuri/HealthMonitor-Aplicatie-proiect
cd HealthMonitor-Aplicatie-proiect
git switch --detach etapa-03            # proiectul la sfarsitul lucrarii 3
```

Vrei să rezolvi singur lucrarea următoare și să compari apoi cu soluția?

```powershell
git switch -c incercarea-mea etapa-03   # pornesti de la sfarsitul lucrarii 3
git diff etapa-03 etapa-04              # dupa ce ai lucrat: ce contine solutia lucrarii 4
```

Fără Git: pagina **Releases** a repository-ului → etapa dorită → *Source code (zip)* și documentul Word.

### Rezultat

La orice tag, aplicația pornește doar cu pașii din `README.md`. Nu există configurări ascunse.

## 0.9 Testele automate

### Teorie

Un **test automat** este un program care verifică alt program. Îl rulezi după fiecare modificare și afli imediat dacă ai stricat ceva. Testele unei etape le includ pe ale tuturor etapelor anterioare.

### În proiect

Scriptul [`tests/ruleaza.mjs`](../tests/ruleaza.mjs) rulează toate testele, pe Windows, Linux sau macOS:

- verifică structura repository-ului (`tests/structura/`);
- pornește o bază de test **separată** (containerul `hm-app-test`, cu datele în memorie), creată din `sql/` exact ca baza de lucru, și rulează testele SQL din `tests/db/`;
- pentru fiecare aplicație existentă (`simulator/`, `api/`, `web/`) instalează pachetele, dacă lipsesc, și rulează `npm test`.

```powershell
node tests/ruleaza.mjs
```

Baza de lucru `hm-db` nu este atinsă de teste. GitHub rulează aceleași teste la fiecare push (fișierul `.github/workflows/teste.yml`).

### Rezultat

```
Testele de structura (tests/structura/):
  [OK]   00_repo.test.mjs
Pornesc baza de test (hm-app-test, creata din sql/)...
Testele bazei de date (tests/db/):
  [OK]   00_baza.sql
TOATE TESTELE AU TRECUT.
```

## 0.10 Desfășurare și evaluare

- Fiecare lucrare are o parte ghidată și o **temă pe proiectul propriu**. Livrabilul se încarcă în repository (commit) înainte de lucrarea următoare.
- Lecțiile reproduc fragmentele importante ale codului de referință (profilul cardiac). Codul complet este în tag-ul etapei, iar codul pentru varianta proprie îl scrie studentul.
- Întrebările de verificare de la sfârșitul fiecărei lecții sunt cele la care trebuie să poți răspunde la predare, pe codul propriu. Răspunsurile sunt ascunse sub întrebări, iar soluțiile-model ale temelor sunt în `solutii/`. Se consultă după ce ai încercat singur.

> [!WARNING]
> Condiție de acceptare: aplicația pornește din repository cu `docker compose up` (Lucrarea 14).

| Componentă | Lucrări | Pondere | Ce urmărim |
|----|----|----|----|
| Simulator | 2, 6 | 10% | clase corect proiectate, evenimente, trimitere robustă (erori, server oprit) |
| API: date și validare | 3–5 | 20% | CRUD corect, DTO-uri, coduri HTTP potrivite, erori tratate, Swagger |
| API: măsurători și rapoarte | 6–7 | 15% | ingestie prin procedură, rapoarte din view-uri, teste e2e |
| Securitate | 8 | 15% | parole hash, JWT, guard global, roluri, filtrarea pe medic, hm_app |
| Interfață | 9–11 | 20% | pagini funcționale, stări de încărcare și eroare, grafice, formulare |
| Timp real și livrare | 12–13 | 10% | WebSocket cu camere, Docker Compose complet |
| Extensia și prezentarea | 14 | 10% | extensia implementată în API și interfață; răspunsuri pe cod |

## 0.11 Pentru cine vine din laboratorul C\#

Cine a parcurs vechiul laborator HealthMonitor (C#, WinForms) va recunoaște ideile:

| Laboratorul anterior (C#, WinForms) | Laboratorul actual (TypeScript, web) | Lucrare |
|----|----|----|
| proiectul „Sensor” (Console Application) | proiectul simulator (Node.js) | 2 |
| SensorValue, enum SensorType | SensorValue, enum SensorType | 2 |
| PumpSensorValues cu System.Timers.Timer | PumpSensorValues cu setInterval | 2 |
| delegate + event newSensorValueEvent | EventEmitter, evenimentul `valoare` | 2 |
| soluție cu proiecte multiple, referințe între proiecte | monorepo: simulator, api, web | 1 |
| proiectul DataStore, SQLite, ADO.NET | modulele NestJS, PostgreSQL, Prisma | 4–7 |
| fereastra DataPresentation, DataGridView | paginile React, tabele, grafice Recharts | 9–11 |
| controalele GUI nu sunt thread-safe (Invoke) | starea React se modifică doar prin setState | 9, 12 |
| TCPCommClient / TCPCommServer, fire de execuție | HTTP (fetch) și WebSocket (Socket.IO), cod asincron | 6, 12 |
| proiectul de Setup (.msi) | imagini Docker, Docker Compose | 13 |

## Testează

Cu Docker Desktop și Node.js pornite (instalarea lor este în Lucrarea 1):

```powershell
docker compose up -d db
docker exec -it hm-db psql -U postgres -d healthmonitor -c "SELECT pacient, cod, valoare, unitate, stare FROM v_ultima_masurare WHERE pacient_id = 1;"
node tests/ruleaza.mjs
```

```
  pacient  |  cod   | valoare | unitate | stare  
-----------+--------+---------+---------+--------
 Matei Ion | HR     |   71.00 | bpm     | NORMAL
 Matei Ion | BP_SYS |  105.00 | mmHg    | NORMAL
 Matei Ion | BP_DIA |   71.00 | mmHg    | NORMAL
 Matei Ion | SPO2   |   96.00 | %       | NORMAL
(4 rows)
```

## Lucrează singur

Citește [Anexa A](anexa-a-baza-de-date.md) și răspunde, cu interogări pe baza pornită: câți pacienți are fiecare medic? Ce parametri măsoară dispozitivul `HM-THERM-001`? Câte alarme neconfirmate are pacientul 2? Vei folosi aceste date în toate lucrările.

## Ce s-a schimbat

Etapa 0 este prima etapă: conține scheletul repository-ului, baza de date (Anexa A), rulatorul de teste și generatorul documentului Word.
