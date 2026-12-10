// Testele lucrarii 12: pagina de monitorizare, cu un socket simulat in locul serverului.
import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { autentificat, porneste, raspuns } from './ajutor'

// socket-ul simulat: pastreaza handler-ele inregistrate cu on(), ca testul sa poata "trimite" evenimente
const socket = vi.hoisted(() => {
  const handlere = new Map<string, (date?: unknown) => void>()
  return {
    handlere,
    on: (eveniment: string, h: (date?: unknown) => void) => handlere.set(eveniment, h),
    disconnect: () => {},
    emite: (eveniment: string, date?: unknown) => handlere.get(eveniment)?.(date),
  }
})
const io = vi.hoisted(() => vi.fn())
vi.mock('socket.io-client', () => ({ io }))

const masurare = (id: number, valoare: number, stare: string, alarma = false) => ({
  id,
  pacient_id: 1,
  medic_id: 1,
  cod: 'HR',
  unitate: 'bpm',
  valoare,
  masurat_la: '2026-12-10T15:30:00.000Z',
  stare,
  alarma,
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  socket.handlere.clear()
  io.mockReset()
})

describe('monitorizare live', () => {
  it('se conecteaza la /live cu token-ul si afiseaza valorile primite', async () => {
    autentificat('MEDIC')
    // dupa parasirea paginii se incarca lista (goala) de pacienti
    vi.stubGlobal('fetch', vi.fn(async () => raspuns(200, { date: [], total: 0, pagina: 1, pe_pagina: 10 })))
    const deconectari = vi.spyOn(socket, 'disconnect')
    io.mockReturnValue(socket)
    porneste('/monitor')

    expect(io).toHaveBeenCalledWith('/live', { auth: { token: 'token-test' } })
    expect(screen.getByText('deconectat')).toBeDefined()
    act(() => socket.emite('connect'))
    expect(screen.getByText('conectat')).toBeDefined()

    act(() => socket.emite('masurare', masurare(1, 78, 'NORMAL')))
    expect(screen.getByText('Pacient 1 · HR')).toBeDefined()
    expect(screen.getByText('78')).toBeDefined()

    // o valoare noua pentru acelasi pacient si parametru inlocuieste cardul; jurnalul le pastreaza pe amandoua
    act(() => socket.emite('masurare', masurare(2, 150, 'PESTE_PRAG', true)))
    expect(screen.getAllByText('Pacient 1 · HR')).toHaveLength(1)
    expect(screen.getByText('peste prag')).toBeDefined()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText(/HR = 150 bpm · ALARMĂ/)).toBeDefined()

    // la parasirea paginii, conexiunea se inchide
    fireEvent.click(screen.getByRole('link', { name: 'Pacienți' }))
    expect(deconectari).toHaveBeenCalled()
  })
})
