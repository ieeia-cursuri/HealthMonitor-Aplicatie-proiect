# Lucrarea 9 – Interfața web: Vite și React

## 9.1 Obiectivul etapei

Creezi interfața web a aplicației, în folderul `web/`, cu **Vite**, **React** și TypeScript. Înveți din ce este făcută o aplicație React (componente, JSX, props, stare) și cum se trece de la o pagină la alta fără reîncărcare (React Router). La final, interfața are pagina de autentificare, cadrul comun al paginilor și pagini goale pentru Pacienți, Alarme și Monitorizare.

## 9.2 Ce trebuie să știi dinainte

- [Lucrarea 1](01-mediul-de-lucru.md): Node.js, npm, TypeScript.
- [Lucrarea 8](08-autentificare-autorizare.md): `POST /api/auth/login`, token-ul JWT, antetul `Authorization`, `GET /api/auth/profil`.
- Serverul pornit: `npm run start:dev` în `api/`.

## 9.3 Crearea proiectului

### Teorie

O **aplicație cu o singură pagină** (*SPA*, *Single-Page Application*) se încarcă o singură dată în browser. După aceea, JavaScript-ul ei schimbă conținutul paginii și cere datele de la API, fără reîncărcări. **Vite** este serverul de dezvoltare: compilează TypeScript și JSX la fiecare salvare și reîmprospătează pagina instantaneu. La final, `npm run build` produce fișierele statice optimizate (folderul `dist/`), care se publică pe un server web (Lucrarea 13).

În dezvoltare, browserul încarcă interfața de la Vite (portul 5173), iar API-ul rulează pe portul 3000. Pentru browser sunt două **origini** diferite. Regula **CORS** (*Cross-Origin Resource Sharing*) îi interzice unei pagini să citească răspunsurile de la altă origine, dacă serverul nu o permite explicit. Soluția: Vite **redirecționează** (*proxy*) cererile `/api` către NestJS, iar browserul vede o singură adresă.

### În proiect

```powershell
npm create vite@9 web -- --template react-ts --no-interactive
cd web
npm install
npm install react-router@8
npm run dev                 # http://localhost:5173
```

Din șablon se scot exemplele care nu folosesc (`App.css`, `src/assets/`, `public/icons.svg`, `README.md`). Pachetul **react-router** schimbă paginile după adresă (secțiunea 9.6). Configurarea Vite (`web/vite.config.ts`):

```typescript
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// In dezvoltare, Vite redirectioneaza cererile /api si /socket.io catre serverul NestJS.
// Astfel browserul vede o singura adresa si nu apar probleme de CORS.
const API = process.env.API_PROXY ?? 'http://localhost:3000'

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.WEB_PORT ?? 5173),
    proxy: {
      '/api': API,
      '/socket.io': { target: API, ws: true },
    },
  },
  // testele componentelor ruleaza intr-un browser simulat (jsdom)
  test: {
    environment: 'jsdom',
  },
})
```

`/socket.io` va fi folosit în Lucrarea 12, pentru datele în timp real. `defineConfig` vine din `vitest/config`, ca același fișier să configureze și testele (secțiunea „Testează”).

### Rezultat

```
  VITE v8.4.2  ready in 322 ms

  ➜  Local:   http://localhost:5173/
```

O cerere către Vite ajunge la API: `http://localhost:5173/api/pacienti` cu un token invalid răspunde cu 401, exact ca `http://localhost:3000/api/pacienti`.

## 9.4 Componente React

### Teorie

O aplicație React este formată din **componente**: funcții care primesc date (**props**) și întorc ce trebuie afișat. Ce trebuie afișat se scrie în **JSX**, adică structură asemănătoare HTML, în interiorul codului TypeScript, cu expresii între acolade (`{stare}`). Browserul nu înțelege JSX: Vite îl transformă în apeluri de funcții JavaScript. Când **starea** unei componente se schimbă (`useState`), React reapelează funcția componentei și modifică în pagină doar ce s-a schimbat.

