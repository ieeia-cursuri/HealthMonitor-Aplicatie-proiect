// Comunicarea cu API-ul: tipurile datelor primite si functia api().

export type Rol = 'ADMIN' | 'MEDIC'
export type Stare = 'SUB_PRAG' | 'NORMAL' | 'PESTE_PRAG'

export interface Utilizator {
  id: number
  email: string
  rol: Rol
  medic_id: number | null
}

// Eroare HTTP, cu codul de stare si mesajul trimis de server.
export class EroareApi extends Error {
  readonly status: number
  constructor(status: number, mesaj: string) {
    super(mesaj)
    this.status = status
  }
}

const CHEIE_TOKEN = 'hm_token'

export const token = {
  citeste: () => localStorage.getItem(CHEIE_TOKEN),
  scrie: (t: string) => localStorage.setItem(CHEIE_TOKEN, t),
  sterge: () => localStorage.removeItem(CHEIE_TOKEN),
}

// Toate cererile trec pe aici: adauga token-ul si transforma erorile HTTP in exceptii.
export async function api<T>(cale: string, optiuni: RequestInit = {}): Promise<T> {
  const t = token.citeste()
  const r = await fetch(`/api${cale}`, {
    ...optiuni,
    headers: {
      'content-type': 'application/json',
      ...(t ? { authorization: `Bearer ${t}` } : {}),
      ...optiuni.headers,
    },
  })
  if (r.status === 401 && t) {
    token.sterge() // token expirat: inapoi la autentificare
    window.location.href = '/login'
  }
  if (!r.ok) {
    const corp = await r.json().catch(() => ({}))
    const mesaj = Array.isArray(corp.message) ? corp.message.join('; ') : corp.message
    throw new EroareApi(r.status, mesaj ?? r.statusText)
  }
  return r.status === 204 ? (undefined as T) : r.json()
}

// ---- datele pacientilor (lucrarea 10) ----

// o pagina dintr-o lista: GET /api/pacienti?cautare=&pagina=&pe_pagina=
export interface Pagina<T> {
  date: T[]
  total: number
  pagina: number
  pe_pagina: number
}

export interface Medic {
  id: number
  nume: string
  prenume: string
  specialitate: string
}

export interface Pacient {
  id: number
  cnp: string
  nume: string
  prenume: string
  data_nasterii: string // ISO: 1950-03-12T00:00:00.000Z
  sex: 'M' | 'F'
  telefon: string | null
  adresa: string | null
  medic_id: number
  medici?: Pick<Medic, 'nume' | 'prenume'> // inclus in lista si in fisa
}

// pragurile vin ca text: in baza sunt NUMERIC, iar Prisma le trimite ca Decimal
export interface Parametru {
  id: number
  cod: string
  denumire: string
  unitate: string
  prag_min: string
  prag_max: string
}

export interface Dispozitiv {
  id: number
  serie: string
  model: string
  activ: boolean
  dispozitiv_parametri: { parametri: Parametru }[]
}

export interface Consultatie {
  id: number
  data_consultatie: string
  diagnostic: string | null
  observatii: string | null
}

// fisa pacientului: GET /api/pacienti/:id
export interface Detaliu extends Pacient {
  medici: Medic
  dispozitive: Dispozitiv[]
  consultatii: Consultatie[]
}

// GET /api/pacienti/:id/ultimele-valori
export interface UltimaValoare {
  cod: string
  denumire: string
  unitate: string
  valoare: number
  masurat_la: string
  stare: Stare
}

// GET /api/pacienti/:id/statistici?zile=N
export interface StatisticaZi {
  zi: string // 2026-12-10, ziua din calendarul clinicii
  cod: string
  unitate: string
  nr_valori: number
  minim: number
  maxim: number
  medie: number
  nr_anormale: number
}

// Data nasterii este o zi calendaristica (in baza: tipul date), trimisa ca miezul noptii UTC.
// O afisam in UTC, altfel intr-un fus orar vestic ar aparea ziua anterioara.
export const dataNasterii = (iso: string) => new Date(iso).toLocaleDateString('ro-RO', { timeZone: 'UTC' })

// Momentul unei masurari, in ora locala: 10.12.2026, 17:30
export const momentRo = (iso: string) =>
  new Date(iso).toLocaleString('ro-RO', { dateStyle: 'short', timeStyle: 'short' })

// ---- grafice si alarme (lucrarea 11) ----

// un punct al seriei agregate: GET /api/pacienti/:id/serie?cod=&ore=&pas=
export interface PunctSerie {
  t: string // inceputul intervalului
  medie: number
  minim: number
  maxim: number
  n: number // cate masuratori are intervalul
}

// o alarma neconfirmata: GET /api/alarme
export interface Alarma {
  id: number
  tip: 'SUB_PRAG' | 'PESTE_PRAG'
  generata_la: string
  pacient_id: number
  pacient: string
  medic_id: number
  cod: string
  unitate: string
  valoare: number
  prag_min: number
  prag_max: number
  masurat_la: string
}

// ---- monitorizare in timp real (lucrarea 12) ----

// o masuratoare trimisa de server prin WebSocket (evenimentele "masurare" si "alarma")
export interface MasurareLive {
  id: number
  pacient_id: number
  medic_id: number
  cod: string
  unitate: string
  valoare: number
  masurat_la: string
  stare: Stare
  alarma: boolean // valoarea a generat o alarma
}
