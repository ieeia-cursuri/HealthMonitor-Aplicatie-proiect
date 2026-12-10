// Testele paginilor de pacienti (lucrarea 10): lista, fisa si formularul,
// cu un server simulat care raspunde dupa metoda si adresa cererii.
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { autentificat, porneste, raspuns } from './ajutor'

const PACIENT = {
  id: 1,
  cnp: '1500312226701',
  nume: 'Matei',
  prenume: 'Ion',
  data_nasterii: '1950-03-12T00:00:00.000Z',
  sex: 'M',
  telefon: '0730111222',
  adresa: 'Iasi, str. Pacurari 10',
  medic_id: 1,
  medici: { nume: 'Popescu', prenume: 'Andrei' },
}

const DETALIU = {
  ...PACIENT,
  medici: { id: 1, nume: 'Popescu', prenume: 'Andrei', specialitate: 'Cardiologie' },
  dispozitive: [
    {
      id: 1,
      serie: 'HM-CARD-0001',
      model: 'CardioBand 2',
      activ: true,
      dispozitiv_parametri: [{ parametri: { id: 1, cod: 'HR', denumire: 'Puls', unitate: 'bpm' } }],
    },
  ],
  consultatii: [],
}

const MEDICI = [
  { id: 2, nume: 'Ionescu', prenume: 'Maria', specialitate: 'Cardiologie' },
  { id: 1, nume: 'Popescu', prenume: 'Andrei', specialitate: 'Cardiologie' },
]

// serverul simulat: cheia este "METODA /cale" (fara query string)
function server(rute: Record<string, () => Response>) {
  const f = vi.fn(async (url: string, optiuni: RequestInit = {}) => {
    const cheie = `${optiuni.method ?? 'GET'} ${url.split('?')[0]}`
    return rute[cheie]?.() ?? raspuns(404, { message: `ruta lipsa in test: ${cheie}` })
  })
  vi.stubGlobal('fetch', f)
  return f
}

