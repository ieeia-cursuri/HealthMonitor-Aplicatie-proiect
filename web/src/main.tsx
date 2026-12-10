import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import { AuthProvider } from './auth'
import './index.css'

// Cache-ul datelor cerute de la server, comun tuturor paginilor (lucrarea 10).
// O cerere esuata nu se repeta automat: erorile API (403, 404, 400) nu dispar la a doua incercare.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

// Punctul de pornire: aplicatia React se deseneaza in <div id="root"> din index.html.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
