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
git switch -c lucrul-meu etapa-03       # pornesti de la sfarsitul lucrarii 3
git diff etapa-03 etapa-04              # dupa ce ai lucrat: ce contine solutia lucrarii 4
```

Fără Git: pagina **Releases** a repository-ului → etapa dorită → *Source code (zip)* și documentul Word. Secțiunea următoare, 0.9, explică pe larg ce înseamnă aceste comenzi și cum îți salvezi munca.

### Rezultat

La orice tag, aplicația pornește doar cu pașii din `README.md`. Nu există configurări ascunse.

## 0.9 Cum lucrezi cu etapele și cum îți salvezi munca

Dacă folosești Git pentru prima dată, citește această secțiune înainte de Lucrarea 1. Ea răspunde la trei întrebări: cum ajungi la codul unei etape, cum scrii cod propriu fără să-l pierzi și cum îți compari rezultatul cu soluția.

### Fără Git: citești, descarci, compari

Poți urma îndrumarul și fără să scrii nicio comandă Git:

- **Lecțiile** se citesc direct pe GitHub, în folderul `docs/` al repository-ului [ieeia-cursuri/HealthMonitor-Aplicatie-proiect](https://github.com/ieeia-cursuri/HealthMonitor-Aplicatie-proiect), sau pe site-ul proiectului, https://ieeia-cursuri.github.io/HealthMonitor-Aplicatie-proiect/. Soluțiile temelor (Anexa B) sunt în folderul `solutii/` și pe site, în meniu.
- **Codul unei etape** se descarcă din pagina **Releases** a repository-ului: alegi etapa (de exemplu `etapa-06`), apoi **Source code (zip)**. În aceeași pagină găsești și documentul Word al îndrumarului, așa cum era la acea etapă.
- **Diferențele dintre două etape** se văd în browser. De exemplu, tot ce s-a schimbat de la etapa 5 la etapa 6: https://github.com/ieeia-cursuri/HealthMonitor-Aplicatie-proiect/compare/etapa-05...etapa-06. Schimbi numerele din adresă pentru alte etape.
- **Pentru rulare** ai nevoie de Docker Desktop și de Node.js 24 (instalarea lor este în Lucrarea 1). Baza de date pornește cu `docker compose up -d db`; simulatorul, serverul și interfața se pornesc cu Node.js, cum arată fiecare lucrare. Din Lucrarea 13, toată aplicația (baza, serverul și interfața) pornește și fără Node.js, cu o singură comandă: `docker compose up -d --build`, la http://localhost:8080.

Când vrei să scrii cod propriu, Git devine util: îți păstrează fiecare variantă și îți arată exact prin ce diferă munca ta de soluție.

### Patru noțiuni: commit, tag, ramură, HEAD

#### Teorie

- **Commit** – o „fotografie” a tuturor fișierelor proiectului la un moment dat, cu un mesaj care spune ce s-a schimbat. Commit-urile se înșiră unul după altul și formează **istoricul**. Fiecare are un cod unic, de exemplu `af4c35a`.
- **Tag** (etichetă) – un **semn de carte fix**, pus pe un commit. `etapa-06` arată mereu același commit: proiectul de la sfârșitul Lucrării 6. Tag-urile îndrumarului nu se mută niciodată.
- **Ramură** (*branch*) – un **semn de carte care avansează**. Când faci un commit pe o ramură, ramura se mută singură pe commit-ul nou. Ramura principală a repository-ului se numește `main` și conține ultima versiune.
- **HEAD** – înseamnă **„tu ești aici”**: commit-ul ale cărui fișiere le vezi acum în folder. De obicei, HEAD arată spre o ramură și, prin ea, spre ultimul ei commit.

#### În proiect

Istoricul repository-ului, simplificat. Fiecare `o` este un commit:

```
  etapa-04   etapa-05   etapa-06   etapa-07          etapa-14
     |          |          |          |                 |
 ... o----------o----------o----------o---- ... --------o  <- main  <- HEAD
