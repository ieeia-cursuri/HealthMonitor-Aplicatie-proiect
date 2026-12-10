# Lucrarea 11 – Grafice și alarme

## 11.1 Obiectivul etapei

Fișa pacientului primește graficul evoluției unui parametru: media pe fiecare interval, banda minim–maxim și pragurile normale. Utilizatorul alege parametrul și perioada. Pagina de alarme afișează alarmele neconfirmate, iar medicul curant le poate confirma.

## 11.2 Ce trebuie să știi dinainte

- [Lucrarea 7](07-rapoarte-teste.md): seria de timp agregată `GET /api/pacienti/:id/serie?cod=&ore=&pas=` (cu `date_bin`).
- [Lucrarea 8](08-autentificare-autorizare.md): `GET /api/alarme` și `PATCH /api/alarme/:id/confirma`.
- [Lucrarea 10](10-lista-fisa-pacient.md): `useQuery`, `useMutation`, `invalidateQueries`, fișa pacientului.

## 11.3 Graficul unui parametru

### Teorie

**Recharts** este o bibliotecă de grafice pentru React. Graficul se compune din componente, la fel ca restul interfeței:

- containerul (`ComposedChart`, care permite tipuri de serii diferite pe același grafic);
- axele (`XAxis`, `YAxis`) și grila (`CartesianGrid`);
- seriile: o linie (`Line`), o arie (`Area`);
- liniile de referință (`ReferenceLine`);
- caseta care apare la trecerea mouse-ului (`Tooltip`).

Datele sunt o listă de obiecte, iar fiecare serie își alege câmpul cu `dataKey`. `ResponsiveContainer` face ca graficul să ocupe lățimea containerului părinte.

Graficul nu primește măsurătorile brute, ci seria **agregată de server** (Lucrarea 7). Pasul agregării crește odată cu perioada:

| Perioada | Pasul     | Puncte |
|----------|-----------|--------|
| 6 ore    | 5 minute  | 72     |
| 24 ore   | 15 minute | 96     |
| 7 zile   | 1 oră     | 168    |

Graficul are deci întotdeauna un număr rezonabil de puncte, oricâte măsurători ar exista. Agregarea se face în baza de date, unde este cea mai rapidă, iar browserul primește doar punctele de afișat.

Pachetul nou, **recharts** (versiunea 3), se instalează din folderul `web/`:

```powershell
npm install recharts@3
```

### În proiect

Tipul unui punct al seriei, în `web/src/api.ts`:

```typescript
export interface PunctSerie {
  t: string // inceputul intervalului
  medie: number
  minim: number
  maxim: number
  n: number // cate masuratori are intervalul
}
```

Componenta `web/src/components/GraficParametru.tsx`:

```tsx
// pasul agregarii creste odata cu intervalul: graficul are mereu cel mult cateva sute de puncte
const INTERVALE = [
  { eticheta: '6 ore', ore: 6, pas: '5 minutes' },
  { eticheta: '24 ore', ore: 24, pas: '15 minutes' },
  { eticheta: '7 zile', ore: 168, pas: '1 hour' },
]

// Graficul unui parametru: media pe interval (linie), min-max (banda) si pragurile normale.
export default function GraficParametru({ pacientId, parametri }: { pacientId: number; parametri: Parametru[] }) {
  const [cod, setCod] = useState(parametri[0]?.cod)
  const [perioada, setPerioada] = useState(INTERVALE[1])
  const parametru = parametri.find((p) => p.cod === cod)

  const { data = [], isPending, error } = useQuery({
    queryKey: ['serie', pacientId, cod, perioada.ore],
    queryFn: () =>
      api<PunctSerie[]>(
        `/pacienti/${pacientId}/serie?${new URLSearchParams({ cod: cod!, ore: String(perioada.ore), pas: perioada.pas })}`,
      ),
    enabled: !!cod, // fara parametri nu avem ce cere
    refetchInterval: 30_000, // reimprospatare automata la 30 s
  })

  // banda min-max: Recharts deseneaza o arie intre cele doua valori ale perechii
  const puncte = data.map((d) => ({ ...d, banda: [d.minim, d.maxim] }))
  // ...
}
```

Parametrul și perioada fac parte din cheia interogării. Schimbarea lor din listă sau din butoane cere o serie nouă, iar seriile deja văzute rămân în cache. Graficul propriu-zis:

```tsx
<ResponsiveContainer width="100%" height={300}>
  <ComposedChart data={puncte} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
    <XAxis dataKey="t" tickFormatter={ora} minTickGap={40} fontSize={12} />
    <YAxis domain={['auto', 'auto']} fontSize={12} />
    <Tooltip labelFormatter={(t) => ora(String(t))} />
    <Area dataKey="banda" name="min–max" fill="#93c5fd" fillOpacity={0.3} stroke="none" />
    <Line dataKey="medie" name="medie" stroke="#1d4ed8" dot={false} strokeWidth={2} />
    {parametru && (
      <ReferenceLine
        y={Number(parametru.prag_min)}
        stroke="#dc2626"
        strokeDasharray="6 4"
        label={{ value: 'prag min', fontSize: 11, position: 'insideBottomLeft' }}
      />
    )}
    {/* ... la fel pentru prag_max */}
  </ComposedChart>
</ResponsiveContainer>
```

