import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { api, dataNasterii, type Pacient, type Pagina } from '../api'
import { useAuth } from '../auth'

const PE_PAGINA = 10

// Lista pacientilor, cu cautare si paginare. Medicul primeste de la server doar pacientii lui.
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

  return (
    <>
      <div className="titlu">
        <h1>Pacienți</h1>
        <input
          type="search"
          placeholder="Caută după nume sau CNP…"
          value={cautare}
          onChange={(e) => {
            setCautare(e.target.value)
            setPagina(1)
          }}
        />
        {utilizator?.rol === 'ADMIN' && (
          <Link className="buton" to="/pacienti/nou">
            + Pacient nou
          </Link>
        )}
      </div>

      {error && <p className="eroare">{error.message}</p>}
      {isPending ? (
        <p className="gol">Se încarcă…</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Nume</th>
              <th>CNP</th>
              <th>Data nașterii</th>
              <th>Medic</th>
              <th>Telefon</th>
            </tr>
          </thead>
          <tbody>
            {data?.date.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link to={`/pacienti/${p.id}`}>
                    {p.nume} {p.prenume}
                  </Link>
                </td>
                <td>{p.cnp}</td>
                <td>{dataNasterii(p.data_nasterii)}</td>
                <td>
                  {p.medici?.nume} {p.medici?.prenume}
                </td>
                <td>{p.telefon ?? '–'}</td>
              </tr>
            ))}
            {data?.date.length === 0 && (
              <tr>
                <td colSpan={5} className="gol">
                  Niciun pacient găsit.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      <div className="paginare">
        <button className="secundar" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>
          ‹ Înapoi
        </button>
        <span>
          Pagina {pagina} din {nrPagini} ({data?.total ?? 0} pacienți)
        </span>
        <button className="secundar" disabled={pagina >= nrPagini} onClick={() => setPagina(pagina + 1)}>
          Înainte ›
        </button>
      </div>
    </>
  )
}
