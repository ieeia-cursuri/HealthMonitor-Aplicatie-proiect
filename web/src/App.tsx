import { Navigate, Route, Routes } from 'react-router'
import { NecesitaAutentificare } from './auth'
import Layout from './components/Layout'
import Alarme from './pages/Alarme'
import Login from './pages/Login'
import Monitor from './pages/Monitor'
import PacientDetaliu from './pages/PacientDetaliu'
import PacientForm from './pages/PacientForm'
import Pacienti from './pages/Pacienti'

// Rutele aplicatiei: /login este publica, restul cer autentificare si au cadrul comun (Layout).
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <NecesitaAutentificare>
            <Layout />
          </NecesitaAutentificare>
        }
      >
        <Route index element={<Navigate to="/pacienti" replace />} />
        <Route path="pacienti" element={<Pacienti />} />
        <Route path="pacienti/nou" element={<PacientForm />} />
        <Route path="pacienti/:id" element={<PacientDetaliu />} />
        <Route path="pacienti/:id/editare" element={<PacientForm />} />
        <Route path="alarme" element={<Alarme />} />
        <Route path="monitor" element={<Monitor />} />
      </Route>
      <Route path="*" element={<p className="pagina">Pagina nu exista.</p>} />
    </Routes>
  )
}
