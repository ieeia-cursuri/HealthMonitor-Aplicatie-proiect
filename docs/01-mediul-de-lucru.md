# Lucrarea 1 – Mediul de lucru

## 1.1 Obiectivul etapei

Instalezi Node.js și editorul VS Code și verifici mediul. Pornești baza de date HealthMonitor și pregătești repository-ul pentru aplicația web. Scrii și rulezi primul program TypeScript, în folderul `simulator/`, care va deveni simulatorul de senzori.

## 1.2 Ce trebuie să știi dinainte

- [Lecția 0](00-introducere.md): părțile aplicației, organizarea repository-ului, pornirea bazei de date (secțiunea 0.6).
- Docker Desktop și Git instalate. Cine a parcurs proiectul HealthMonitor DB le are deja. Altfel, se instalează de pe site-urile din `README.md`.

## 1.3 Node.js și npm

### Teorie

**Node.js** este un mediu de execuție pentru JavaScript în afara browserului. Cu el rulează serverul și simulatorul. **npm** (*Node Package Manager*) este managerul de pachete: descarcă bibliotecile de care are nevoie un proiect și le notează în fișierul `package.json`.

- Bibliotecile se instalează în folderul `node_modules`, care **nu** se pune în Git, pentru că se reface oricând cu `npm install`.
- Fișierul `package-lock.json` păstrează versiunile **exacte** instalate. El **se pune** în Git, ca toți colegii și serverul de teste să primească aceleași versiuni.
- `npm install pachet` adaugă o dependență necesară la rulare (`dependencies`). `npm install -D pachet` adaugă o unealtă necesară doar la dezvoltare (`devDependencies`), de exemplu compilatorul.

### În proiect

