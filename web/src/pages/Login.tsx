import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useAuth } from '../auth'

export default function Login() {
  const { utilizator, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [parola, setParola] = useState('')
  const [eroare, setEroare] = useState<string | null>(null)
  const [trimite, setTrimite] = useState(false)

  if (utilizator) return <Navigate to="/pacienti" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault() // formularul nu reincarca pagina
    setEroare(null)
    setTrimite(true)
    try {
      await login(email, parola)
      navigate('/pacienti')
    } catch (err) {
      setEroare((err as Error).message)
    } finally {
      setTrimite(false)
    }
  }

  return (
    <div className="login">
      <form className="card" onSubmit={onSubmit}>
        <h1>HealthMonitor</h1>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label>
          Parola
          <input type="password" value={parola} onChange={(e) => setParola(e.target.value)} required />
        </label>
        {eroare && <p className="eroare">{eroare}</p>}
        <button disabled={trimite}>{trimite ? 'Se verifică…' : 'Autentificare'}</button>
      </form>
    </div>
  )
}
