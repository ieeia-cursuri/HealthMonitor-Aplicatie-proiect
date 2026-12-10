import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { api, dataNasterii, momentRo, type Detaliu, type Parametru, type StatisticaZi, type UltimaValoare } from '../api'
import GraficParametru from '../components/GraficParametru'
import StareBadge from '../components/StareBadge'

// Fisa pacientului: trei interogari independente, fiecare cu starea ei de incarcare.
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
  // parametrii masurati de dispozitivele pacientului (pentru grafic)
  const parametri: Parametru[] = p.dispozitive.flatMap((d) => d.dispozitiv_parametri.map((dp) => dp.parametri))

  return (
    <>
      <div className="titlu">
        <h1>
          {p.nume} {p.prenume}
        </h1>
        <Link className="buton" to={`/pacienti/${id}/editare`}>
          Editează
        </Link>
        <Link to="/pacienti">‹ Lista pacienților</Link>
      </div>

      <div className="grila">
        <div className="card">
          <h2>Date personale</h2>
          <dl>
            <dt>CNP</dt>
            <dd>{p.cnp}</dd>
            <dt>Data nașterii</dt>
            <dd>{dataNasterii(p.data_nasterii)}</dd>
            <dt>Sex</dt>
            <dd>{p.sex}</dd>
            <dt>Telefon</dt>
            <dd>{p.telefon ?? '–'}</dd>
            <dt>Adresa</dt>
            <dd>{p.adresa ?? '–'}</dd>
            <dt>Medic</dt>
            <dd>
              {p.medici.nume} {p.medici.prenume} ({p.medici.specialitate})
            </dd>
          </dl>
        </div>
        <div className="card">
          <h2>Dispozitive</h2>
          {p.dispozitive.length === 0 && <p className="gol">Niciun dispozitiv.</p>}
          {p.dispozitive.map((d) => (
            <p key={d.id}>
              <strong>{d.serie}</strong> – {d.model} {!d.activ && '(inactiv)'}
              <br />
              <span className="gol">{d.dispozitiv_parametri.map((dp) => dp.parametri.cod).join(', ')}</span>
            </p>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Ultimele valori</h2>
        {ultime.error && <p className="eroare">{ultime.error.message}</p>}
        {ultime.isPending ? (
          <p className="gol">Se încarcă…</p>
        ) : ultime.data?.length === 0 ? (
          <p className="gol">Nu există măsurători.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Parametru</th>
                <th>Valoare</th>
                <th>Stare</th>
                <th>Măsurat la</th>
              </tr>
            </thead>
            <tbody>
              {ultime.data?.map((v) => (
                <tr key={v.cod}>
                  <td>{v.denumire}</td>
                  <td>
                    {v.valoare} {v.unitate}
                  </td>
                  <td>
                    <StareBadge stare={v.stare} />
                  </td>
                  <td>{momentRo(v.masurat_la)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {parametri.length > 0 && <GraficParametru pacientId={id} parametri={parametri} />}

      <div className="card">
        <h2>Statistici zilnice (ultimele 3 zile)</h2>
        {statistici.error && <p className="eroare">{statistici.error.message}</p>}
        {statistici.isPending ? (
          <p className="gol">Se încarcă…</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Ziua</th>
                <th>Parametru</th>
                <th>Valori</th>
                <th>Minim</th>
                <th>Medie</th>
                <th>Maxim</th>
                <th>În afara pragurilor</th>
              </tr>
            </thead>
            <tbody>
              {statistici.data?.map((s) => (
                <tr key={s.zi + s.cod}>
                  <td>{s.zi.split('-').reverse().join('.')}</td>
                  <td>{s.cod}</td>
                  <td>{s.nr_valori}</td>
                  <td>{s.minim}</td>
                  <td>
                    {s.medie} {s.unitate}
                  </td>
                  <td>{s.maxim}</td>
                  <td className={s.nr_anormale > 0 ? 'atentie' : ''}>{s.nr_anormale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