### În proiect

Eticheta colorată pentru starea unei valori (`web/src/components/StareBadge.tsx`):

```tsx
import type { Stare } from '../api'

const TEXT: Record<Stare, string> = { NORMAL: 'normal', SUB_PRAG: 'sub prag', PESTE_PRAG: 'peste prag' }

// Eticheta colorata pentru starea unei valori masurate.
export default function StareBadge({ stare }: { stare: Stare }) {
  return <span className={`badge ${stare.toLowerCase()}`}>{TEXT[stare]}</span>
}
```

Se folosește ca un element HTML: `<StareBadge stare="PESTE_PRAG" />`. În JSX, atributul `class` din HTML se scrie `className`. TypeScript verifică props-urile: `<StareBadge stare="ROSU" />` este o eroare de compilare. Culorile vin din `web/src/index.css` (clasele `badge`, `normal`, `sub_prag`, `peste_prag`).

### Rezultat

Pagina Monitorizare afișează deocamdată cele trei etichete (Figura 3, mai jos).

## 9.5 Comunicarea cu API-ul

### Teorie

Toate cererile către server au aceleași nevoi: adresa începe cu `/api`, corpul este JSON, token-ul merge în antetul `Authorization`, iar un răspuns de eroare trebuie transformat într-un mesaj pentru utilizator. De aceea trec toate printr-o singură funcție. Token-ul se păstrează în **`localStorage`**, un spațiu de stocare al browserului, separat pentru fiecare origine, care rămâne și după reîncărcarea paginii.

### În proiect

`web/src/api.ts`:

```typescript
const CHEIE_TOKEN = 'hm_token'

export const token = {
  citeste: () => localStorage.getItem(CHEIE_TOKEN),
  scrie: (t: string) => localStorage.setItem(CHEIE_TOKEN, t),
  sterge: () => localStorage.removeItem(CHEIE_TOKEN),
}

// Toate cererile trec pe aici: adauga token-ul si transforma erorile HTTP in exceptii.
export async function api<T>(cale: string, optiuni: RequestInit = {}): Promise<T> {
  const t = token.citeste()
  const r = await fetch(`/api${cale}`, {
    ...optiuni,
    headers: {
      'content-type': 'application/json',
      ...(t ? { authorization: `Bearer ${t}` } : {}),
      ...optiuni.headers,
    },
  })
  if (r.status === 401 && t) {
    token.sterge() // token expirat: inapoi la autentificare
    window.location.href = '/login'
  }
  if (!r.ok) {
    const corp = await r.json().catch(() => ({}))
    const mesaj = Array.isArray(corp.message) ? corp.message.join('; ') : corp.message
    throw new EroareApi(r.status, mesaj ?? r.statusText)
  }
  return r.status === 204 ? (undefined as T) : r.json()
}
```

`api<T>` este o funcție **generică**: `api<Utilizator>('/auth/profil')` întoarce un `Promise<Utilizator>`. `EroareApi` este o clasă de eroare care păstrează și codul HTTP. Mesajele de validare ale serverului (o listă) sunt unite într-un singur text. În același fișier sunt tipurile datelor primite (`Utilizator`, `Rol`, `Stare`).

> [!WARNING]
> Token-ul este păstrat în `localStorage`, ca utilizatorul să rămână autentificat la reîncărcarea paginii. Este varianta simplă, potrivită pentru laborator. Orice cod JavaScript din pagină îl poate citi. În aplicațiile cu cerințe mari de securitate, token-ul se păstrează într-un cookie `HttpOnly`, inaccesibil codului JavaScript.

## 9.6 Autentificarea, rutele și cadrul paginilor

### Teorie

Utilizatorul autentificat trebuie să fie disponibil în toate paginile. React oferă pentru aceasta **contextul**: o componentă de sus (*provider*) păstrează o valoare, iar orice componentă de dedesubt o citește, fără s-o primească prin props. **React Router** alege componenta afișată după adresa din browser. Rutele pot fi imbricate: o rută „părinte” desenează cadrul comun (bara de navigare), iar ruta „copil” activă apare în locul elementului `<Outlet />`.

