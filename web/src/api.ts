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