```

Fiecare tag arată spre commit-ul de la sfârșitul unei lucrări. `main` arată spre ultimul commit. După `git clone`, HEAD arată spre `main`, deci în folder vezi ultima versiune a proiectului.

#### Rezultat

`git log --oneline --decorate` afișează istoricul, cu tag-urile și ramurile fiecărui commit. De exemplu, primele etape (`git log --oneline --decorate -3 etapa-03`):

```
af4c35a (tag: etapa-03) Etapa 3: Primul server NestJS
d084282 (tag: etapa-02) Etapa 2: Programare orientată obiect în TypeScript: simulatorul de senzori
36edbdf (tag: etapa-01) Etapa 1: Mediul de lucru
```

### Starea „detached HEAD” și ramura proprie

#### Teorie

`git switch --detach etapa-05` (sau varianta mai veche, `git checkout etapa-05`) mută HEAD pe commit-ul etichetat `etapa-05`, iar fișierele din folder devin cele de la sfârșitul Lucrării 5. Un tag nu avansează, deci HEAD nu mai stă pe o ramură, ci direct pe un commit. Git numește această stare **detached HEAD** („HEAD desprins”):

```
  etapa-04   etapa-05   etapa-06   etapa-07          etapa-14
     |          |          |          |                 |
 ... o----------o----------o----------o---- ... --------o  <- main
                ^
               HEAD
```

Ca să privești proiectul la o etapă, starea aceasta e perfectă. Problema apare dacă scrii cod și faci commit-uri în ea. Commit-urile noi (`A`, `B`) pornesc din `etapa-05`, dar **nicio ramură nu le ține minte**: doar HEAD arată spre ele.

```
            etapa-05
                |
 ... o----------o----------o----------o---- ... --------o  <- main
                 \
                  A----B  <- HEAD  (nicio ramură nu le ține minte)
```

După `git switch main`, HEAD pleacă spre `main`, iar `A` și `B` rămân fără niciun nume. Nu le mai vezi în `git log`, iar Git le șterge singur după o vreme. Git te avertizează, dar avertismentul se trece ușor cu vederea.

#### În proiect

Soluția este să creezi o ramură proprie chiar de la început, într-un singur pas:

```powershell
git switch -c lucrul-meu etapa-05
```

`switch -c` (*create*) creează ramura `lucrul-meu` pe commit-ul `etapa-05` și te mută pe ea. Fișierele din folder sunt cele de la sfârșitul Lucrării 5, ca după `--detach`, dar acum lucrezi pe o ramură. Fiecare commit nou o face să avanseze:

```
            etapa-05
                |
 ... o----------o----------o----------o---- ... --------o  <- main
                 \
                  A----B  <- lucrul-meu  <- HEAD
```

> [!NOTE]
> **Regula de reținut: tag-ul e pentru privit, ramura e pentru lucrat.**

#### Rezultat

Mesajul afișat de `git checkout etapa-05` (Git 2.51), în care Git însuși recomandă `git switch -c`:

```
Note: switching to 'etapa-05'.

You are in 'detached HEAD' state. You can look around, make experimental
changes and commit them, and you can discard any commits you make in this
state without impacting any branches by switching back to a branch.

If you want to create a new branch to retain commits you create, you may
do so (now or later) by using -c with the switch command. Example:

  git switch -c <new-branch-name>
...
HEAD is now at 270e6d8 Etapa 5: CRUD, validare și documentarea API-ului
```

`git switch --detach etapa-05` afișează doar ultimul rând, iar `git status` arată starea: `HEAD detached at etapa-05`.

Avertismentul care apare dacă ai făcut totuși un commit în starea *detached HEAD* și pleci spre `main`:

```
Warning: you are leaving 1 commit behind, not connected to
any of your branches:

  3bb9625 Incercarea mea

If you want to keep it by creating a new branch, this may be a good time
to do so with:

 git branch <new-branch-name> 3bb9625
