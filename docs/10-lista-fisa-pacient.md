# Lucrarea 10 – Lista și fișa pacientului

## 10.1 Obiectivul etapei

Interfața începe să lucreze cu datele: lista pacienților cu căutare și paginare, fișa unui pacient și formularul de creare și editare. Datele sunt citite și modificate cu **TanStack Query**. Această bibliotecă păstrează rezultatele într-un cache și tratează stările de încărcare și de eroare. După o modificare, ea reîmprospătează datele afectate.

## 10.2 Ce trebuie să știi dinainte

- [Lucrarea 5](05-crud-validare-swagger.md): rutele `GET/POST/PATCH /api/pacienti`, parametrii `cautare`, `pagina`, `pe_pagina` și răspunsul paginat `{ date, total, pagina, pe_pagina }`.
- [Lucrarea 7](07-rapoarte-teste.md): `GET /api/pacienti/:id/ultimele-valori` și `/statistici`.
- [Lucrarea 8](08-autentificare-autorizare.md): medicul vede doar pacienții lui; doar administratorul creează pacienți.
- [Lucrarea 9](09-interfata-web.md): funcția `api()`, contextul de autentificare, rutele.

## 10.3 Citirea datelor cu TanStack Query

### Teorie

Am putea cere datele cu `fetch` și le-am putea păstra în `useState`, dar ar trebui să tratăm singuri câteva probleme:

- starea de încărcare și erorile;
- reîmprospătarea datelor;
- păstrarea lor la navigarea între pagini.

**TanStack Query** face toate acestea. O **interogare** (`useQuery`) are două componente:

- o **cheie** (*query key*), de exemplu `['pacienti', cautare, pagina]`, care identifică datele în cache;
- o funcție care le aduce de la server.

Când cheia se schimbă, datele se cer din nou. Rezultatele rămân în cache: la întoarcerea pe o pagină, datele apar imediat, apoi sunt reîmprospătate în fundal. Componenta primește:

- `data` – rezultatul;
- `isPending` – încă nu există date;
- `error` – eroarea, dacă cererea a eșuat.

Pachetul nou, **@tanstack/react-query** (versiunea 5), se instalează din folderul `web/`:

```powershell
npm install @tanstack/react-query@5
```

### În proiect

Cache-ul este unul singur pentru toată aplicația. Îl creează `web/src/main.tsx` și îl pune la dispoziție prin `QueryClientProvider`, la fel cum `AuthProvider` pune utilizatorul:

```tsx
// Cache-ul datelor cerute de la server, comun tuturor paginilor (lucrarea 10).
// O cerere esuata nu se repeta automat: erorile API (403, 404, 400) nu dispar la a doua incercare.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
```

Tipurile datelor primite de la server se adaugă în `web/src/api.ts`, de exemplu:

```typescript
export interface Pagina<T> {
  date: T[]
  total: number
  pagina: number
  pe_pagina: number
}
```

`Pagina<T>` este un tip **generic**: `Pagina<Pacient>` este o pagină de pacienți. Lista (`web/src/pages/Pacienti.tsx`):

```tsx
const PE_PAGINA = 10

export default function Pacienti() {
  const { utilizator } = useAuth()
  const [cautare, setCautare] = useState('')
  const [pagina, setPagina] = useState(1)

  // cheia ['pacienti', cautare, pagina]: la schimbarea ei, datele se cer din nou
  const { data, isPending, error } = useQuery({
    queryKey: ['pacienti', cautare, pagina],
    queryFn: () =>
      api<Pagina<Pacient>>(
        `/pacienti?${new URLSearchParams({ cautare, pagina: String(pagina), pe_pagina: String(PE_PAGINA) })}`,
      ),
    placeholderData: keepPreviousData, // pastram pagina veche pana vine cea noua
  })

  const nrPagini = data ? Math.max(1, Math.ceil(data.total / PE_PAGINA)) : 1
  // ...
}
```

În pagină:

- **Câmpul de căutare** schimbă `cautare` și readuce paginarea la pagina 1. Fiecare tastă schimbă cheia, deci pornește o cerere nouă.
- **Butoanele de paginare** schimbă `pagina`.
- **Butonul „+ Pacient nou”** apare doar pentru administrator:

```tsx
{utilizator?.rol === 'ADMIN' && (
  <Link className="buton" to="/pacienti/nou">
    + Pacient nou
  </Link>
)}
```

Rândurile tabelului se obțin cu `map`, câte un `<tr>` pentru fiecare pacient. Atributul `key` îi permite lui React să recunoască fiecare rând la redesenare:

