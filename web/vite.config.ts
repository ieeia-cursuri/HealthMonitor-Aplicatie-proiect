import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// In dezvoltare, Vite redirectioneaza cererile /api si /socket.io catre serverul NestJS.
// Astfel browserul vede o singura adresa si nu apar probleme de CORS.
const API = process.env.API_PROXY ?? 'http://localhost:3000'

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.WEB_PORT ?? 5173),
    proxy: {
      '/api': API,
      '/socket.io': { target: API, ws: true },
    },
  },
  // testele componentelor ruleaza intr-un browser simulat (jsdom)
  test: {
    environment: 'jsdom',
  },
})