```

Dacă vezi acest mesaj, munca nu e încă pierdută: rulează imediat comanda propusă, cu un nume de ramură (`git branch salvare 3bb9625`, cu codul din mesajul tău). Iar cu ramura creată de la început:

```
PS> git switch -c lucrul-meu etapa-05
Switched to a new branch 'lucrul-meu'
```

### Cum îți salvezi munca: trei niveluri

#### Teorie

Munca ta poate fi salvată în trei locuri, fiecare mai sigur decât cel dinainte:

| Nivel | Ce faci | Unde ajunge munca | Te apără de |
|---|---|---|---|
| 1. Fișierul | **Ctrl+S** în VS Code | pe disc | închiderea editorului |
| 2. Istoricul local | `git add` + `git commit` | în istoricul Git din folderul proiectului | o modificare greșită: te întorci la orice commit |
| 3. Copia online | `git push` | pe GitHub, în contul tău | pierderea sau schimbarea calculatorului |

#### În proiect

**Nivelul 2: commit-ul.** Trei comenzi, pe ramura ta:

```powershell
git status
git add .
git commit -m "Lucrarea 6: serviciul masuratorilor"
```

- `git status` arată ce s-a schimbat de la ultimul commit: fișierele modificate și fișierele noi (*untracked*, pe care Git nu le urmărește încă).
- `git add .` pregătește toate schimbările din folderul curent (punctul) pentru commit.
- `git commit -m "..."` face „fotografia”, cu un mesaj scurt despre ce ai lucrat.

> [!NOTE]
> **Commit-uri dese, ca niște puncte de salvare dintr-un joc.** De fiecare dată când ceva merge (un test trece, o rută răspunde, o pagină se afișează), fă un commit. Dacă după aceea strici ceva, te întorci la ultimul punct bun.

**Nivelul 3: copia online.** Repository-ul îndrumarului este complet: toate etapele sunt deja publicate. De aceea, după `git clone` ai pe calculator **tot proiectul de referință**: istoricul, toate etapele și toate tag-urile. Nu mai ai nevoie de repository-ul îndrumarului ca să lucrezi. Pentru o copie de siguranță online, îți faci **propriul repository** pe GitHub și lucrezi în el complet independent. Poate fi **public** sau **privat**; privat înseamnă că rezolvările tale nu sunt vizibile pentru alții.

1. Pe GitHub (un cont gratuit e suficient): **New repository** (butonul **+** din dreapta sus) → un nume, de exemplu `healthmonitor-app` → **Public** sau **Private** → **nu** bifa *Add a README*: repository-ul trebuie să fie gol → **Create repository**.
2. În folderul proiectului de pe calculator:

```powershell
git remote set-url origin https://github.com/numele-tau/healthmonitor-app.git
git push -u origin --all
git push origin --tags
```

`numele-tau` este numele contului tău de GitHub, iar `healthmonitor-app` numele ales pentru repository.

- `git remote set-url origin ...` schimbă adresa lui `origin` (adresa de la care ai clonat): până acum era repository-ul îndrumarului, de acum este repository-ul tău.
- `git push -u origin --all` trimite toate ramurile (`main` și ramurile tale, de exemplu `lucrul-meu`). `-u` (*upstream*) ține minte legătura dintre fiecare ramură și copia ei online; după aceea, un simplu `git push` e suficient.
- `git push origin --tags` trimite tag-urile, adică etapele (`etapa-00` … `etapa-14`). Astfel, și repository-ul tău online are toate etapele, pentru comparații.

La primul push, Git îți cere să te autentifici pe GitHub, într-o fereastră a browserului.

> [!NOTE]
> **Livrabilul temelor** (secțiunea 0.11) se încarcă tot cu `git push`, în repository-ul tău. Dacă cadrul didactic ți-a dat un alt repository pentru proiect, folosește adresa lui în comanda `git remote set-url`.

**Rutina zilnică**, după ce ai lucrat:

```powershell
git add .
git commit -m "ce am lucrat azi"
git push
```

> [!NOTE]
> **Copia online este doar o copie de siguranță.** Poți lucra și fără ea: după `git clone`, totul există deja pe calculatorul tău (etapele, soluțiile, istoricul). Copia online te apără doar de pierderea sau schimbarea calculatorului.

#### Rezultat

`git status` după ce ai modificat `api/src/app.module.ts` și ai creat folderul `api/src/masuratori/`:

```
On branch lucrul-meu
Changes not staged for commit:
  (use "git add <file>..." to update what will be committed)
  (use "git restore <file>..." to discard changes in working directory)
	modified:   api/src/app.module.ts

Untracked files:
  (use "git add <file>..." to include in what will be committed)
	api/src/masuratori/

no changes added to commit (use "git add" and/or "git commit -a")
```

Commit-ul:

```
[lucrul-meu 4c807be] Lucrarea 6: serviciul masuratorilor
 3 files changed, 63 insertions(+), 1 deletion(-)
 create mode 100644 api/src/masuratori/masuratori.module.ts
 create mode 100644 api/src/masuratori/masuratori.service.ts
```

La primul `git push -u origin --all`, Git confirmă legătura pentru fiecare ramură:

```
branch 'lucrul-meu' set up to track 'origin/lucrul-meu'.
branch 'main' set up to track 'origin/main'.
```

Iar `git push origin --tags` trimite cele 15 etape:

```
 * [new tag]         etapa-00 -> etapa-00
 * [new tag]         etapa-01 -> etapa-01
...
 * [new tag]         etapa-14 -> etapa-14
