import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api, momentRo, type Alarma } from '../api'
import { useAuth } from '../auth'
import StareBadge from '../components/StareBadge'

// Alarmele neconfirmate. Medicul le vede pe ale pacientilor lui si le poate confirma.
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

  return (
    <>
      <div className="titlu">
        <h1>Alarme active</h1>
        {data && <span className="gol">{data.length} afișate (cel mult 100, cele mai noi)</span>}
      </div>
      {error && <p className="eroare">{error.message}</p>}
      {confirma.error && <p className="eroare">{confirma.error.message}</p>}
      {isPending ? (
        <p className="gol">Se încarcă…</p>
      ) : data?.length === 0 ? (
        <p className="gol">Nu există alarme neconfirmate.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Generată la</th>
              <th>Pacient</th>
              <th>Parametru</th>
              <th>Valoare</th>
              <th>Interval normal</th>
              <th>Tip</th>
              {poateConfirma && <th></th>}
            </tr>
          </thead>
          <tbody>
            {data?.map((a) => (
              <tr key={a.id}>
                <td>{momentRo(a.generata_la)}</td>
                <td>
                  <Link to={`/pacienti/${a.pacient_id}`}>{a.pacient}</Link>
                </td>
                <td>{a.cod}</td>
                <td>
                  {a.valoare} {a.unitate}
                </td>
                <td>
                  {a.prag_min} – {a.prag_max}
                </td>
                <td>
                  <StareBadge stare={a.tip} />
                </td>
                {poateConfirma && (
                  <td>
                    <button
                      className="secundar"
                      disabled={confirma.isPending}
                      onClick={() => confirma.mutate(a.id)}
                    >
                      Confirmă
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