```tsx
{data?.date.map((p) => (
  <tr key={p.id}>
    <td>
      <Link to={`/pacienti/${p.id}`}>
        {p.nume} {p.prenume}
      </Link>
    </td>
    <td>{p.cnp}</td>
    <td>{dataNasterii(p.data_nasterii)}</td>
    {/* ... medicul si telefonul */}
  </tr>
))}
```

`dataNasterii` (din `api.ts`) afișează data în format românesc. Calculul se face în UTC, pentru că data nașterii este o zi calendaristică, trimisă de server ca `1950-03-12T00:00:00.000Z`. Într-un fus orar vestic, conversia în ora locală ar afișa ziua anterioară.

### Rezultat

![Lista pacienților (cont de administrator)](img/web-pacienti.png)

*Figura 5: Lista pacienților (cont de administrator)*

Administratorul vede toți cei 10 pacienți și butonul „+ Pacient nou”. Medicul Andrei Popescu vede doar 4 pacienți, cei filtrați de server (Lucrarea 8), și nu vede butonul. Căutarea „pop” trimite cererea `GET /api/pacienti?cautare=pop&pagina=1&pe_pagina=10`.

## 10.4 Fișa pacientului

### Teorie

O pagină poate avea mai multe interogări **independente**. Fiecare are cheia, starea și erorile ei. Una lentă nu le blochează pe celelalte. Opțiunea `refetchInterval` cere datele din nou, periodic, cât timp pagina este afișată. Este cea mai simplă formă de „date proaspete”; Lucrarea 12 o înlocuiește cu date trimise de server în timp real.

Parametrul din adresă (`/pacienti/1`) se citește cu `useParams()` din React Router. Ruta este declarată cu `:id` (`path="pacienti/:id"`).

### În proiect

`web/src/pages/PacientDetaliu.tsx`:

```tsx
export default function PacientDetaliu() {
  const id = Number(useParams().id)
  const pacient = useQuery({ queryKey: ['pacient', id], queryFn: () => api<Detaliu>(`/pacienti/${id}`) })
  const ultime = useQuery({
    queryKey: ['ultimele-valori', id],
    queryFn: () => api<UltimaValoare[]>(`/pacienti/${id}/ultimele-valori`),
    refetchInterval: 15_000, // reimprospatare automata la 15 secunde
  })
  const statistici = useQuery({
    queryKey: ['statistici', id],
    queryFn: () => api<StatisticaZi[]>(`/pacienti/${id}/statistici?zile=3`),
  })

  if (pacient.isPending) return <p className="gol">Se încarcă…</p>
  if (pacient.error) return <p className="eroare">{pacient.error.message}</p>
  const p = pacient.data
  // ...
}
```

Fișa are patru carduri:

- **Date personale** și **Dispozitive** (cu parametrii măsurați), din `GET /api/pacienti/:id`. Serverul include medicul, dispozitivele și consultațiile, iar tipul `Detaliu` din `api.ts` descrie acest răspuns.
- **Ultimele valori**: câte una pe parametru, cu eticheta de stare (`StareBadge`, din Lucrarea 9).
- **Statistici zilnice**: pe ultimele 3 zile. Numărul valorilor în afara pragurilor este scris cu roșu când nu este zero.

Rutele noi, în `web/src/App.tsx`, în interiorul rutei protejate:

```tsx
<Route path="pacienti" element={<Pacienti />} />
<Route path="pacienti/nou" element={<PacientForm />} />
<Route path="pacienti/:id" element={<PacientDetaliu />} />
<Route path="pacienti/:id/editare" element={<PacientForm />} />
```

### Rezultat

![Fișa pacientului (medicul Andrei Popescu)](img/web-fisa.png)

*Figura 6: Fișa pacientului*

În tab-ul *Network*, cât timp fișa este deschisă, doar cererea `ultimele-valori` se repetă:

```
GET http://localhost:5173/api/pacienti/1                      → 200 OK
GET http://localhost:5173/api/pacienti/1/ultimele-valori      → 200 OK
GET http://localhost:5173/api/pacienti/1/statistici?zile=3    → 200 OK
GET http://localhost:5173/api/pacienti/1/ultimele-valori      → 200 OK
GET http://localhost:5173/api/pacienti/1/ultimele-valori      → 200 OK
```

Un medic care deschide fișa unui pacient al altui medic (`/pacienti/3`) vede mesajul serverului: „Pacientul nu este in grija dumneavoastra”.

## 10.5 Formularul de pacient: useMutation

### Teorie

Cererile care **modifică** date (POST, PATCH, DELETE) se fac cu `useMutation`. Spre deosebire de `useQuery`, o mutație nu pornește singură: o pornește codul nostru, cu `mutate(date)`, de obicei la trimiterea unui formular. Mutația are propriile stări: `isPending` (cererea este în curs) și `error`.