Se instalează versiunea **LTS** (*Long Term Support*, cu suport pe termen lung) a Node.js de pe [nodejs.org](https://nodejs.org/), apoi se verifică într-un terminal nou:

```powershell
node --version          # v24.x
npm --version
```

Ca editor folosim **Visual Studio Code**, cu extensiile: ESLint sau Oxc, Prettier, Prisma, Docker. Interfața web se testează în Chrome sau Edge, cu instrumentele pentru dezvoltatori (F12). Tab-urile *Console* și *Network* vor fi folosite permanent.

### Rezultat

Pe calculatorul pe care a fost scrisă lecția:

```
v24.14.1
11.11.0
```

## 1.4 Baza de date

### Teorie

Aplicația nu are date proprii: le citește și le scrie în baza PostgreSQL. De aceea, la începutul fiecărei lucrări, baza trebuie să fie pornită. Containerul păstrează datele într-un **volum** Docker, deci oprirea și repornirea lui nu pierd nimic.

### În proiect

Baza este inclusă în repository (folderul `sql/`, [Anexa A](anexa-a-baza-de-date.md)). Din folderul proiectului:

```powershell
docker compose up -d db
docker exec -it hm-db psql -U postgres -d healthmonitor -c "SELECT count(*) FROM masuratori;"
```

### Rezultat

```
 count 
-------
 14175
(1 row)
```

> [!NOTE]
> Generatorul (`03_generator.sql`) produce măsurători pentru ultimele 7 zile față de momentul creării bazei. Dacă baza a fost creată acum o lună, graficele din lucrările următoare vor fi goale. Recreează baza înainte de începerea lucrărilor: `docker compose down -v`, apoi `docker compose up -d db`. Cine folosește baza proprie din proiectul HealthMonitor DB rulează din nou, în ordine, scripturile `sql/01` … `06`.

## 1.5 Primul program TypeScript

### Teorie

**TypeScript** este JavaScript cu **tipuri**. Editorul și compilatorul verifică, înainte de rulare, că funcțiile primesc datele potrivite. O **interfață** (`interface`) descrie forma unui obiect: ce câmpuri are și de ce tip sunt. Tipurile există doar la scriere: la rulare, codul devine JavaScript obișnuit.

Două unelte lucrează cu fișierele `.ts`:

- `tsx` rulează direct un fișier TypeScript. Doar elimină adnotările de tip, **fără** să le verifice.
- `tsc` este compilatorul. `npx tsc --noEmit` **doar verifică** tipurile, fără să producă fișiere.

`npx` rulează o unealtă instalată în proiect (din `node_modules/.bin`), fără să fie instalată pe tot calculatorul.

### În proiect

Creăm folderul `simulator/` și un proiect npm:

```powershell
mkdir simulator
cd simulator
npm init -y
npm pkg set type=module
npm install -D typescript@7 tsx @types/node@24
```

`"type": "module"` înseamnă că proiectul folosește modulele standard JavaScript (`import` / `export`). `@types/node` conține tipurile pentru funcțiile Node.js (de exemplu `setInterval`), ca editorul să le cunoască.

Compilatorul are nevoie de un fișier de configurare, `simulator/tsconfig.json`:

```json
{
  // Configurarea compilatorului TypeScript pentru simulator.
  "compilerOptions": {
    "target": "es2024",            // JavaScript modern, inteles de Node.js 24
    "module": "nodenext",          // module ES (import / export), ca in Node.js
    "moduleResolution": "nodenext",
    "strict": true,                // toate verificarile de tip
    "outDir": "dist",              // codul compilat (npx tsc), daca e nevoie
    "rootDir": "src",
    "types": ["node"],
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

Primul program, `simulator/src/salut.ts`:

```typescript
// src/salut.ts - primul program TypeScript (lucrarea 1)
interface Masurare {
  cod: string;
  valoare: number;
}

function descrie(m: Masurare): string {
  return `${m.cod} = ${m.valoare}`;
}

console.log(descrie({ cod: 'HR', valoare: 72 }));
// console.log(descrie({ cod: 'HR', valoare: '72' })); // eroare de tip, semnalata de editor
```

În `package.json` adăugăm două scripturi, rulate cu `npm run verifica` și `npm test`:

```json
  "scripts": {
    "test": "tsc --noEmit && tsx src/salut.ts",
    "verifica": "tsc --noEmit"
  },
```

### Rezultat

```powershell
npx tsx src/salut.ts
```

```
HR = 72
```

După decomentarea ultimei linii, editorul subliniază `'72'`, iar compilatorul raportează eroarea. `tsx`, în schimb, rulează programul fără să observe nimic:

```
> npx tsc --noEmit
src/salut.ts(12,34): error TS2322: Type 'string' is not assignable to type 'number'.
> npx tsx src/salut.ts
HR = 72
HR = 72
```

De aceea `npm run verifica` se rulează înainte de fiecare commit.

> [!WARNING]
> Ecosistemul JavaScript se schimbă repede: `npm install typescript` fără versiune ar instala ultima versiune majoră, poate cu altă sintaxă. Lecțiile fixează versiunea majoră (`typescript@7`, `@types/node@24`), iar `package-lock.json` păstrează versiunile exacte.

## 1.6 Repository-ul aplicației

### Teorie

Fișierul **`.gitignore`** spune Git-ului ce fișiere să nu urmărească. Acolo ajung fișierele care se pot reface (`node_modules/`, codul compilat din `dist/`) și fișierele cu secrete (`.env`, cu parole și chei). Un secret pus o dată în Git rămâne în istoric, chiar dacă fișierul este șters ulterior.

### În proiect

`.gitignore` din rădăcina repository-ului este valabil pentru toate aplicațiile din monorepo:

```
# pachetele npm se refac oricand cu "npm install"
node_modules/
# codul compilat
dist/
# secretele locale (parole, chei); modelul lor este .env.example
.env
# codul generat de "prisma generate" (lucrarea 4)
generated/
# jurnalele programelor
*.log
```

`README.md` are secțiunea „Pornirea bazei de date”, cu pașii din secțiunea 1.4.

### Rezultat

```powershell
git status --short simulator
```

```
?? simulator/
```

Git propune pentru commit folderul `simulator/` cu `package.json`, `package-lock.json`, `tsconfig.json` și `src/`, dar fără `node_modules/`.

## Testează

```powershell
cd simulator
npm run verifica        # nicio eroare de tip
npm test                # verificarea tipurilor + rularea programului
cd ..
node tests/ruleaza.mjs  # toate testele proiectului
```

```
Testele de structura (tests/structura/):
  [OK]   00_repo.test.mjs
  [OK]   01_mediul.test.mjs
Pornesc baza de test (hm-app-test, creata din sql/)...
Testele bazei de date (tests/db/):
  [OK]   00_baza.sql
Aplicatia simulator/:
  [OK]   npm ci
  [OK]   npm test
TOATE TESTELE AU TRECUT.
```

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Instalați mediul de lucru și rulați programul de mai sus. Decomentați linia cu eroare și observați mesajul.
> - Creați în repository structura de foldere din secțiunea 0.5 și un fișier `.gitignore` care exclude `node_modules`, `dist` și `.env`.
> - Actualizați `README.md` cu pașii de pornire a bazei de date.

> [!IMPORTANT]
> Repository-ul actualizat, cu folderul `simulator` și primul program TypeScript.

Soluția temei: [`solutii/01-mediul-de-lucru.md`](../solutii/01-mediul-de-lucru.md).

## Lucrează singur

Pornind de la `etapa-01`, scrie în `simulator/src/` un fișier `sensor-type.ts` cu o enumerare a celor cinci parametri din tabelul `parametri` (codurile `HR`, `BP_SYS`, `BP_DIA`, `SPO2`, `TEMP`). Verifici cu `npm run verifica`, apoi compari cu `git diff etapa-01 etapa-02 -- simulator/src/sensor-type.ts`.

## Întrebări de verificare

1. De ce folderul `node_modules` nu se pune în Git?

<details>
<summary>Răspuns</summary>

Pentru că poate fi refăcut oricând, exact, din `package.json` și `package-lock.json`, cu `npm install`. Este foarte mare (sute de megaocteți, zeci de mii de fișiere) și conține fișiere compilate pentru un anumit sistem de operare, care pot să nu funcționeze pe calculatorul altui coleg sau în Docker. În plus, s-ar schimba la fiecare actualizare a unei biblioteci și ar umple istoricul Git cu modificări fără valoare. În Git se păstrează doar „rețeta” (`package.json`, `package-lock.json`), nu rezultatul.

</details>

2. Ce diferență este între `npm install` și `npm install -D`?

<details>
<summary>Răspuns</summary>

`npm install pachet` adaugă pachetul la `dependencies`: biblioteci necesare **la rulare** (de exemplu `@prisma/client`, `@nestjs/core`). `npm install -D pachet` îl adaugă la `devDependencies`: unelte necesare doar **la dezvoltare** (compilatorul `typescript`, `tsx`, `prisma` CLI, bibliotecile de teste). La instalarea pentru producție (`npm ci --omit=dev`, folosit în imaginea Docker din lucrarea 13), dependențele de dezvoltare nu se mai instalează, deci imaginea este mai mică. Simplu `npm install`, fără nume de pachet, instalează toate dependențele din `package.json`.

</details>

3. Ce avantaj aduc tipurile din TypeScript față de JavaScript?

<details>
<summary>Răspuns</summary>

Erorile de tip sunt găsite **înainte de rulare**, în editor sau la compilare, nu de utilizator, în producție. Exemple: un parametru lipsă, un câmp scris greșit (`pacient.nme`), un text trimis unde se aștepta un număr. Editorul poate oferi completare automată și documentație pentru fiecare obiect. Tipurile sunt și documentație sigură: semnătura unei funcții spune exact ce primește și ce întoarce. Refactorizarea (redenumirea unui câmp, de exemplu) este sigură: compilatorul arată toate locurile afectate. Tipurile dispar la compilare, deci nu costă nimic la rulare.

</details>

## Ce s-a schimbat

```powershell
git diff etapa-00 etapa-01 --stat
```

Apare folderul `simulator/` (`package.json`, `package-lock.json`, `tsconfig.json`, `src/salut.ts`), `.gitignore` exclude și jurnalele (`*.log`), iar testele au în plus `tests/structura/01_mediul.test.mjs`.
