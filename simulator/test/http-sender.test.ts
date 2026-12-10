// Testele trimiterii prin HTTP (lucrarea 6). Functia fetch este inlocuita cu una
// simulata (vi.stubGlobal), deci testele nu au nevoie de server.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpSender } from '../src/http-sender.js';
import { SensorType } from '../src/sensor-type.js';
import { SensorValue } from '../src/sensor-value.js';

const v = new SensorValue('HM-CARD-0001', SensorType.HeartRate, 131, new Date('2026-12-01T08:00:00Z'));

// raspunsul simulat al serverului
const raspuns = (status: number, corp: object) =>
  new Response(JSON.stringify(corp), { status, headers: { 'content-type': 'application/json' } });

describe('HttpSender', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('trimite POST cu cheia in antet si corpul asteptat de API', async () => {
    const fetchSimulat = vi.fn(async () => raspuns(201, { stare: 'PESTE_PRAG', alarma: true }));
    vi.stubGlobal('fetch', fetchSimulat);
    vi.spyOn(console, 'log').mockImplementation(() => {});

    const s = new HttpSender('http://server/api/masuratori', 'cheie-test');
    await s.trimite(v);

    expect(fetchSimulat).toHaveBeenCalledOnce();
    const [url, optiuni] = fetchSimulat.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://server/api/masuratori');
    expect(optiuni.method).toBe('POST');
    expect(optiuni.headers).toMatchObject({ 'x-device-key': 'cheie-test' });
    expect(JSON.parse(optiuni.body as string)).toEqual({
      serie: 'HM-CARD-0001', cod: 'HR', valoare: 131, moment: '2026-12-01T08:00:00.000Z',
    });
    expect(s.statistica).toEqual({ trimise: 1, erori: 0 });
  });

  it('un raspuns de eroare (400) este numarat, nu opreste simulatorul', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => raspuns(400, { message: 'Dispozitiv necunoscut: X' })));
    const eroare = vi.spyOn(console, 'error').mockImplementation(() => {});

    const s = new HttpSender('http://server/api/masuratori', 'cheie-test');
    await s.trimite(v);

    expect(s.statistica).toEqual({ trimise: 0, erori: 1 });
    expect(eroare).toHaveBeenCalledWith('  ! 400 Dispozitiv necunoscut: X');
  });

  it('serverul oprit: eroarea de retea este prinsa si numarata', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const s = new HttpSender('http://server/api/masuratori', 'cheie-test');
    await expect(s.trimite(v)).resolves.toBeUndefined();
    expect(s.statistica).toEqual({ trimise: 0, erori: 1 });
  });
});