După o salvare reușită, datele din cache sunt **depășite**: lista și fișa arată încă valorile vechi. Le marcăm ca invalide cu `invalidateQueries`, iar TanStack Query le cere din nou când sunt afișate. Invalidarea după cheia `['pacienti']` afectează toate cheile care încep cu `'pacienti'`, deci toate paginile și căutările din listă.

### În proiect

`web/src/pages/PacientForm.tsx` servește atât pentru creare (`/pacienti/nou`), cât și pentru editare (`/pacienti/:id/editare`). La editare, formularul apare abia după ce sosesc datele pacientului, cu valorile lor ca stare inițială. Salvarea:

```tsx
const salvare = useMutation({
  mutationFn: (d: DateFormular) => {
    // campurile optionale goale nu se trimit
    const corp = JSON.stringify({
      ...d,
      telefon: d.telefon || undefined,
      adresa: d.adresa || undefined,
      medic_id: Number(d.medic_id),
    })
    return id
      ? api<Pacient>(`/pacienti/${id}`, { method: 'PATCH', body: corp })
      : api<Pacient>('/pacienti', { method: 'POST', body: corp })
  },
  onSuccess: (p) => {
    // datele din cache nu mai corespund cu baza de date: se cer din nou
    void queryClient.invalidateQueries({ queryKey: ['pacienti'] })
    void queryClient.invalidateQueries({ queryKey: ['pacient', p.id] })
    navigate(`/pacienti/${p.id}`)
  },
})
```

Câmpurile au **validare în browser**, cu aceleași reguli ca DTO-ul din Lucrarea 5. Exemplu:

```tsx
<input
  value={date.cnp}
  onChange={(e) => camp('cnp', e.target.value)}
  required
  pattern="[1-8][0-9]{12}"
  title="13 cifre, prima între 1 și 8"
/>
```

Browserul nu trimite formularul cât timp un câmp este invalid și afișează un mesaj lângă el. Reacția este imediată, fără drum până la server. Validarea din API rămâne obligatorie: orice regulă din interfață poate fi ocolită de cineva care trimite cereri direct. Erorile serverului ajung tot în formular: `salvare.error.message` este mesajul din `EroareApi`.

Lista medicilor din `<select>` vine din `GET /api/medici`, cu cheia `['medici']`. Medicul curant nu poate fi schimbat de un medic (câmpul este dezactivat), ci doar de administrator.

> [!NOTE]
> La `logout`, `AuthProvider` golește cache-ul (`queryClient.clear()`). Altfel, un alt utilizator care se autentifică în aceeași filă ar vedea pentru o clipă datele celui dinainte: cheile sunt aceleași (`['pacienti', '', 1]`), iar datele lor, diferite.

### Rezultat

![Formularul de pacient nou (cont de administrator)](img/web-formular.png)

*Figura 7: Formularul de pacient nou*

La editarea telefonului unui pacient, *Network* arată mutația, apoi datele fișei cerute din nou:

```
PATCH http://localhost:5173/api/pacienti/1                    → 200 OK
GET   http://localhost:5173/api/pacienti/1                    → 200 OK
GET   http://localhost:5173/api/pacienti/1/ultimele-valori    → 200 OK
GET   http://localhost:5173/api/pacienti/1/statistici?zile=3  → 200 OK
```

Un CNP care există deja este respins de baza de date. Sub formular apare mesajul serverului (409): „Exista deja o inregistrare cu aceasta valoare unica”.

## Testează

Cu serverul pornit (`npm run start:dev` în `api/`):

```powershell
cd web
npm run dev                 # http://localhost:5173/pacienti
npm test                    # tipurile + testele interfetei
cd ..
node tests/ruleaza.mjs      # toate testele
```

Testele noi sunt în `web/test/pacienti.test.tsx`. Funcțiile comune sunt în `web/test/ajutor.tsx`:

- `porneste` pornește aplicația cu un cache nou;
- `autentificat` simulează un utilizator autentificat;
- `raspuns` construiește un răspuns HTTP.

Serverul simulat răspunde după metoda și adresa cererii:

```tsx
// serverul simulat: cheia este "METODA /cale" (fara query string)
function server(rute: Record<string, () => Response>) {
  const f = vi.fn(async (url: string, optiuni: RequestInit = {}) => {
    const cheie = `${optiuni.method ?? 'GET'} ${url.split('?')[0]}`
    return rute[cheie]?.() ?? raspuns(404, { message: `ruta lipsa in test: ${cheie}` })
  })
  vi.stubGlobal('fetch', f)
  return f
}
```

Testele verifică:

