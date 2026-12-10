import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, type Parametru, type PunctSerie } from '../api'

// pasul agregarii creste odata cu intervalul: graficul are mereu cel mult cateva sute de puncte
const INTERVALE = [
  { eticheta: '6 ore', ore: 6, pas: '5 minutes' },
  { eticheta: '24 ore', ore: 24, pas: '15 minutes' },
  { eticheta: '7 zile', ore: 168, pas: '1 hour' },
]

const ora = (t: string) =>
  new Date(t).toLocaleString('ro-RO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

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

  return (
    <div className="card">
      <div className="titlu">
        <h2>Evoluție</h2>
        <select aria-label="Parametrul" value={cod} onChange={(e) => setCod(e.target.value)}>
          {parametri.map((p) => (
            <option key={p.cod} value={p.cod}>
              {p.denumire} ({p.unitate})
            </option>
          ))}
        </select>
        <div className="grup">
          {INTERVALE.map((i) => (
            <button key={i.ore} className={i === perioada ? '' : 'secundar'} onClick={() => setPerioada(i)}>
              {i.eticheta}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="eroare">{error.message}</p>}
      {isPending ? (
        <p className="gol">Se încarcă…</p>
      ) : data.length === 0 ? (
        <p className="gol">Nu există măsurători în acest interval.</p>
      ) : (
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
            {parametru && (
              <ReferenceLine
                y={Number(parametru.prag_max)}
                stroke="#dc2626"
                strokeDasharray="6 4"
                label={{ value: 'prag max', fontSize: 11, position: 'insideTopLeft' }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
