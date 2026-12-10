## B.10 Lucrarea 10 – Lista și fișa pacientului

Lista, fișa și formularul sunt cele din lecție: `web/src/pages/Pacienti.tsx`, `PacientDetaliu.tsx` și `PacientForm.tsx`.

**Butonul „Pacient nou”.** Ascunderea butonului nu este o măsură de securitate. Un medic poate tasta `/pacienti/nou` în bara de adrese sau poate trimite cererea direct. Serverul o respinge, pentru că ruta are `@Roluri('ADMIN')` (Lucrarea 8). De exemplu, în Swagger (`/api/docs`), cu token-ul medicului Andrei Popescu la *Authorize*, `POST /api/pacienti` cu un pacient valid răspunde:

```
{"message":"Nu aveti dreptul sa accesati aceasta resursa","error":"Forbidden","statusCode":403}
```

Din interfață, același medic completează formularul, apasă „Salvează” și vede sub formular mesajul de mai sus.

**Consultațiile.** Ele vin deja în răspunsul `GET /api/pacienti/:id` (`include: { consultatii: … }`, ordonate descrescător după dată), iar tipul `Detaliu` din `api.ts` le conține. În `PacientDetaliu.tsx` se adaugă un card, de exemplu înaintea celui cu ultimele valori:

```tsx
<div className="card">
  <h2>Consultații</h2>
  {p.consultatii.length === 0 ? (
    <p className="gol">Nu există consultații.</p>
  ) : (
    <table>
      <thead>
        <tr>
          <th>Data</th>
          <th>Diagnostic</th>
          <th>Observații</th>
        </tr>
      </thead>
      <tbody>
        {p.consultatii.map((c) => (
          <tr key={c.id}>
            <td>{momentRo(c.data_consultatie)}</td>
            <td>{c.diagnostic ?? '–'}</td>
            <td>{c.observatii ?? '–'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )}
</div>
```

Rezultatul, pentru pacientul Matei Ion:

```
Consultații
Data               Diagnostic                       Observații
01.09.2027, 10:00  Hipertensiune arteriala grad II  Se monteaza CardioBand.
```

**Extensia E1 în fișă (praguri personalizate).** Pornind de la serverul din soluțiile lucrărilor 5 și 8, fișa primește componenta `PraguriPacient`, cu proprietatea `pacientId`:

- citește `GET /api/pacienti/:id/praguri` cu cheia `['praguri', pacientId]` și afișează, pentru fiecare parametru, intervalul normal și tipul lui (`general` sau `personalizat`);
- doar pentru rolul `MEDIC`, are butoanele:
  - „Modifică”: deschide un mic formular (prag minim, prag maxim, motiv) și trimite `PUT /api/pacienti/:id/praguri/:cod`;
  - „Prag general”: trimite `DELETE /api/pacienti/:id/praguri/:cod`;
- după fiecare mutație reușită, apelează `invalidateQueries({ queryKey: ['praguri', pacientId] })`, deci tabelul se reîncarcă.

Ascunderea butoanelor pentru administrator este doar o comoditate. Regula reală, „doar medicul curant modifică pragurile”, este verificată de server (soluția Lucrării 8). Tipul `PragEfectiv` (`cod`, `denumire`, `unitate`, `prag_min`, `prag_max`, `personalizat`, `motiv`) se adaugă în `api.ts`.

**Lucrează singur (seria pulsului).** O interogare nouă în fișă:

```tsx
const serie = useQuery({
  queryKey: ['serie', id, 'HR'],
  queryFn: () => api<PunctSerie[]>(`/pacienti/${id}/serie?cod=HR&ore=6&pas=${encodeURIComponent('5 minutes')}`),
})
```

Aici `PunctSerie` este `{ t: string; medie: number; minim: number; maxim: number; n: number }`, forma răspunsului din Lucrarea 7. Tabelul are câte un rând pe interval: `momentRo(t)`, media, minimul, maximul. În Lucrarea 11, aceeași interogare alimentează graficul.
