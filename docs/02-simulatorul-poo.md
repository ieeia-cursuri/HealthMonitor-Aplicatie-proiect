# Lucrarea 2 – Programare orientată obiect în TypeScript: simulatorul de senzori

## 2.1 Obiectivul etapei

Construiești **simulatorul de senzori**: un program care joacă rolul dispozitivelor purtate de pacienți și produce valori realiste. Înveți clasele, constructorii, modificatorii de acces și enumerările din TypeScript, programarea bazată pe **evenimente** (`EventEmitter`) și temporizarea (`setInterval`, `clearInterval`). Scrii și primele teste unitare, cu Vitest.

## 2.2 Ce trebuie să știi dinainte

- [Lucrarea 1](01-mediul-de-lucru.md): proiectul `simulator/`, `tsx`, `tsc --noEmit`.
- Tabelul `parametri` din [Anexa A](anexa-a-baza-de-date.md#a2-modelul-datelor): codurile `HR`, `BP_SYS`, `BP_DIA`, `SPO2`, `TEMP`.

Nu avem senzori reali, deci construim un program care îi simulează. Ca în vechiul proiect „Sensor” (C#), simulatorul:

- definește tipurile de senzori (enumerarea `SensorType`);
- definește structura unei valori trimise de un senzor (clasa `SensorValue`): ce dispozitiv, ce mărime, ce valoare, când;
- are o clasă `PumpSensorValues` care, la un interval de timp dat, generează valori realiste și le anunță printr-un **eveniment**: `startPumping()`, `stopPumping()`, perioada.

## 2.3 Enumerarea SensorType

### Teorie

O **enumerare** (`enum`) dă nume sugestive unor valori constante. În loc de textul `'HR'`, scris de mână (și poate greșit) în zeci de locuri, folosim `SensorType.HeartRate`, iar editorul propune valorile posibile.

Tipul **`Record<K, V>`** descrie un obiect care are câte o intrare de tipul `V` pentru **fiecare** cheie din `K`. Dacă `K` este o enumerare și adăugăm o valoare nouă, compilatorul semnalează fiecare `Record` căruia îi lipsește intrarea.

### În proiect

Valorile enumerării sunt chiar codurile parametrilor din baza de date, ca să nu fie nevoie de nicio conversie la trimitere. Pentru fiecare tip definim și un **profil de simulare**: `simulator/src/sensor-type.ts`.

```typescript
// Tipurile de senzori pe care le poate simula programul.
// Valorile enumerarii sunt chiar codurile parametrilor din baza de date.
export enum SensorType {
  HeartRate = 'HR',
  SystolicPressure = 'BP_SYS',
  DiastolicPressure = 'BP_DIA',
  OxygenSaturation = 'SPO2',
  SkinTemperature = 'TEMP',
}

// Profilul de simulare al fiecarui senzor: valoarea medie, amplitudinea
// variatiei zilnice, zgomotul si numarul de zecimale.
export interface ProfilSenzor {
  medie: number;
  amplitudine: number;
  zgomot: number;
  zecimale: number;
  min: number;
  max: number;
}

export const PROFILURI: Record<SensorType, ProfilSenzor> = {
  [SensorType.HeartRate]: { medie: 75, amplitudine: 8, zgomot: 6, zecimale: 0, min: 30, max: 200 },
  [SensorType.SystolicPressure]: { medie: 120, amplitudine: 10, zgomot: 8, zecimale: 0, min: 70, max: 220 },
  [SensorType.DiastolicPressure]: { medie: 78, amplitudine: 6, zgomot: 5, zecimale: 0, min: 40, max: 140 },
  [SensorType.OxygenSaturation]: { medie: 97, amplitudine: 1, zgomot: 1, zecimale: 0, min: 70, max: 100 },
  [SensorType.SkinTemperature]: { medie: 36.7, amplitudine: 0.3, zgomot: 0.2, zecimale: 1, min: 34, max: 41 },
};
```

`export` face enumerarea, interfața și constanta vizibile în celelalte fișiere, care le aduc cu `import`.

### Rezultat

Dacă ștergi intrarea `[SensorType.SkinTemperature]` din `PROFILURI`, `npm run verifica` refuză codul: proprietatea `TEMP` lipsește din obiect.

## 2.4 Clasa SensorValue

### Teorie

O **clasă** este un șablon pentru obiecte: descrie ce date are fiecare obiect (proprietățile) și ce poate face (metodele). **Constructorul** se apelează la crearea obiectului cu `new`. Modificatorii de acces controlează cine vede o proprietate: `public` (oricine), `private` (doar clasa). `readonly` interzice modificarea după construcție.

TypeScript are o prescurtare: un parametru de constructor precedat de un modificator (`public readonly serie: string`) devine automat proprietate, fără declarație și atribuire separate.

### În proiect

`simulator/src/sensor-value.ts`:

```typescript
import { SensorType } from './sensor-type.js';

// O valoare trimisa de un senzor: ce dispozitiv, ce marime, cat si cand.
export class SensorValue {
  constructor(
    public readonly serie: string,
    public readonly type: SensorType,
    public readonly value: number,
    public readonly timeStamp: Date = new Date(),
  ) {}

  toString(): string {
    const ora = this.timeStamp.toLocaleTimeString('ro-RO');
    return `${ora} ${this.serie.padEnd(13)} ${this.type.padEnd(7)} ${this.value}`;
  }

  // Corpul cererii HTTP asteptat de API (POST /api/masuratori)
  toJSON() {
    return { serie: this.serie, cod: this.type, valoare: this.value, moment: this.timeStamp.toISOString() };
  }
}
```

- Toate proprietățile sunt `readonly`, deci obiectul este **imutabil**: o valoare măsurată nu se mai schimbă după ce a fost creată.
- Parametrul `timeStamp` are o valoare implicită: dacă lipsește, se folosește momentul curent.
- `toString` este folosită la afișarea în consolă. `toJSON` stabilește forma obiectului la conversia în JSON (`JSON.stringify`), adică forma trimisă către server în Lucrarea 6.

> [!NOTE]
> În C#, constructorul cu mai multe variante se obținea prin *supraîncărcare* (overloading): mai mulți constructori cu parametri diferiți. TypeScript nu are supraîncărcare reală. Aceeași flexibilitate se obține cu parametri opționali sau cu valori implicite.

### Rezultat

```typescript
JSON.stringify(new SensorValue('HM-CARD-0001', SensorType.HeartRate, 72, new Date('2027-01-15T08:30:00Z')))
// {"serie":"HM-CARD-0001","cod":"HR","valoare":72,"moment":"2027-01-15T08:30:00.000Z"}
```

## 2.5 Clasa PumpSensorValues: evenimente și temporizare

### Teorie

În **programarea bazată pe evenimente**, un obiect anunță că s-a întâmplat ceva, iar alte părți ale programului reacționează. În Node.js, mecanismul este clasa `EventEmitter`:

- cine vrea să afle se **abonează** cu `on('nume', functie)`;
- obiectul **emite** evenimentul cu `emit('nume', date)`, iar toate funcțiile abonate sunt apelate.

Este echivalentul perechii `delegate` + `event` din C#. Producătorul de date nu știe și nu trebuie să știe cine le folosește: consola, un fișier sau un server.

**Moștenirea** (`class A extends B`) face ca `A` să aibă tot ce are `B`, plus ce adaugă ea. Constructorul clasei derivate apelează mai întâi `super()`, constructorul clasei de bază.

`setInterval(functie, ms)` apelează funcția periodic, iar `clearInterval` oprește ceasul (echivalentul `System.Timers.Timer` din C#).

### În proiect

`simulator/src/pump-sensor-values.ts`:

```typescript
import { EventEmitter } from 'node:events';
import { PROFILURI, SensorType } from './sensor-type.js';
import { SensorValue } from './sensor-value.js';

// Evenimentele emise de clasa (tipizate, ca editorul sa ne ajute).
interface Evenimente {
  valoare: [SensorValue];
}

// Simuleaza un dispozitiv: la fiecare "perioada" genereaza cate o valoare
// pentru fiecare senzor si o anunta prin evenimentul "valoare".
export class PumpSensorValues extends EventEmitter<Evenimente> {
  private timer?: NodeJS.Timeout;

  constructor(
    public readonly serie: string,
    private readonly senzori: SensorType[],
    private readonly perioadaMs: number,
    private readonly probAnomalie = 0.05,
  ) {
    super();
    if (perioadaMs < 100) throw new RangeError('Perioada minima este de 100 ms');
  }

  get ruleaza(): boolean {
    return this.timer !== undefined;
  }

  startPumping(): void {
    if (this.ruleaza) return;
    this.timer = setInterval(() => this.genereaza(), this.perioadaMs);
  }

  stopPumping(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private genereaza(): void {
    const acum = new Date();
    for (const tip of this.senzori) {
      this.emit('valoare', new SensorValue(this.serie, tip, this.valoareSimulata(tip, acum), acum));
    }
  }

  // medie + variatie zilnica (sinus) + zgomot; rar, o anomalie
  private valoareSimulata(tip: SensorType, t: Date): number {
    const p = PROFILURI[tip];
    const ora = t.getHours() + t.getMinutes() / 60;
    let v = p.medie + p.amplitudine * Math.sin((2 * Math.PI * (ora - 9)) / 24) + p.zgomot * (2 * Math.random() - 1);
    if (Math.random() < this.probAnomalie) {
      v += (Math.random() < 0.5 ? -1 : 1) * 4 * p.zgomot;
    }
    v = Math.min(Math.max(v, p.min), p.max);
    return Number(v.toFixed(p.zecimale));
  }
}
```

- `private timer?: NodeJS.Timeout` este un câmp privat, opțional (`?`). Există doar cât timp simulatorul rulează.
- Getter-ul `ruleaza` se folosește ca o proprietate: `pompa.ruleaza`, fără paranteze.
- Constructorul aruncă o excepție dacă perioada este prea mică, deci nu poate exista un obiect configurat greșit.
- `EventEmitter<Evenimente>` spune compilatorului ce evenimente există și ce date poartă. O greșeală ca `pompa.on('valori', ...)` este semnalată.
- Valoarea simulată este media plus o variație zilnică (sinusoida are maximul la ora 15) plus zgomot. Rar (5% implicit) apare o anomalie, iar valoarea rămâne în domeniul `[min, max]` al profilului.

### Rezultat

Valorile sunt anunțate la fiecare perioadă, câte una pentru fiecare senzor al dispozitivului (secțiunea 2.6).

## 2.6 Programul principal

### Teorie

Un modul ES importă ce are nevoie din alte module. În Node.js, importul relativ indică **fișierul JavaScript care va rula**, deci se scrie cu extensia `.js`, chiar dacă fișierul sursă este `.ts`.

### În proiect

Deocamdată afișăm valorile doar în consolă. Trimiterea către server se adaugă în Lucrarea 6. `simulator/src/index.ts`:

```typescript
// src/index.ts (varianta lucrarii 2)
import { PumpSensorValues } from './pump-sensor-values.js';
import { SensorType } from './sensor-type.js';

const pompa = new PumpSensorValues('HM-CARD-0001', [SensorType.HeartRate, SensorType.OxygenSaturation], 2000);
pompa.on('valoare', (v) => console.log(v.toString()));
pompa.startPumping();

// oprim simulatorul dupa 20 de secunde
setTimeout(() => pompa.stopPumping(), 20_000);
```

În `package.json` adăugăm scriptul `"start": "tsx src/index.ts"`.

> [!WARNING]
> Importurile relative se scriu cu extensia `.js` (`./sensor-type.js`), chiar dacă fișierul sursă este `.ts`. Fără extensie apare eroarea `Cannot find module './sensor-type'`. Aceeași regulă se aplică și în serverul NestJS.

### Rezultat

```powershell
npm start
```

```
16:43:20 HM-CARD-0001  HR      82
16:43:20 HM-CARD-0001  SPO2    98
16:43:22 HM-CARD-0001  HR      76
16:43:22 HM-CARD-0001  SPO2    98
16:43:24 HM-CARD-0001  HR      79
16:43:24 HM-CARD-0001  SPO2    98
...
16:43:36 HM-CARD-0001  HR      79
16:43:36 HM-CARD-0001  SPO2    98
```

După 20 de secunde, `stopPumping()` oprește ceasul și programul se termină singur: nu mai are nimic de făcut.

## 2.7 Teste unitare cu Vitest

### Teorie

Un **test unitar** verifică o singură clasă sau funcție, izolată de restul aplicației. **Vitest** este biblioteca de teste folosită în tot proiectul. Un test descrie un comportament (`it('...')`) și verifică rezultatul cu `expect(valoare).toBe(asteptat)`. Testele care depind de timp nu așteaptă secunde reale: Vitest poate **simula ceasul** (`vi.useFakeTimers()`), iar `vi.advanceTimersByTime(3000)` „trece” 3 secunde instantaneu.

### În proiect

```powershell
npm install -D vitest@4
```

Testele stau în `simulator/test/simulator.test.ts`. Fragmentul cel mai important verifică temporizarea și oprirea:

```typescript
  it('emite cate o valoare pentru fiecare senzor, la fiecare perioada', () => {
    const pompa = new PumpSensorValues('HM-CARD-0001', [SensorType.HeartRate, SensorType.OxygenSaturation], 1000);
    const primite: SensorValue[] = [];
    pompa.on('valoare', (v) => primite.push(v));

    pompa.startPumping();
    expect(pompa.ruleaza).toBe(true);
    vi.advanceTimersByTime(3000);                 // 3 perioade
    expect(primite).toHaveLength(6);
    expect(primite.map((v) => v.type).slice(0, 2)).toEqual(['HR', 'SPO2']);

    pompa.stopPumping();
    expect(pompa.ruleaza).toBe(false);
    vi.advanceTimersByTime(5000);                 // dupa oprire nu mai vine nimic
    expect(primite).toHaveLength(6);
  });
```

Celelalte teste verifică:

- codurile enumerării;
- forma JSON a unei valori;
- refuzul unei perioade prea mici;
- faptul că valorile rămân în domeniul profilului;
- faptul că `startPumping()` apelat de două ori nu pornește două ceasuri.

Scriptul `test` din `package.json` devine `"tsc --noEmit && vitest run"`. Ca testele să fie verificate și de compilator, `tsconfig.json` include acum și folderul `test` (`"include": ["src", "test"]`, `"rootDir": "."`).

### Rezultat

```
> simulator@1.0.0 test
> tsc --noEmit && vitest run

 RUN  v4.1.12 D:/ieeia-cursuri/HealthMonitor-Aplicatie-proiect/simulator

 Test Files  1 passed (1)
      Tests  8 passed (8)
```

## Testează

```powershell
cd simulator
npm start               # 20 de secunde de valori simulate
npm test                # tipurile + 8 teste unitare
cd ..
node tests/ruleaza.mjs  # toate testele proiectului
```

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Adaptați `SensorType` și profilurile la parametrii variantei proprii (de exemplu, glicemie, frecvență respiratorie).
> - Simulați 3 dispozitive cu seriile din baza voastră de date, fiecare cu perioada lui.
> - Adăugați un al doilea abonat la evenimentul `valoare`, care numără valorile anormale (în afara pragurilor) și afișează un rezumat la fiecare 10 valori.
> - Adăugați simulatorului un „episod de criză”: la comandă, un dispozitiv trimite timp de 30 de secunde doar valori anormale.

> [!IMPORTANT]
> Folderul `simulator` cu clasele `SensorType`, `SensorValue`, `PumpSensorValues`; `npx tsc --noEmit` nu raportează erori.

Soluția temei: [`solutii/02-simulatorul-poo.md`](../solutii/02-simulatorul-poo.md).

## Lucrează singur

Pornind de la `etapa-02`, citește Lucrarea 3 și creează în folderul `api/` un server NestJS cu ruta `GET /api/salut`. Compari cu `git diff etapa-02 etapa-03 -- api/src`.

## Întrebări de verificare

1. Ce face `public readonly` în lista de parametri a constructorului?

<details>
<summary>Răspuns</summary>

Este o prescurtare: parametrul devine automat o **proprietate publică** a clasei, inițializată cu valoarea primită. Nu mai scriem declarația câmpului și atribuirea `this.serie = serie`. `readonly` interzice modificarea proprietății după construcție, deci obiectul `SensorValue` este **imutabil**: o valoare măsurată nu mai poate fi schimbată după ce a fost creată.

</details>

2. Ce se întâmplă dacă uitați `stopPumping()` la sfârșitul programului?

<details>
<summary>Răspuns</summary>

Temporizatorul creat cu `setInterval` rămâne activ și continuă să genereze valori la nesfârșit. Cât timp există un temporizator activ, Node.js **nu termină programul**: procesul rămâne pornit până este oprit manual (Ctrl+C). Într-un program mai mare, temporizatoarele uitate continuă să consume resurse și să trimită date, chiar dacă nu mai are nevoie nimeni de ele (*resource leak*). Același lucru se întâmpla în C# cu un `Timer` neoprit.

</details>

3. Cum ar arăta în C# evenimentul `valoare` (delegate + event)?

<details>
<summary>Răspuns</summary>

```csharp
public delegate void ValoareNouaHandler(SensorValue valoare);

public class PumpSensorValues
{
    public event ValoareNouaHandler ValoareNoua;      // evenimentul

    private void Genereaza()
    {
        var v = new SensorValue(Serie, tip, valoare, DateTime.Now);
        ValoareNoua?.Invoke(v);                        // emit('valoare', v)
    }
}
// abonarea: pompa.ValoareNoua += v => Console.WriteLine(v);   // pompa.on('valoare', ...)
```

În .NET modern se folosește de obicei delegatul generic `EventHandler<T>` în locul unui delegat propriu. Corespondența: `event` ↔ lista de abonați a lui `EventEmitter`, `+=` ↔ `on(…)`, `Invoke(…)` ↔ `emit(…)`.

</details>

4. De ce constructorul verifică perioada minimă?

<details>
<summary>Răspuns</summary>

Pentru ca un obiect să nu poată exista într-o stare invalidă. O perioadă de 0 sau de câteva milisecunde ar produce mii de valori pe secundă, ar bloca simulatorul și ar inunda serverul cu cereri. Verificarea în constructor garantează că orice obiect `PumpSensorValues` creat are o perioadă rezonabilă, iar codul care îl folosește nu mai trebuie să verifice. Este același principiu ca al constrângerilor `CHECK` din baza de date: regula este aplicată în locul unde se creează datele.

</details>

## Ce s-a schimbat

```powershell
git diff etapa-01 etapa-02 --stat
```

În `simulator/src/` apar `sensor-type.ts`, `sensor-value.ts`, `pump-sensor-values.ts` și `index.ts`. Apare testul `simulator/test/simulator.test.ts`. `package.json` are dependența nouă `vitest` și scripturile `start` și `test`, iar `tsconfig.json` include folderul `test`.
