// Functii comune testelor interfetei.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '../src/App'
import { AuthProvider } from '../src/auth'

// un raspuns HTTP simulat, cu corp JSON
export const raspuns = (status: number, corp: unknown) =>
  new Response(JSON.stringify(corp), { status, headers: { 'content-type': 'application/json' } })

// aplicatia completa, pornita la adresa data, cu un cache nou la fiecare test
export const porneste = (adresa: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[adresa]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )

// un utilizator deja autentificat (ca dupa login): token + utilizator in localStorage
export function autentificat(rol: 'ADMIN' | 'MEDIC') {
  localStorage.setItem('hm_token', 'token-test')
  localStorage.setItem(
    'hm_utilizator',
    JSON.stringify({ id: 1, email: `${rol.toLowerCase()}@clinica.ro`, rol, medic_id: rol === 'MEDIC' ? 1 : null }),
  )
}
