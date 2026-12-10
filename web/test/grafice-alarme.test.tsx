// Testele lucrarii 11: graficul din fisa (ce serie se cere) si pagina de alarme (confirmarea).
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { autentificat, porneste, raspuns } from './ajutor'

const parametru = (id: number, cod: string, denumire: string, unitate: string, prag_min: string, prag_max: string) => ({
  parametri: { id, cod, denumire, unitate, prag_min, prag_max },
})

const DETALIU = {
  id: 1,
  cnp: '1500312226701',
  nume: 'Matei',
  prenume: 'Ion',
  data_nasterii: '1950-03-12T00:00:00.000Z',
  sex: 'M',
  telefon: null,
  adresa: null,
  medic_id: 1,
  medici: { id: 1, nume: 'Popescu', prenume: 'Andrei', specialitate: 'Cardiologie' },
  dispozitive: [
    {
      id: 1,
      serie: 'HM-CARD-0001',
      model: 'CardioBand 2',
      activ: true,
      dispozitiv_parametri: [
        parametru(1, 'HR', 'Puls', 'bpm', '60', '100'),
        parametru(4, 'SPO2', 'Saturatie oxigen', '%', '94', '100'),
      ],
    },
  ],
  consultatii: [],
}

const SERIE = [
  { t: '2026-12-10T14:00:00.000Z', medie: 78, minim: 70, maxim: 85, n: 15 },
  { t: '2026-12-10T14:15:00.000Z', medie: 82, minim: 75, maxim: 96, n: 15 },
]

const ALARMA = {
  id: 7,
  tip: 'PESTE_PRAG',
  generata_la: '2026-12-10T15:18:00.000Z',
  pacient_id: 1,
  pacient: 'Matei Ion',
  medic_id: 1,
  cod: 'HR',
  unitate: 'bpm',
  valoare: 131,
  prag_min: 60,
  prag_max: 100,
  masurat_la: '2026-12-10T15:17:00.000Z',
}

// serverul simulat: cheia este "METODA /cale" (fara query string)
function server(rute: Record<string, () => Response>) {
  const f = vi.fn(async (url: string, optiuni: RequestInit = {}) => {
    const cheie = `${optiuni.method ?? 'GET'} ${url.split('?')[0]}`
    return rute[cheie]?.() ?? raspuns(404, { message: `ruta lipsa in test: ${cheie}` })
  })
  vi.stubGlobal('fetch', f)
  return f
}

// adresele cererilor facute pana acum
const cereri = (f: ReturnType<typeof server>) => f.mock.calls.map(([url, o]) => `${o?.method ?? 'GET'} ${url}`)

beforeEach(() => {
  // jsdom nu are ResizeObserver, folosit de ResponsiveContainer din Recharts
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('graficul din fisa pacientului', () => {
  it('cere seria primului parametru pe 24 de ore; intervalul si parametrul schimba cererea', async () => {
    autentificat('MEDIC')
    const f = server({
      'GET /api/pacienti/1': () => raspuns(200, DETALIU),
      'GET /api/pacienti/1/ultimele-valori': () => raspuns(200, []),
      'GET /api/pacienti/1/statistici': () => raspuns(200, []),
      'GET /api/pacienti/1/serie': () => raspuns(200, SERIE),
    })
    porneste('/pacienti/1')
    expect(await screen.findByRole('heading', { name: 'Evoluție' })).toBeDefined()
    await waitFor(() => expect(cereri(f)).toContain('GET /api/pacienti/1/serie?cod=HR&ore=24&pas=15+minutes'))

    fireEvent.click(screen.getByRole('button', { name: '7 zile' }))
    await waitFor(() => expect(cereri(f)).toContain('GET /api/pacienti/1/serie?cod=HR&ore=168&pas=1+hour'))

    fireEvent.change(screen.getByLabelText('Parametrul'), { target: { value: 'SPO2' } })
    await waitFor(() => expect(cereri(f)).toContain('GET /api/pacienti/1/serie?cod=SPO2&ore=168&pas=1+hour'))
  })

  it('fara masuratori in interval: mesaj in locul graficului', async () => {
    autentificat('MEDIC')
    server({
      'GET /api/pacienti/1': () => raspuns(200, DETALIU),
      'GET /api/pacienti/1/ultimele-valori': () => raspuns(200, []),
      'GET /api/pacienti/1/statistici': () => raspuns(200, []),
      'GET /api/pacienti/1/serie': () => raspuns(200, []),
    })
    porneste('/pacienti/1')
    expect(await screen.findByText('Nu există măsurători în acest interval.')).toBeDefined()
  })
})

describe('pagina de alarme', () => {
  it('medicul confirma o alarma: PATCH, apoi lista se cere din nou', async () => {
    autentificat('MEDIC')
    let confirmata = false
    const f = server({
      'GET /api/alarme': () => raspuns(200, confirmata ? [] : [ALARMA]),
      'PATCH /api/alarme/7/confirma': () => {
        confirmata = true
        return raspuns(200, { id: 7, confirmata_la: '2026-12-10T15:20:00.000Z' })
      },
    })
    porneste('/alarme')
    expect(await screen.findByRole('link', { name: 'Matei Ion' })).toBeDefined()
    expect(screen.getByText('peste prag')).toBeDefined()
    expect(screen.getByText('60 – 100')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Confirmă' }))
    expect(await screen.findByText('Nu există alarme neconfirmate.')).toBeDefined()
    // (AuthProvider cere si /auth/profil la pornire; aici ne intereseaza doar alarmele)
    expect(cereri(f).filter((c) => c.includes('/alarme'))).toEqual([
      'GET /api/alarme',
      'PATCH /api/alarme/7/confirma',
      'GET /api/alarme',
    ])
  })

  it('administratorul vede alarmele, dar fara butonul de confirmare', async () => {
    autentificat('ADMIN')
    server({ 'GET /api/alarme': () => raspuns(200, [ALARMA]) })
    porneste('/alarme')
    expect(await screen.findByRole('link', { name: 'Matei Ion' })).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Confirmă' })).toBeNull()
  })

  it('alarma deja confirmata (409): mesajul serverului', async () => {
    autentificat('MEDIC')
    server({
      'GET /api/alarme': () => raspuns(200, [ALARMA]),
      'PATCH /api/alarme/7/confirma': () => raspuns(409, { message: 'Alarma 7 a fost deja confirmata' }),
    })
    porneste('/alarme')
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmă' }))
    expect(await screen.findByText('Alarma 7 a fost deja confirmata')).toBeDefined()
  })
})