// corpul JSON al cererii cu metoda data
const corpCerere = (f: ReturnType<typeof server>, metoda: string) => {
  const apel = f.mock.calls.find(([, o]) => o?.method === metoda)
  return JSON.parse(String(apel?.[1]?.body))
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('lista pacientilor', () => {
  it('afiseaza pacientii si numarul total; administratorul vede butonul "Pacient nou"', async () => {
    autentificat('ADMIN')
    server({ 'GET /api/pacienti': () => raspuns(200, { date: [PACIENT], total: 12, pagina: 1, pe_pagina: 10 }) })
    porneste('/pacienti')
    expect(await screen.findByRole('link', { name: 'Matei Ion' })).toBeDefined()
    expect(screen.getByText('12.03.1950')).toBeDefined()
    expect(screen.getByText('Pagina 1 din 2 (12 pacienți)')).toBeDefined()
    expect(screen.getByRole('link', { name: '+ Pacient nou' })).toBeDefined()
  })

  it('cautarea cere pagina 1 cu textul cautat; medicul nu vede butonul "Pacient nou"', async () => {
    autentificat('MEDIC')
    const f = server({ 'GET /api/pacienti': () => raspuns(200, { date: [], total: 0, pagina: 1, pe_pagina: 10 }) })
    porneste('/pacienti')
    fireEvent.change(await screen.findByPlaceholderText('Caută după nume sau CNP…'), { target: { value: 'pop' } })
    expect(await screen.findByText('Niciun pacient găsit.')).toBeDefined()
    expect(f.mock.calls.map(([url]) => url)).toContain('/api/pacienti?cautare=pop&pagina=1&pe_pagina=10')
    expect(screen.queryByRole('link', { name: '+ Pacient nou' })).toBeNull()
  })
})

describe('fisa pacientului', () => {
  it('afiseaza datele, ultimele valori cu starea lor si statisticile', async () => {
    autentificat('MEDIC')
    server({
      'GET /api/pacienti/1': () => raspuns(200, DETALIU),
      'GET /api/pacienti/1/ultimele-valori': () =>
        raspuns(200, [
          { cod: 'HR', denumire: 'Puls', unitate: 'bpm', valoare: 128, masurat_la: '2026-12-10T15:30:00Z', stare: 'PESTE_PRAG' },
        ]),
      'GET /api/pacienti/1/statistici': () =>
        raspuns(200, [
          { zi: '2026-12-10', cod: 'HR', unitate: 'bpm', nr_valori: 207, minim: 52, maxim: 145, medie: 84.49, nr_anormale: 19 },
        ]),
    })
    porneste('/pacienti/1')
    expect(await screen.findByRole('heading', { name: 'Matei Ion' })).toBeDefined()
    expect(screen.getByText('HM-CARD-0001')).toBeDefined()
    expect(await screen.findByText('peste prag')).toBeDefined()
    expect(await screen.findByText('10.12.2026')).toBeDefined()
    expect(screen.getByText('207')).toBeDefined()
  })

  it('pacientul altui medic: mesajul serverului (403)', async () => {
    autentificat('MEDIC')
    server({ 'GET /api/pacienti/3': () => raspuns(403, { message: 'Pacientul nu este in grija dumneavoastra' }) })
    porneste('/pacienti/3')
    expect(await screen.findByText('Pacientul nu este in grija dumneavoastra')).toBeDefined()
  })
})

describe('formularul de pacient', () => {
  // completeaza campurile formularului dupa eticheta lor
  const completeaza = (valori: Record<string, string>) => {
    for (const [eticheta, valoare] of Object.entries(valori)) {
      fireEvent.change(screen.getByLabelText(eticheta), { target: { value: valoare } })
    }
  }

  it('creare: trimite POST fara campurile optionale goale, apoi deschide fisa', async () => {
    autentificat('ADMIN')
    const f = server({
      'GET /api/medici': () => raspuns(200, MEDICI),
      'POST /api/pacienti': () => raspuns(201, { ...PACIENT, id: 11 }),
      'GET /api/pacienti/11': () => raspuns(200, { ...DETALIU, id: 11 }),
      'GET /api/pacienti/11/ultimele-valori': () => raspuns(200, []),
      'GET /api/pacienti/11/statistici': () => raspuns(200, []),
    })
    porneste('/pacienti/nou')
    await screen.findByRole('option', { name: 'Popescu Andrei (Cardiologie)' })
    completeaza({
      CNP: '1500312226701',
      Nume: 'Matei',
      Prenume: 'Ion',
      'Data nașterii': '1950-03-12',
      Medic: '1',
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvează' }))
    expect(await screen.findByRole('heading', { name: 'Matei Ion' })).toBeDefined()
    expect(corpCerere(f, 'POST')).toEqual({
      cnp: '1500312226701',
      nume: 'Matei',
      prenume: 'Ion',
      data_nasterii: '1950-03-12',
      sex: 'M',
      medic_id: 1,
    })
  })

  it('creare: eroarea serverului (CNP existent) apare sub formular', async () => {
    autentificat('ADMIN')
    server({
      'GET /api/medici': () => raspuns(200, MEDICI),
      'POST /api/pacienti': () => raspuns(409, { message: 'Exista deja o inregistrare cu aceasta valoare unica' }),
    })
    porneste('/pacienti/nou')
    await screen.findByRole('option', { name: 'Popescu Andrei (Cardiologie)' })
    completeaza({ CNP: '1500312226701', Nume: 'X', Prenume: 'Y', 'Data nașterii': '1990-01-01', Medic: '1' })
    fireEvent.click(screen.getByRole('button', { name: 'Salvează' }))
    expect(await screen.findByText('Exista deja o inregistrare cu aceasta valoare unica')).toBeDefined()
  })

  it('editare: campurile vin completate, iar salvarea trimite PATCH', async () => {
    autentificat('MEDIC')
    const f = server({
      'GET /api/pacienti/1': () => raspuns(200, DETALIU),
      'GET /api/medici': () => raspuns(200, MEDICI),
      'PATCH /api/pacienti/1': () => raspuns(200, { ...PACIENT, telefon: '0700000000' }),
      'GET /api/pacienti/1/ultimele-valori': () => raspuns(200, []),
      'GET /api/pacienti/1/statistici': () => raspuns(200, []),
    })
    porneste('/pacienti/1/editare')
    const telefon = await screen.findByLabelText('Telefon')
    expect((telefon as HTMLInputElement).value).toBe('0730111222')
    expect((screen.getByLabelText('Data nașterii') as HTMLInputElement).value).toBe('1950-03-12')
    // medicul nu poate muta pacientul la alt medic
    expect((screen.getByLabelText('Medic') as HTMLSelectElement).disabled).toBe(true)
    completeaza({ Telefon: '0700000000' })
    fireEvent.click(screen.getByRole('button', { name: 'Salvează' }))
    expect(await screen.findByRole('heading', { name: 'Matei Ion' })).toBeDefined()
    expect(corpCerere(f, 'PATCH')).toMatchObject({ telefon: '0700000000', medic_id: 1 })
    expect(screen.queryByText('Editare pacient')).toBeNull()
  })
})
