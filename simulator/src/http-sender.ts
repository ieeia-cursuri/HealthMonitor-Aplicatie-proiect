import { SensorValue } from './sensor-value.js';

// Trimite valorile catre API prin HTTP POST, cu cheia dispozitivului in antet.
export class HttpSender {
  private trimise = 0;
  private erori = 0;

  constructor(
    private readonly url: string,
    private readonly cheie: string,
  ) {}

  async trimite(v: SensorValue): Promise<void> {
    try {
      const r = await fetch(this.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-device-key': this.cheie },
        body: JSON.stringify(v),
      });
      if (!r.ok) {
        this.erori++;
        const corp = (await r.json().catch(() => ({}))) as { message?: string };
        console.error(`  ! ${r.status} ${corp.message ?? r.statusText}`);
        return;
      }
      this.trimise++;
      const m = (await r.json()) as { stare: string; alarma: boolean };
      if (m.alarma) console.log(`  ALARMA ${m.stare}: ${v}`);
    } catch (e) {
      // serverul nu raspunde: nu oprim simulatorul, doar raportam
      this.erori++;
      console.error(`  ! serverul nu raspunde (${(e as Error).message})`);
    }
  }

  get statistica() {
    return { trimise: this.trimise, erori: this.erori };
  }
}