### În proiect

`web/src/auth.tsx` păstrează utilizatorul și funcțiile `login`/`logout`:

```tsx
// Pastreaza utilizatorul autentificat si il face disponibil in toata aplicatia.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [utilizator, setUtilizator] = useState<Utilizator | null>(() => {
    const salvat = localStorage.getItem(CHEIE_UTILIZATOR)
    return salvat && token.citeste() ? JSON.parse(salvat) : null
  })

  // la pornire, verificam ca token-ul salvat este inca valabil: un token expirat
  // primeste 401, iar api() trimite utilizatorul la pagina de autentificare
  useEffect(() => {
    if (token.citeste()) api('/auth/profil').catch(() => {})
  }, [])

  async function login(email: string, parola: string) {
    const r = await api<{ access_token: string; utilizator: Utilizator }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, parola }),
    })
    token.scrie(r.access_token)
    localStorage.setItem(CHEIE_UTILIZATOR, JSON.stringify(r.utilizator))
    setUtilizator(r.utilizator)
  }

  function logout() {
    token.sterge()
    localStorage.removeItem(CHEIE_UTILIZATOR)
    setUtilizator(null)
  }

  return <AuthContext.Provider value={{ utilizator, login, logout }}>{children}</AuthContext.Provider>
}

// Ruta protejata: fara utilizator autentificat, redirectioneaza la /login.
export function NecesitaAutentificare({ children }: { children: ReactNode }) {
  const { utilizator } = useAuth()
  return utilizator ? children : <Navigate to="/login" replace />
}
```

- `useEffect(functie, [])` rulează funcția **după** prima afișare a componentei. Lista goală de dependențe înseamnă „o singură dată”.
- `useAuth()` citește contextul; în afara lui `AuthProvider` aruncă o eroare clară.

Rutele (`web/src/App.tsx`):

```tsx
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <NecesitaAutentificare>
            <Layout />
          </NecesitaAutentificare>
        }
      >
        <Route index element={<Navigate to="/pacienti" replace />} />
        <Route path="pacienti" element={<Pacienti />} />
        <Route path="alarme" element={<Alarme />} />
        <Route path="monitor" element={<Monitor />} />
      </Route>
      <Route path="*" element={<p className="pagina">Pagina nu exista.</p>} />
    </Routes>
  )
}
```

Cadrul paginilor (`web/src/components/Layout.tsx`):

```tsx
// Cadrul comun al paginilor: bara de navigare + continutul paginii curente (Outlet).
export default function Layout() {
  const { utilizator, logout } = useAuth()
  return (
    <>
      <header className="bara">
        <span className="logo">HealthMonitor</span>
        <nav>
          <NavLink to="/pacienti">Pacienți</NavLink>
          <NavLink to="/alarme">Alarme</NavLink>
          <NavLink to="/monitor">Monitorizare live</NavLink>
        </nav>
        <span className="utilizator">
          {utilizator?.email} ({utilizator?.rol})
          <button className="secundar" onClick={logout}>
            Ieșire
          </button>
        </span>
      </header>
      <main className="pagina">
        <Outlet />
      </main>
    </>
  )
}
```

`NavLink` este o legătură care primește automat clasa `active` când adresa ei este cea curentă (linia albă de sub „Monitorizare live”, în Figura 3). `web/src/main.tsx` pune totul împreună: `<BrowserRouter>` (rutele după adresa din browser), apoi `<AuthProvider>`, apoi `<App />`.

### Rezultat

![Cadrul paginilor, după autentificare (medicul Andrei Popescu)](img/web-cadru.png)

*Figura 3: Cadrul paginilor, după autentificare*

## 9.7 Pagina de autentificare

### Teorie

