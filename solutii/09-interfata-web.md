## B.9 Lucrarea 9 – Interfața web

Soluția este codul din lecție, din folderul `web/`:

- `vite.config.ts`: proxy pentru `/api` și `/socket.io`;
- `src/api.ts`, `src/auth.tsx`, `src/App.tsx`;
- `src/components/Layout.tsx`, `src/pages/Login.tsx`.

Paginile Pacienți, Alarme și Monitorizare sunt deocamdată doar titluri; se completează în lucrările 10–12.

**Verificările cerute**, în browser (F12):

1. **Antetul `Authorization`.** În tab-ul *Network*, la orice cerere către `/api/…` făcută după autentificare (de exemplu `GET /api/auth/profil`, la reîncărcarea paginii), secțiunea *Request Headers* conține `authorization: Bearer eyJ…`. Cererea `POST /api/auth/login` nu are acest antet: se face fără token. Același lucru îl verifică primul test din `web/test/login.test.tsx`.

2. **Token invalid.** În *Application → Local Storage → http://localhost:5173*, modifică valoarea `hm_token`, de exemplu ștergând ultimul caracter, apoi reîncarcă pagina. Prima cerere primește 401, funcția `api()` șterge token-ul și trimite utilizatorul la `/login`. Secvența din *Network*, cu medicul Andrei Popescu: autentificare, o reîncărcare cu token-ul valid, apoi una cu token-ul modificat:

   ```
   POST http://localhost:5173/api/auth/login  → 200 OK
   GET  http://localhost:5173/api/auth/profil → 200 OK
   GET  http://localhost:5173/api/auth/profil → 200 OK
   GET  http://localhost:5173/api/auth/profil → 401 Unauthorized
   GET  http://localhost:5173/api/auth/profil → 401 Unauthorized
   ```

   Fiecare cerere apare de două ori din cauza `<StrictMode>`, care în dezvoltare rulează de două ori fiecare `useEffect` (observația din secțiunea „Testează” a lecției). După 401, cheia `hm_token` dispare din *Local Storage*.

3. **Stilurile.** Variabilele de culoare de la începutul fișierului `web/src/index.css` schimbă aspectul întregii aplicații:
   - `--accent`: bara de navigare și butoanele;
   - `--rosu`, `--albastru`, `--verde`: etichetele de stare și mesajele de eroare.

   De exemplu, `--accent: #6a1b9a` face bara violet. Contrastul dintre text și fundal trebuie să rămână suficient: textul alb pe `--accent` trebuie să fie ușor de citit, la fel ca textul `--rosu` pe `--rosu-fundal`.

**Lucrează singur (pagina Pacienți cu tabel).** Varianta cea mai simplă folosește `useEffect` și `useState`:

```tsx
const [pacienti, setPacienti] = useState<Pacient[]>([])
useEffect(() => {
  // raspunsul este paginat: { date, total, pagina, pe_pagina }
  api<{ date: Pacient[] }>('/pacienti').then((r) => setPacienti(r.date))
}, [])
```

Lucrarea 10 rezolvă aceeași problemă cu TanStack Query. Acesta adaugă stările de încărcare și de eroare, păstrarea datelor între pagini și reîmprospătarea după modificări.