- lista: rândurile, data nașterii, numărul de pagini, butonul „Pacient nou” doar pentru administrator;
- cererea de căutare: `cautare=pop&pagina=1`;
- fișa: ultimele valori cu eticheta de stare, statisticile, mesajul 403;
- formularul de creare: corpul exact al cererii POST, fără câmpurile goale, și eroarea 409;
- formularul de editare: câmpurile completate, medicul dezactivat, cererea PATCH.

```
 Test Files  2 passed (2)
      Tests  12 passed (12)
```

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Implementați lista de pacienți cu căutare și paginare, fișa pacientului și formularul de creare/editare.
> - Butonul „Pacient nou” apare doar pentru administrator. Este suficient pentru securitate? Verificați ce se întâmplă dacă un medic trimite totuși cererea.
> - Afișați în fișă consultațiile pacientului și datele extensiei voastre.

> [!IMPORTANT]
> Paginile Pacienți, Fișa pacientului și formularul, funcționale.

Soluția temei: [`solutii/10-lista-fisa-pacient.md`](../solutii/10-lista-fisa-pacient.md).

## Lucrează singur

Pornind de la `etapa-10`, adaugă în fișa pacientului un tabel cu seria de valori a pulsului din ultimele 6 ore, cu pasul de 5 minute. Folosește `GET /api/pacienti/:id/serie?cod=HR&ore=6&pas=5 minutes`, într-o interogare nouă, cu cheia `['serie', id, 'HR']`. În Lucrarea 11, aceeași serie devine un grafic. Compari cu `git diff etapa-10 etapa-11 -- web/src`.

## Întrebări de verificare

1. Ce rol are cheia unei interogări în TanStack Query?

<details>
<summary>Răspuns</summary>

Cheia (de exemplu `['pacienti', cautare, pagina]`) **identifică datele** în cache:

- Când cheia se schimbă (utilizatorul tastează în căutare sau trece la altă pagină), TanStack Query cere date noi.
- Când cheia revine la o valoare deja folosită, datele din cache apar imediat și sunt reîmprospătate în fundal.
- Componentele care folosesc aceeași cheie împart aceleași date și o singură cerere.
- Cheia permite invalidarea selectivă: `invalidateQueries({ queryKey: ['pacienti'] })` afectează toate cheile care încep cu `'pacienti'`.

</details>

2. De ce, după salvarea unui pacient, apelăm `invalidateQueries`?

<details>
<summary>Răspuns</summary>

Pentru că datele păstrate în cache (lista de pacienți, fișa pacientului modificat) nu mai corespund cu baza de date. Fără invalidare, la întoarcerea în listă utilizatorul ar vedea datele vechi până la următoarea reîmprospătare. `invalidateQueries` le marchează ca depășite. TanStack Query le cere din nou imediat, dacă sunt afișate, sau la următoarea afișare.

</details>

3. De ce validarea din browser nu înlocuiește validarea din API?

<details>
<summary>Răspuns</summary>

Pentru că validarea din browser poate fi **ocolită**: cererile pot fi trimise direct către API, fără interfață, iar codul din browser poate fi modificat de utilizator. Rolul ei este doar de confort: reacție imediată, fără drum până la server. Corectitudinea datelor o garantează validarea din API (DTO-urile) și constrângerile bazei de date.

</details>

4. Butonul „Pacient nou” apare doar pentru administrator. Este suficient pentru securitate?

<details>
<summary>Răspuns</summary>

Nu. Ascunderea butonului nu împiedică un medic să trimită direct cererea `POST /api/pacienti`, de exemplu din `/pacienti/nou` tastat în bara de adrese sau cu `curl`. Regula este impusă pe server: ruta de creare are decoratorul `@Roluri('ADMIN')` (Lucrarea 8), deci cererea unui medic primește **403 Forbidden**, fără să ajungă la validare sau la baza de date:

```
{"message":"Nu aveti dreptul sa accesati aceasta resursa","error":"Forbidden","statusCode":403}
```

</details>

## Ce s-a schimbat

```powershell
git diff etapa-09 etapa-10 --stat
```

- `web/package.json`: pachetul `@tanstack/react-query`.
- `web/src/main.tsx`: `QueryClientProvider`.
- `web/src/api.ts`: tipurile datelor, `dataNasterii`, `momentRo`.
- `web/src/auth.tsx`: golirea cache-ului la ieșire.
- `web/src/App.tsx`: rutele pacienților.
- Pagini: `Pacienti.tsx` (completată), `PacientDetaliu.tsx` și `PacientForm.tsx` (noi).
- `web/src/index.css`: tabele, paginare, carduri alăturate, formular pe două coloane.
- Teste: `web/test/ajutor.tsx`, `web/test/pacienti.test.tsx`, `tests/structura/10_pacienti.test.mjs`.