Un formular React este **controlat**: valoarea fiecărui câmp stă în starea componentei (`useState`), iar la fiecare tastă `onChange` o actualizează. La trimitere, `e.preventDefault()` oprește comportamentul implicit al browserului (reîncărcarea paginii), iar datele pleacă prin `fetch`.

### În proiect

`web/src/pages/Login.tsx`:

```tsx
export default function Login() {
  const { utilizator, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [parola, setParola] = useState('')
  const [eroare, setEroare] = useState<string | null>(null)
  const [trimite, setTrimite] = useState(false)

  if (utilizator) return <Navigate to="/pacienti" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault() // formularul nu reincarca pagina
    setEroare(null)
    setTrimite(true)
    try {
      await login(email, parola)
      navigate('/pacienti')
    } catch (err) {
      setEroare((err as Error).message)
    } finally {
      setTrimite(false)
    }
  }

  return (
    <div className="login">
      <form className="card" onSubmit={onSubmit}>
        <h1>HealthMonitor</h1>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label>
          Parola
          <input type="password" value={parola} onChange={(e) => setParola(e.target.value)} required />
        </label>
        {eroare && <p className="eroare">{eroare}</p>}
        <button disabled={trimite}>{trimite ? 'Se verifică…' : 'Autentificare'}</button>
      </form>
    </div>
  )
}
```

`{eroare && <p>…</p>}` afișează paragraful doar când există o eroare. Butonul este dezactivat cât timp cererea este în curs, ca utilizatorul să nu trimită formularul de două ori.

### Rezultat

![Pagina de autentificare](img/web-login.png)

*Figura 4: Pagina de autentificare*

Cu un cont de test (`andrei.popescu@clinica.ro`, parola `parola123`) se ajunge la cadrul din Figura 3. Cu o parolă greșită, sub câmpuri apare mesajul serverului: „Email sau parola incorecta”.

## Testează

```powershell
cd api
npm run start:dev           # serverul, pe portul 3000
```

În alt terminal:

```powershell
cd web
npm run dev                 # interfata: http://localhost:5173
npm test                    # tipurile + testele interfetei
cd ..
node tests/ruleaza.mjs      # toate testele
```

Testele interfeței (`web/test/login.test.tsx`) rulează componentele într-un browser simulat. Folosesc pachete noi, doar pentru dezvoltare:

- **vitest**: rulează testele, ca în simulator și în API;
- **jsdom**: simulează în Node.js documentul HTML, `localStorage` și evenimentele browserului;
- **@testing-library/react**: afișează componentele și le caută cum le vede utilizatorul (după text, etichetă, rol).

Funcția `fetch` este înlocuită cu una simulată, deci testele nu au nevoie de server. Exemplu:

```tsx
it('parola gresita: mesajul serverului apare in pagina', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => raspuns(401, { message: 'Email sau parola incorecta' })))
  porneste('/login')
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@clinica.ro' } })
  fireEvent.change(screen.getByLabelText('Parola'), { target: { value: 'gresita' } })
  fireEvent.click(screen.getByRole('button', { name: 'Autentificare' }))
  expect(await screen.findByText('Email sau parola incorecta')).toBeDefined()
  expect(token.citeste()).toBeNull()
})
```

Celelalte teste verifică:

- antetul `Authorization` adăugat de `api()`;
- unirea mesajelor de validare într-un singur text;
- trimiterea la `/login` a unui utilizator neautentificat;
- autentificarea reușită (bara cu utilizatorul) și ieșirea.

```
 Test Files  1 passed (1)
      Tests  5 passed (5)
```

**Verificare în browser** (F12, tab-ul *Network*), după autentificare: modifică în *Application → Local Storage* valoarea `hm_token` (șterge ultimul caracter) și reîncarcă pagina. Cererea `GET /api/auth/profil` primește 401, iar pagina ajunge la `/login`:

```
POST http://localhost:5173/api/auth/login → 200 OK
GET  http://localhost:5173/api/auth/profil → 401 Unauthorized
GET  http://localhost:5173/api/auth/profil → 401 Unauthorized
```