```

> [!NOTE]
> **Dacă profesorul publică o corectură**
>
> Repository-ul tău nu mai este legat de cel al îndrumarului. Ca să primești o corectură, adaugi adresa îndrumarului cu numele `curs` și aduci noutățile:
>
> ```powershell
> git remote add curs https://github.com/ieeia-cursuri/HealthMonitor-Aplicatie-proiect.git
> git fetch curs --tags
> ```
>
> Prima comandă se dă o singură dată. Corecturile ajung în `curs/main`: le vezi cu `git log --oneline main..curs/main`, iar `git switch main`, apoi `git merge curs/main` le aduc în ramura ta `main`.

### Compară-te cu soluția

#### În proiect

Ai pornit de la `etapa-05` și ai scris singur partea ghidată a Lucrării 6 (exercițiul „Lucrează singur” din Lucrarea 5). Soluția este tag-ul `etapa-06`:

```powershell
git diff etapa-06
git diff --stat etapa-06 -- api/src simulator/src
```

- `git diff etapa-06` arată, rând cu rând, prin ce diferă fișierele tale de soluția Lucrării 6. Rândurile cu `-` sunt în soluție și lipsesc la tine; rândurile cu `+` sunt la tine și nu sunt în soluție. Ieșirea lungă se parcurge cu săgețile; ieși cu tasta `q`.
- Diferă și lecțiile, testele, soluțiile și documentul Word, pentru că ele vin odată cu etapa. Ca să vezi doar codul, pune după `--` folderele care te interesează. `--stat` afișează doar lista fișierelor și numărul de rânduri diferite.

Soluția **temei pe proiectul propriu** nu este în cod, ci în Anexa B: `solutii/06-ingestia-masuratorilor.md`, prezentă din `etapa-06` (și pe site). Ea se citește după ce ai încercat singur.

Ca să te muți între versiuni, schimbi ramura:

```powershell
git switch main
git switch lucrul-meu
```

`git switch main` aduce în folder ultima versiune a proiectului, iar `git switch lucrul-meu` te întoarce la munca ta. Fă întâi commit: cu modificări nesalvate în Git, schimbarea ramurii se oprește cu eroarea `Your local changes to the following files would be overwritten by checkout`.

#### Rezultat

`git diff --stat etapa-06 -- api/src simulator/src`, după ce ai scris modulul și serviciul măsurătorilor, dar nu și controllerul, DTO-ul, garda și trimiterea din simulator:

```
 api/src/masuratori/cheie-dispozitiv.guard.ts | 14 ----------
 api/src/masuratori/dto/masurare-noua.dto.ts  | 21 ---------------
 api/src/masuratori/masuratori.controller.ts  | 19 --------------
 simulator/src/http-sender.ts                 | 39 ----------------------------
 simulator/src/index.ts                       | 39 +++++-----------------------
 5 files changed, 6 insertions(+), 126 deletions(-)
```

Fișierele tale `masuratori.module.ts`, `masuratori.service.ts` și `app.module.ts` nu apar în listă: sunt identice cu soluția. Mai ai de scris controllerul cu DTO-ul și garda, apoi trimiterea valorilor din simulator.

### Varianta fără linie de comandă

Aceiași pași se pot face și cu butoane:

- **GitHub Desktop** (https://desktop.github.com): *Clone repository*, *Current branch → New branch*, *Commit to lucrul-meu*, apoi *Push origin*. Adresa lui `origin` se schimbă și din *Repository → Repository settings → Remote*, cu adresa repository-ului tău.
- **Panoul Source Control din VS Code** (iconița cu ramificații din bara din stânga): lista fișierelor modificate, butonul **+** (echivalentul lui `git add`), câmpul pentru mesaj și butonul **Commit**, apoi **Sync Changes** (trimite commit-urile noi în repository-ul tău, ca `git push`). Pentru o ramură nouă, încă netrimisă, butonul se numește **Publish Branch**. Numele ramurii apare în colțul din stânga jos; un clic pe el te lasă să creezi o ramură sau să schimbi ramura.

> [!NOTE]
> **Unde rulezi comenzile git.** Pe Windows, comenzile `git` din această secțiune merg la fel în PowerShell și în **Git Bash**, terminalul instalat odată cu Git (clic dreapta în folder → *Open Git Bash here*). Restul comenzilor din îndrumar sunt scrise pentru PowerShell.

## 0.10 Testele automate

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

## 0.11 Desfășurare și evaluare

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

## 0.12 Pentru cine vine din laboratorul C\#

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