- `tickFormatter={ora}` scrie momentele pe axă în ora locală (`10.12, 14:15`). `minTickGap` lasă loc între etichete.
- `domain={['auto', 'auto']}` alege limitele axei Y după date, nu de la zero.
- Pragurile vin ca text (`"60"`), pentru că în baza de date sunt `NUMERIC`. `Number(...)` le transformă în numere.

Fișa (`web/src/pages/PacientDetaliu.tsx`) adună parametrii măsurați de dispozitivele pacientului și afișează graficul între ultimele valori și statistici:

```tsx
// parametrii masurati de dispozitivele pacientului (pentru grafic)
const parametri: Parametru[] = p.dispozitive.flatMap((d) => d.dispozitiv_parametri.map((dp) => dp.parametri))
// ...
{parametri.length > 0 && <GraficParametru pacientId={id} parametri={parametri} />}
```

`flatMap` transformă lista de dispozitive, fiecare cu lista ei de parametri, într-o singură listă de parametri.

### Rezultat

![Graficul pulsului pe 24 de ore (pacientul Matei Ion)](img/web-grafic.png)

*Figura 8: Graficul pulsului pe 24 de ore*

Banda albastră deschis este vizibilă doar la capătul din dreapta. Datele generate în Anexa A au o valoare la 15 minute, deci în fiecare interval minimul, media și maximul coincid. Valorile trimise de simulator (Lucrarea 6) sunt mai dese: intervalul lor are mai multe măsurători, iar banda arată cât de mult variază. La alegerea „7 zile” se trimite `GET /api/pacienti/1/serie?cod=HR&ore=168&pas=1+hour`. Graficul arată atunci ritmul zilnic al pulsului, iar banda devine vizibilă peste tot: fiecare oră conține 4 valori.

> [!NOTE]
> `npm run build` afișează acum un avertisment: pachetul JavaScript are 742 kB (218 kB comprimat), peste pragul de 500 kB al lui Vite. Cea mai mare parte vine din Recharts. Pentru o aplicație internă, ca a noastră, dimensiunea este acceptabilă. O aplicație publică ar încărca graficele separat, doar când sunt afișate (`import()` dinamic).

## 11.4 Pagina de alarme

### Teorie

Pagina de alarme combină cele două unelte din Lucrarea 10:

- o interogare reîmprospătată periodic (`refetchInterval`), pentru alarmele noi;
- o mutație (confirmarea), urmată de invalidarea listei. După confirmare, serverul nu mai întoarce alarma (view-ul `v_alarme_active` conține doar alarmele neconfirmate), deci ea dispare din tabel.

Butonul „Confirmă” apare doar pentru medic, ca interfața să nu ofere o acțiune care oricum ar fi refuzată. Regula reală rămâne pe server: doar medicul curant confirmă, iar o a doua confirmare primește 409 (Lucrarea 8).

### În proiect

`web/src/pages/Alarme.tsx`:

```tsx
export default function Alarme() {
  const { utilizator } = useAuth()
  const queryClient = useQueryClient()
  const { data, isPending, error } = useQuery({
    queryKey: ['alarme'],
    queryFn: () => api<Alarma[]>('/alarme'),
    refetchInterval: 15_000,
  })
  const confirma = useMutation({
    mutationFn: (id: number) => api(`/alarme/${id}/confirma`, { method: 'PATCH' }),
    // alarma confirmata dispare din lista: lista se cere din nou
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alarme'] }),
  })
  const poateConfirma = utilizator?.rol === 'MEDIC' // regula reala este verificata de server
  // ...
}
```

Fiecare rând arată:

- momentul generării;
- pacientul, cu legătură spre fișa lui;
- parametrul, valoarea și intervalul normal;
- tipul alarmei, cu aceeași etichetă ca starea valorilor (`StareBadge`), pentru că tipurile `SUB_PRAG` și `PESTE_PRAG` sunt aceleași.

Mesajul unei confirmări eșuate (`confirma.error`) apare deasupra tabelului. Tipul `Alarma` este în `api.ts`.

### Rezultat

![Alarmele active (medicul Andrei Popescu)](img/web-alarme.png)

*Figura 9: Alarmele active*

La apăsarea butonului „Confirmă” pe prima alarmă, *Network* arată:

```
PATCH http://localhost:5173/api/alarme/285/confirma → 200 OK
GET   http://localhost:5173/api/alarme              → 200 OK
```

Alarma 285 nu mai apare în listă. Administratorul vede aceleași alarme (ale tuturor pacienților), fără butoane.

