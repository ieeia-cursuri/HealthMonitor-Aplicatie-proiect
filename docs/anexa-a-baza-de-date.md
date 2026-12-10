# Anexa A – Baza de date HealthMonitor: creare și populare

Anexa face proiectul **independent** de proiectul HealthMonitor DB. Conține tot ce trebuie pentru a crea și popula baza de date pe care se sprijină aplicația: structura, datele, view-urile, procedurile, triggerele și utilizatorii. Scripturile sunt starea finală a proiectului HealthMonitor DB ([github.com/ieeia-cursuri/HealthMonitor-DataBase-proiect](https://github.com/ieeia-cursuri/HealthMonitor-DataBase-proiect)), pe profilul cardiac. Cine vrea să înțeleagă în detaliu cum au fost proiectate găsește acolo câte o lecție pentru fiecare.

## A.1 Crearea bazei

Baza se creează automat la prima pornire a containerului, din scripturile folderului `sql/` (secțiunea 0.6):

```powershell
docker compose up -d db                 # prima pornire: creeaza si populeaza baza
docker compose down -v                  # sterge baza (volumul); urmatorul "up" o recreeaza
```

Scripturile rulează **în ordinea numelor** și fiecare se bazează pe cele dinainte:

| Script | Ce face | Rezultat |
|----|----|----|
| `01_schema.sql` | creează cele 8 tabele, constrângerile și indexurile | structura bazei |
| `02_seed.sql` | introduce datele de referință și importă `data/pacienti.csv` | 4 medici, 10 pacienți, 5 parametri, 7 dispozitive, 5 consultații |
| `03_generator.sql` | generează măsurători simulate pentru ultimele 7 zile, la 15 minute | circa 14 000 de măsurători |
| `04_views.sql` | creează view-urile folosite de aplicație | 4 view-uri și un view materializat |
| `05_plpgsql.sql` | creează triggerele, funcțiile și procedurile; generează alarmele pentru măsurătorile existente | circa 200 de alarme |
| `06_roles.sql` | creează utilizatorii `hm_app` (aplicația) și `hm_raport` (rapoarte), cu drepturi minime | 2 roluri |

Aplicația web adaugă pe parcurs două scripturi: `07_utilizatori.sql` (conturile aplicației, Lucrarea 8) și `08_drepturi_api.sql` (procedura de ingestie adaptată și drepturile serverului, Lucrarea 6).

> [!NOTE]
> Fără Docker, scripturile se pot rula manual, în ordine, pe o bază goală numită `healthmonitor`, de exemplu cu `psql -U postgres -d healthmonitor -f sql/01_schema.sql` și așa mai departe. Scriptul `02_seed.sql` citește fișierul CSV de la calea `/data/pacienti.csv`. Calea se schimbă dacă serverul PostgreSQL nu rulează în Docker.

## A.2 Modelul datelor

![Modelul entitate-asociere al exemplului cardiac](img/model-ea-cardiac.png)

*Figura A.1: Modelul entitate-asociere al bazei (profilul cardiac)*

| Tabel | Ce păstrează | Legături |
|----|----|----|
| `medici` | medicii clinicii | – |
| `pacienti` | pacienții monitorizați; fiecare are un medic curant | `medic_id` → `medici` |
| `parametri` | mărimile măsurate (puls, tensiune...), cu domeniul fizic și intervalul normal | – |
| `dispozitive` | dispozitivele purtate; un dispozitiv fără pacient este în stoc | `pacient_id` → `pacienti` |
| `dispozitiv_parametri` | ce parametri măsoară fiecare dispozitiv (relație N:M) | → `dispozitive`, → `parametri` |
| `masuratori` | valorile măsurate (seria de timp) | → `pacienti`, `dispozitive`, `parametri` |
| `alarme` | câte o alarmă pentru fiecare măsurătoare din afara intervalului normal | `masuratoare_id` → `masuratori` |
| `consultatii` | consultațiile consemnate de medici | → `pacienti`, → `medici` |
| `audit_pacienti` | istoricul modificărilor din `pacienti` (creat de `05_plpgsql.sql`) | – |

Fiecare parametru are două intervale. **Domeniul fizic** (`val_min_fizic` … `val_max_fizic`) conține valorile posibile: o valoare din afara lui este o eroare de senzor și este respinsă. **Intervalul normal** (`prag_min` … `prag_max`) conține valorile sănătoase: o valoare din afara lui este acceptată, dar generează o alarmă.

```
  cod   |           denumire            | unitate | val_min_fizic | val_max_fizic | prag_min | prag_max 
--------+-------------------------------+---------+---------------+---------------+----------+----------
 HR     | Puls                          | bpm     |         20.00 |        250.00 |    60.00 |   100.00
 BP_SYS | Tensiune arteriala sistolica  | mmHg    |         50.00 |        260.00 |    90.00 |   140.00
 BP_DIA | Tensiune arteriala diastolica | mmHg    |         30.00 |        160.00 |    60.00 |    90.00
 SPO2   | Saturatie oxigen              | %       |         50.00 |        100.00 |    94.00 |   100.00
 TEMP   | Temperatura corporala         | °C      |         30.00 |         43.00 |    36.10 |    37.50
```

## A.3 Structura: `01_schema.sql`

Tabelele au chei primare generate automat (`GENERATED ALWAYS AS IDENTITY`), constrângeri cu nume explicite (`pk_`, `uk_`, `fk_`, `ck_`) și chei străine cu reguli de ștergere: ștergerea unui pacient îi șterge măsurătorile și consultațiile, iar dispozitivele lui trec în stoc. Coloanele de timp sunt `timestamptz` (moment absolut, afișat în fusul orar al conexiunii). Ultimele două comenzi creează indexurile pentru căutarea măsurătorilor unui pacient în ordinea timpului.

Fișierul: [`sql/01_schema.sql`](../sql/01_schema.sql)

<!-- include sql/01_schema.sql -->

## A.4 Datele de referință: `02_seed.sql`

Scriptul golește tabelele (`TRUNCATE ... RESTART IDENTITY`), deci se poate rula din nou. Introduce medicii, parametrii profilului cardiac, cinci pacienți și dispozitivele lor. Alți cinci pacienți vin dintr-un fișier CSV, importat cu `COPY`, iar medicul lor este identificat după e-mail.

Fișierele: [`sql/02_seed.sql`](../sql/02_seed.sql), [`data/pacienti.csv`](../data/pacienti.csv)

<!-- include sql/02_seed.sql -->

<!-- include data/pacienti.csv -->

## A.5 Măsurătorile simulate: `03_generator.sql`

Pentru fiecare dispozitiv activ și pentru fiecare parametru pe care îl măsoară, generatorul produce o valoare la 15 minute, pe ultimele 7 zile până în momentul rulării. Valoarea este centrul intervalului normal, plus o variație zilnică (o sinusoidă), plus zgomot aleator. 2% dintre valori sunt anomalii, în afara intervalului normal, ca să existe alarme.

Fișierul: [`sql/03_generator.sql`](../sql/03_generator.sql)

<!-- include sql/03_generator.sql -->

## A.6 View-urile: `04_views.sql`

Un **view** este o interogare salvată în bază, folosită apoi ca un tabel. Aplicația le folosește pentru rapoarte (Lucrarea 7):

- `v_ultima_masurare` – ultima valoare a fiecărui parametru, pentru fiecare pacient, cu starea ei (`NORMAL`, `SUB_PRAG`, `PESTE_PRAG`);
- `v_statistici_zilnice` – minim, maxim, medie, abatere standard și numărul de valori anormale, pe zi;
- `v_alarme_active` – alarmele neconfirmate, cu pacientul, medicul curant, valoarea și pragurile;
- `v_fisa_pacient` – datele pacientului, vârsta, medicul, numărul de dispozitive și ultima consultație;
- `mv_statistici_zilnice` – un view **materializat**: rezultatul este calculat o dată și păstrat, apoi se reîmprospătează explicit.

Fișierul: [`sql/04_views.sql`](../sql/04_views.sql)

<!-- include sql/04_views.sql -->

## A.7 Logica din baza de date: `05_plpgsql.sql`

Scriptul conține codul PL/pgSQL (limbajul procedural al PostgreSQL) pe care aplicația îl folosește direct:

- triggerul `masuratori_valideaza` respinge valorile din afara domeniului fizic;
- triggerul `masuratori_alarma` creează automat o alarmă pentru fiecare valoare din afara intervalului normal;
- `fn_scor_risc(pacient, ore)` – procentul de valori anormale din ultimele ore;
- procedura `sp_inregistreaza_masurare(serie, cod, valoare, moment)` – înregistrează o valoare primită de la un dispozitiv: află pacientul după seria dispozitivului și verifică dacă dispozitivul măsoară parametrul (în Lucrarea 6 o adaptăm pentru server);
- tabelul și triggerul de audit pentru pacienți;
- procedura `sp_confirma_alarma(alarma, medic)` – confirmarea unei alarme, permisă doar medicului curant;
- `fn_tensiune_text(pacient)` – ultima tensiune, ca text „135/85”.

Fișierul: [`sql/05_plpgsql.sql`](../sql/05_plpgsql.sql)

<!-- include sql/05_plpgsql.sql -->

## A.8 Utilizatorii bazei: `06_roles.sql`

Aplicația **nu** se conectează la bază ca `postgres` (administratorul), ci ca `hm_app`, un utilizator cu drepturi minime: citește tot, scrie doar unde are nevoie și nu poate șterge măsurători sau alarme. Astfel, o greșeală sau un atac asupra serverului nu poate distruge datele. `hm_raport` are doar drept de citire pe view-uri.

Fișierul: [`sql/06_roles.sql`](../sql/06_roles.sql)

<!-- include sql/06_roles.sql -->

> [!WARNING]
> Parolele din script (`hm_app_parola`, `hm_raport_parola`) și parola `postgres` din `docker-compose.yml` sunt **doar pentru laboratorul local**. Pe un server real se schimbă (de exemplu, cu `\password hm_app` în psql) și se dau aplicației prin variabile de mediu, nu prin cod.

## A.9 Verificarea bazei

```powershell
docker exec -it hm-db psql -U postgres -d healthmonitor
```

```sql
SELECT (SELECT count(*) FROM pacienti)   AS pacienti,
       (SELECT count(*) FROM medici)     AS medici,
       (SELECT count(*) FROM masuratori) AS masuratori,
       (SELECT count(*) FROM alarme)     AS alarme;
```

```
 pacienti | medici | masuratori | alarme 
----------+--------+------------+--------
       10 |      4 |      14175 |    238
```

Numărul de măsurători și de alarme diferă puțin de la o rulare la alta: generatorul folosește valori aleatoare și ora curentă. Testul automat [`tests/db/00_baza.sql`](../tests/db/00_baza.sql) verifică toate aceste elemente pe o bază nouă, la fiecare rulare a testelor.

## A.10 Conturile utilizatorilor: `07_utilizatori.sql`

Scriptul aparține aplicației web și apare în [Lucrarea 8](08-autentificare-autorizare.md). Tabela `utilizatori` păstrează conturile aplicației (ADMIN și MEDIC), cu parolele ca hash bcrypt, și trei conturi de test, toate cu parola `parola123`. Pe o bază nouă, initdb îl rulează după `06_roles.sql`.

Fișierul: [`sql/07_utilizatori.sql`](../sql/07_utilizatori.sql)

<!-- include sql/07_utilizatori.sql -->

## A.11 Drepturile serverului: `08_drepturi_api.sql`

Scriptul aparține aplicației web, nu proiectului HealthMonitor DB, și apare în [Lucrarea 6](06-ingestia-masuratorilor.md). El înlocuiește procedura `sp_inregistreaza_masurare` cu o variantă `SECURITY DEFINER`, care întoarce id-ul măsurătorii. După el, `hm_app` adaugă măsurători numai prin procedură și poate șterge pacienți. Pe o bază nouă, initdb îl rulează după `07_utilizatori.sql`.

Fișierul: [`sql/08_drepturi_api.sql`](../sql/08_drepturi_api.sql)

<!-- include sql/08_drepturi_api.sql -->
