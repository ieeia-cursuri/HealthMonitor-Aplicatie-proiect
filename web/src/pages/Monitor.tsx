import StareBadge from '../components/StareBadge'

// Monitorizarea in timp real (lucrarea 12).
export default function Monitor() {
  return (
    <>
      <h1>Monitorizare live</h1>
      <p className="gol">Valorile în timp real apar în lucrarea 12. Fiecare valoare va avea o etichetă:</p>
      <p>
        <StareBadge stare="SUB_PRAG" /> <StareBadge stare="NORMAL" /> <StareBadge stare="PESTE_PRAG" />
      </p>
    </>
  )
}