## Testează

```powershell
cd web
npm run dev                 # http://localhost:5173/alarme (serverul pornit in api/)
npm test
cd ..
node tests/ruleaza.mjs
```

Testele noi, în `web/test/grafice-alarme.test.tsx`:

- seria cerută la început (`cod=HR&ore=24&pas=15+minutes`), apoi după alegerea „7 zile” și a altui parametru;
- mesajul pentru o perioadă fără măsurători;
- confirmarea: cererile `GET`, `PATCH`, `GET`, apoi lista goală;
- administratorul fără butonul „Confirmă”;
- eroarea 409.

`ResponsiveContainer` măsoară containerul cu `ResizeObserver`, pe care jsdom nu îl are. Testul îl înlocuiește cu o clasă goală:

```tsx
beforeEach(() => {
  // jsdom nu are ResizeObserver, folosit de ResponsiveContainer din Recharts
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})
```

În jsdom, graficul are lățimea zero și nu se desenează. De aceea, testele verifică cererile trimise și textul paginii, nu desenul.

```
 Test Files  3 passed (3)
      Tests  17 passed (17)
```

## Temă și livrabil

> [!TIP]
> **Temă pe proiectul propriu**
> - Implementați graficul pentru parametrii variantei voastre. Pentru tensiunea arterială, afișați sistolica și diastolica pe același grafic.
> - Implementați pagina de alarme, cu confirmare.
> - Adăugați pe fișa pacientului un grafic sau un tabel pentru extensia voastră.

> [!IMPORTANT]
> Graficele și pagina de alarme, funcționale.

Soluția temei: [`solutii/11-grafice-alarme.md`](../solutii/11-grafice-alarme.md).

## Lucrează singur

Pornind de la `etapa-11`, gândește-te cum ar afla pagina de alarme despre o alarmă nouă **imediat**, nu după cel mult 15 secunde. Ce ar trebui să facă serverul? Compară cu Lucrarea 12: `git diff etapa-11 etapa-12 --stat`.

## Întrebări de verificare

1. De ce agregarea datelor pentru grafic se face în baza de date și nu în browser?

<details>
<summary>Răspuns</summary>

Pentru 7 zile, cu o valoare pe minut, un singur parametru are peste 10 000 de măsurători; pentru un an, peste jumătate de milion. Trimiterea lor în browser ar avea mai multe costuri:

- multe date transferate prin rețea;
- memorie consumată;
- un grafic lent, deși pe ecran încap doar câteva sute de puncte.

Baza de date face agregarea (`date_bin`, `avg`, `min`, `max`) cel mai rapid, aproape de date, folosind indecșii. Prin rețea circulă doar punctele afișate, de exemplu 168 de puncte orare pentru 7 zile.

</details>

2. Ce se întâmplă cu graficul la 30 de secunde? Ce opțiune o produce?

<details>
<summary>Răspuns</summary>

La fiecare 30 de secunde, seria afișată este cerută din nou de la server, iar graficul se actualizează cu valorile noi, fără reîncărcarea paginii. Comportamentul este produs de opțiunea `refetchInterval: 30_000` a lui `useQuery`, în `GraficParametru`. Este o **interogare periodică** (*polling*), o soluție simplă pentru datele care se schimbă lent. Pentru valorile urgente se folosește WebSocket (Lucrarea 12).

</details>

3. Cum ați afișa pe grafic pragurile personalizate ale unui pacient (extensia E1)?

<details>
<summary>Răspuns</summary>

Serverul determină pragul **efectiv** al fiecărui parametru pentru pacientul dat: pragul personalizat din `praguri_pacient`, dacă există, altfel pragul general din `parametri`. În SQL: un `LEFT JOIN` și `coalesce(pp.prag_min, p.prag_min)`, ideal într-un view. Valorile sunt întoarse fie de o rută dedicată (`GET /api/pacienti/:id/praguri`, din soluția Lucrării 5), fie împreună cu seria de timp.

Interfața le înlocuiește în lista de parametri dată graficului, care desenează liniile `ReferenceLine` cu aceste valori. Aceeași regulă trebuie folosită și de trigger-ul de alarmă și de calculul stării (`v_ultima_masurare`), ca graficul și alarmele să fie consistente.

</details>

## Ce s-a schimbat

```powershell
git diff etapa-10 etapa-11 --stat
```

- `web/package.json`: pachetul `recharts`.
- `web/src/api.ts`: tipurile `PunctSerie` și `Alarma`.
- Apare `web/src/components/GraficParametru.tsx`; fișa pacientului afișează graficul.
- `web/src/pages/Alarme.tsx`: lista alarmelor active și confirmarea.
- `web/src/index.css`: grupul de butoane al graficului, etichetele pe un singur rând.
- Teste: `web/test/grafice-alarme.test.tsx`, `tests/structura/11_grafice.test.mjs`.
