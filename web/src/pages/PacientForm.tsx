import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, type Detaliu, type Medic, type Pacient } from '../api'
import { useAuth } from '../auth'

interface DateFormular {
  cnp: string
  nume: string
  prenume: string
  data_nasterii: string // AAAA-LL-ZZ, formatul campului <input type="date">
  sex: 'M' | 'F'
  telefon: string
  adresa: string
  medic_id: string // valoarea din <select>; "" = neales
}

const GOL: DateFormular = { cnp: '', nume: '', prenume: '', data_nasterii: '', sex: 'M', telefon: '', adresa: '', medic_id: '' }

const dinPacient = (p: Pacient): DateFormular => ({
  cnp: p.cnp,
  nume: p.nume,
  prenume: p.prenume,
  data_nasterii: p.data_nasterii.slice(0, 10),
  sex: p.sex,
  telefon: p.telefon ?? '',
  adresa: p.adresa ?? '',
  medic_id: String(p.medic_id),
})

// Pagina de creare (/pacienti/nou) si de editare (/pacienti/:id/editare).
// La editare, formularul apare abia dupa ce sosesc datele pacientului.
export default function PacientForm() {
  const { id } = useParams()
  const pacient = useQuery({
    queryKey: ['pacient', Number(id)],
    queryFn: () => api<Detaliu>(`/pacienti/${id}`),
    enabled: id !== undefined, // la creare nu avem ce citi
  })
  if (id === undefined) return <FormularPacient initial={GOL} />
  if (pacient.isPending) return <p className="gol">Se încarcă…</p>
  if (pacient.error) return <p className="eroare">{pacient.error.message}</p>
  return <FormularPacient id={Number(id)} initial={dinPacient(pacient.data)} />
}

function FormularPacient({ id, initial }: { id?: number; initial: DateFormular }) {
  const { utilizator } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [date, setDate] = useState(initial)
  const medici = useQuery({ queryKey: ['medici'], queryFn: () => api<Medic[]>('/medici') })

  // modifica un singur camp, pastrand restul
  const camp = <K extends keyof DateFormular>(k: K, v: DateFormular[K]) => setDate({ ...date, [k]: v })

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

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    salvare.mutate(date)
  }

  return (
    <>
      <div className="titlu">
        <h1>{id ? 'Editare pacient' : 'Pacient nou'}</h1>
        <Link to={id ? `/pacienti/${id}` : '/pacienti'}>‹ Înapoi</Link>
      </div>
      <form className="card formular" onSubmit={onSubmit}>
        <label>
          CNP
          <input
            value={date.cnp}
            onChange={(e) => camp('cnp', e.target.value)}
            required
            pattern="[1-8][0-9]{12}"
            title="13 cifre, prima între 1 și 8"
          />
        </label>
        <label>
          Nume
          <input value={date.nume} onChange={(e) => camp('nume', e.target.value)} required maxLength={50} />
        </label>
        <label>
          Prenume
          <input value={date.prenume} onChange={(e) => camp('prenume', e.target.value)} required maxLength={50} />
        </label>
        <label>
          Data nașterii
          <input
            type="date"
            value={date.data_nasterii}
            onChange={(e) => camp('data_nasterii', e.target.value)}
            required
          />
        </label>
        <label>
          Sex
          <select value={date.sex} onChange={(e) => camp('sex', e.target.value as DateFormular['sex'])}>
            <option value="M">M</option>
            <option value="F">F</option>
          </select>
        </label>
        <label>
          Telefon
          <input value={date.telefon} onChange={(e) => camp('telefon', e.target.value)} maxLength={15} />
        </label>
        <label className="lat">
          Adresa
          <input value={date.adresa} onChange={(e) => camp('adresa', e.target.value)} maxLength={200} />
        </label>
        <label>
          Medic
          {/* doar administratorul muta un pacient la alt medic */}
          <select
            value={date.medic_id}
            onChange={(e) => camp('medic_id', e.target.value)}
            required
            disabled={utilizator?.rol !== 'ADMIN'}
          >
            <option value="">– alege –</option>
            {medici.data?.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nume} {m.prenume} ({m.specialitate})
              </option>
            ))}
          </select>
        </label>

        {salvare.error && <p className="eroare lat">{salvare.error.message}</p>}
        <div className="actiuni lat">
          <button disabled={salvare.isPending}>{salvare.isPending ? 'Se salvează…' : 'Salvează'}</button>
        </div>
      </form>
    </>
  )
}