> [!NOTE]
> Cererea `GET /api/auth/profil` apare de două ori. În dezvoltare, `<StrictMode>` (din `main.tsx`) rulează intenționat de două ori fiecare `useEffect`, ca să scoată la iveală efectele care nu suportă repetarea. În versiunea de producție (`npm run build`), efectul rulează o singură dată.

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Creați proiectul web, configurați proxy-ul și implementați autentificarea, rutele și cadrul paginilor.
> - Verificați în tab-ul *Network* (F12) că cererile au antetul `Authorization` și că la un token invalid sunteți trimis la pagina de login.
> - Adaptați stilurile (fișierul `index.css`) după preferință, păstrând lizibilitatea.

> [!IMPORTANT]
> Interfața cu login, navigare și pagini goale pentru Pacienți, Alarme, Monitorizare.

Soluția temei: [`solutii/09-interfata-web.md`](../solutii/09-interfata-web.md).

## Lucrează singur

Pornind de la `etapa-09`, completează pagina Pacienți: cere `GET /api/pacienti` cu funcția `api()` (răspunsul are forma `{ date, total, pagina, pe_pagina }`) și afișează pacienții din `date` într-un tabel (nume, CNP, medic). Compari cu `git diff etapa-09 etapa-10 -- web/src`.

## Întrebări de verificare

1. Ce este JSX și cine îl transformă în JavaScript?

<details>
<summary>Răspuns</summary>

JSX este o extensie de sintaxă care permite scrierea structurii interfeței, asemănătoare HTML, direct în codul TypeScript, cu expresii între acolade: `<span className="badge">{stare}</span>`. Browserul nu înțelege JSX. El este transformat în apeluri de funcții JavaScript (`jsx('span', { className: 'badge', children: stare })`) de **compilator**: în dezvoltare de Vite, la fiecare salvare, iar la `npm run build` în fișierele finale. TypeScript verifică totodată tipurile din JSX, de exemplu că o componentă primește props corecte.

</details>

2. Ce se întâmplă când se schimbă o variabilă de stare (`useState`)?

<details>
<summary>Răspuns</summary>

React **reapelează funcția componentei** (o „redesenează”) cu noua valoare a stării, compară rezultatul cu cel anterior și modifică în pagină doar elementele care s-au schimbat. Schimbarea se face doar prin funcția de setare (`setEroare('...')`), niciodată prin atribuire directă; altfel React nu află de ea. Componentele copil care primesc valoarea prin props sunt și ele redesenate. Mai multe modificări de stare din același eveniment (de exemplu `setEroare(null)` și `setTrimite(true)` din `onSubmit`) sunt grupate într-o singură redesenare.

</details>

3. Ce problemă rezolvă proxy-ul din `vite.config.ts`?

<details>
<summary>Răspuns</summary>

În dezvoltare, interfața este servită de Vite (portul 5173), iar API-ul rulează pe alt port (3000). Pentru browser, sunt două **origini** diferite, iar regula **CORS** îi interzice paginii să citească răspunsurile de la altă origine, dacă serverul nu o permite explicit. Proxy-ul face ca browserul să trimită toate cererile la Vite (`/api/…`, `/socket.io/…`), iar Vite le transmite mai departe serverului NestJS. Pentru browser există o singură origine, deci nu apar probleme CORS. Codul folosește adrese relative (`/api/pacienti`), la fel ca în producție, unde același rol îl are nginx (Lucrarea 13).

</details>

## Ce s-a schimbat

```powershell
git diff etapa-08 etapa-09 --stat
```

- Apare folderul `web/`: `package.json`, `vite.config.ts`, `index.html`, `src/` (`api.ts`, `auth.tsx`, `App.tsx`, `main.tsx`, `index.css`, componentele și paginile) și `test/login.test.tsx`.
- Apare testul de structură `tests/structura/09_web.test.mjs`; `tests/ruleaza.mjs` rulează automat și `npm test` din `web/`.
