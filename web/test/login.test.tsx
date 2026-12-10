// Testele interfetei (lucrarea 9): componentele ruleaza intr-un browser simulat (jsdom),
// iar functia fetch este inlocuita cu una simulata, deci nu e nevoie de server.
import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, EroareApi, token } from '../src/api'
import { porneste, raspuns } from './ajutor'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('api()', () => {
  it('adauga token-ul in antetul Authorization', async () => {
    const f = vi.fn(async () => raspuns(200, [{ id: 1 }]))
    vi.stubGlobal('fetch', f)
    token.scrie('abc')
    await api('/pacienti')
    const [url, optiuni] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/pacienti')
    expect(optiuni.headers).toMatchObject({ authorization: 'Bearer abc' })
  })

  it('transforma o eroare HTTP in EroareApi, cu mesajul serverului', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => raspuns(400, { message: ['cnp invalid', 'sex invalid'] })))
    const e = await api('/pacienti').catch((x) => x)
    expect(e).toBeInstanceOf(EroareApi)
    expect(e).toMatchObject({ status: 400, message: 'cnp invalid; sex invalid' })
  })
})

describe('autentificarea', () => {
  it('fara autentificare, orice pagina duce la /login', () => {
    porneste('/alarme')
    expect(screen.getByRole('button', { name: 'Autentificare' })).toBeDefined()
  })

  it('parola gresita: mesajul serverului apare in pagina', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => raspuns(401, { message: 'Email sau parola incorecta' })))
    porneste('/login')
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@clinica.ro' } })
    fireEvent.change(screen.getByLabelText('Parola'), { target: { value: 'gresita' } })
    fireEvent.click(screen.getByRole('button', { name: 'Autentificare' }))
    expect(await screen.findByText('Email sau parola incorecta')).toBeDefined()
    expect(token.citeste()).toBeNull()
  })

  it('autentificat: bara de navigare cu utilizatorul si pagina pacientilor', async () => {
    const utilizator = { id: 1, email: 'admin@clinica.ro', rol: 'ADMIN', medic_id: null }
    // serverul simulat: autentificarea, apoi lista (goala) de pacienti
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url === '/api/auth/login'
          ? raspuns(200, { access_token: 'xyz', utilizator })
          : raspuns(200, { date: [], total: 0, pagina: 1, pe_pagina: 10 }),
      ),
    )
    porneste('/login')
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@clinica.ro' } })
    fireEvent.change(screen.getByLabelText('Parola'), { target: { value: 'parola123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Autentificare' }))
    expect(await screen.findByText('admin@clinica.ro (ADMIN)')).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Pacienți' })).toBeDefined()
    expect(token.citeste()).toBe('xyz')

    fireEvent.click(screen.getByRole('button', { name: 'Ieșire' }))
    expect(await screen.findByRole('button', { name: 'Autentificare' })).toBeDefined()
    expect(token.citeste()).toBeNull()
  })
})
