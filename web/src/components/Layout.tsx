import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../auth'

// Cadrul comun al paginilor: bara de navigare + continutul paginii curente (Outlet).
export default function Layout() {
  const { utilizator, logout } = useAuth()
  return (
    <>
      <header className="bara">
        <span className="logo">HealthMonitor</span>
        <nav>
          <NavLink to="/pacienti">Pacienți</NavLink>
          <NavLink to="/alarme">Alarme</NavLink>
          <NavLink to="/monitor">Monitorizare live</NavLink>
        </nav>
        <span className="utilizator">
          {utilizator?.email} ({utilizator?.rol})
          <button className="secundar" onClick={logout}>
            Ieșire
          </button>
        </span>
      </header>
      <main className="pagina">
        <Outlet />
      </main>
    </>
  )
}
