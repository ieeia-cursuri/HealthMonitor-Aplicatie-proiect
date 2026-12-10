import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { token, type MasurareLive } from '../api'
import StareBadge from '../components/StareBadge'

const oraRo = (t: string) => new Date(t).toLocaleTimeString('ro-RO')

// Monitorizare in timp real: serverul "impinge" fiecare masuratoare noua prin WebSocket.
export default function Monitor() {
  const [conectat, setConectat] = useState(false)
  const [ultimele, setUltimele] = useState<Record<string, MasurareLive>>({}) // cheia: pacient-parametru
  const [jurnal, setJurnal] = useState<MasurareLive[]>([])

  useEffect(() => {
    // conexiunea la spatiul de nume /live, cu token-ul JWT (serverul alege camera dupa el)
    const socket = io('/live', { auth: { token: token.citeste() } })
    socket.on('connect', () => setConectat(true))
    socket.on('disconnect', () => setConectat(false))
    socket.on('masurare', (m: MasurareLive) => {
      setUltimele((u) => ({ ...u, [`${m.pacient_id}-${m.cod}`]: m }))
      setJurnal((j) => [m, ...j].slice(0, 15))
    })
    return () => {
      socket.disconnect() // la parasirea paginii inchidem conexiunea
    }
  }, [])

  const carduri = Object.values(ultimele).sort((a, b) => a.pacient_id - b.pacient_id || a.cod.localeCompare(b.cod))

  return (
    <>
      <div className="titlu">
        <h1>Monitorizare live</h1>
        <span className={`badge ${conectat ? 'normal' : 'peste_prag'}`}>{conectat ? 'conectat' : 'deconectat'}</span>
      </div>
      {carduri.length === 0 && <p className="gol">Așteptăm valori de la dispozitive… (porniți simulatorul)</p>}
      <div className="carduri">
        {carduri.map((m) => (
          <div key={`${m.pacient_id}-${m.cod}`} className={`card valoare ${m.stare.toLowerCase()}`}>
            <div className="eticheta">
              Pacient {m.pacient_id} · {m.cod}
            </div>
            <div className="numar">
              {m.valoare} <small>{m.unitate}</small>
            </div>
            <StareBadge stare={m.stare} />
            <div className="moment">{oraRo(m.masurat_la)}</div>
          </div>
        ))}
      </div>
      <div className="card">
        <h2>Ultimele valori primite</h2>
        <ul className="jurnal">
          {jurnal.map((m) => (
            <li key={m.id} className={m.alarma ? 'atentie' : ''}>
              {oraRo(m.masurat_la)} · pacient {m.pacient_id} · {m.cod} = {m.valoare} {m.unitate}
              {m.alarma && ' · ALARMĂ'}
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
