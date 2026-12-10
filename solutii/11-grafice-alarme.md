## B.11 Lucrarea 11 – Grafice și alarme

Graficul unui parametru și pagina de alarme, cu confirmare, sunt cele din lecție: `web/src/components/GraficParametru.tsx` și `web/src/pages/Alarme.tsx`.

**Tensiunea arterială pe un singur grafic.** Cele două serii se cer în paralel cu `useQueries`. Fiecare are cheia ei, aceeași ca în `GraficParametru` (`['serie', pacientId, cod, ore]`), deci împart cache-ul cu acesta. Seriile se combină apoi după momentul `t`. Componenta nouă, `web/src/components/GraficTensiune.tsx`:

```tsx
import { useQueries } from '@tanstack/react-query'
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, type Parametru, type PunctSerie } from '../api'

const ora = (t: string) =>
  new Date(t).toLocaleString('ro-RO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

// Tensiunea arteriala: sistolica si diastolica pe acelasi grafic, cu pragurile fiecareia.
export default function GraficTensiune({
  pacientId,
  sistolica,
  diastolica,
  ore = 24,
  pas = '15 minutes',
}: {
  pacientId: number
  sistolica: Parametru
  diastolica: Parametru
  ore?: number
  pas?: string
}) {
  // doua serii, cerute in paralel; fiecare are cheia ei in cache (aceeasi ca in GraficParametru)
  const [sys, dia] = useQueries({
    queries: [sistolica, diastolica].map((p) => ({
      queryKey: ['serie', pacientId, p.cod, ore],
      queryFn: () =>
        api<PunctSerie[]>(`/pacienti/${pacientId}/serie?${new URLSearchParams({ cod: p.cod, ore: String(ore), pas })}`),
      refetchInterval: 30_000,
    })),
  })
  if (sys.isPending || dia.isPending) return <div className="card gol">Se încarcă…</div>

  // combinam cele doua serii dupa momentul t: { t, sistolica, diastolica }
  const puncte = new Map<string, { t: string; sistolica?: number; diastolica?: number }>()
  for (const p of sys.data ?? []) puncte.set(p.t, { t: p.t, sistolica: p.medie })
  for (const p of dia.data ?? []) puncte.set(p.t, { ...(puncte.get(p.t) ?? { t: p.t }), diastolica: p.medie })
  const date = [...puncte.values()].sort((a, b) => a.t.localeCompare(b.t))

  return (
    <div className="card">
      <h2>
        Tensiune arterială ({sistolica.unitate}), ultimele {ore} ore
      </h2>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={date} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="t" tickFormatter={ora} minTickGap={40} fontSize={12} />
          <YAxis domain={['auto', 'auto']} fontSize={12} />
          <Tooltip labelFormatter={(t) => ora(String(t))} />
          <Legend />
          <Line dataKey="sistolica" name="sistolică" stroke="#b91c1c" dot={false} strokeWidth={2} connectNulls />
          <Line dataKey="diastolica" name="diastolică" stroke="#1d4ed8" dot={false} strokeWidth={2} connectNulls />
          <ReferenceLine y={Number(sistolica.prag_max)} stroke="#b91c1c" strokeDasharray="6 4" />
          <ReferenceLine y={Number(diastolica.prag_max)} stroke="#1d4ed8" strokeDasharray="6 4" />
          <ReferenceLine y={Number(diastolica.prag_min)} stroke="#1d4ed8" strokeDasharray="2 4" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
```

`connectNulls` unește linia peste momentele în care una dintre serii nu are valoare.

În `PacientDetaliu.tsx`, după calculul listei `parametri`:

```tsx
const sistolica = parametri.find((x) => x.cod === 'BP_SYS')
const diastolica = parametri.find((x) => x.cod === 'BP_DIA')
// ...
{sistolica && diastolica && <GraficTensiune pacientId={id} sistolica={sistolica} diastolica={diastolica} />}
```

![Tensiunea arterială pe un singur grafic (pacientul Matei Ion)](../docs/img/sol-tensiune.png)

*Figura B.1: Tensiunea arterială pe un singur grafic*

**Extensia E1 pe grafic (praguri personalizate).** Fișa citește pragurile efective cu aceeași cheie ca `PraguriPacient` (`['praguri', id]`), deci o singură cerere. Apoi le înlocuiește în lista dată graficului:

```tsx
const parametri: Parametru[] = p.dispozitive
  .flatMap((d) => d.dispozitiv_parametri.map((dp) => dp.parametri))
  .map((par) => {
    const prag = praguri.data?.find((x) => x.cod === par.cod)
    return prag ? { ...par, prag_min: String(prag.prag_min), prag_max: String(prag.prag_max) } : par
  })
```

După o modificare a pragului, `invalidateQueries({ queryKey: ['praguri', id] })` actualizează atât tabelul pragurilor, cât și liniile de pe grafic.

**Lucrează singur.** Pentru ca o alarmă nouă să apară imediat, serverul trebuie să **anunțe** browserul, în loc să aștepte să fie întrebat. HTTP nu permite asta: serverul răspunde doar la cereri. Soluția este o conexiune păstrată deschisă, prin care serverul poate trimite mesaje oricând: WebSocket, cu Socket.IO, în Lucrarea 12. La fiecare măsurare nouă, serverul trimite un eveniment medicului curant și administratorului. Interfața îl primește și invalidează cheia `['alarme']`.
