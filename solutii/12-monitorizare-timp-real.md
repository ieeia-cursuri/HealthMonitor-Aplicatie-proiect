## B.12 Lucrarea 12 – Monitorizare în timp real

Gateway-ul (`api/src/live/live.gateway.ts`) și pagina de monitorizare (`web/src/pages/Monitor.tsx`) sunt cele din lecție.

**Doi medici, două browsere.** Folosiți două browsere sau o fereastră normală și una privată, ca token-urile din `localStorage` să fie separate. Rezultatul, cu simulatorul pornit:

| Utilizator | Ce vede |
|---|---|
| `andrei.popescu@clinica.ro` | doar pacienții 1 și 2 (dispozitivele `HM-CARD-0001`, `HM-CARD-0002`), 6 carduri |
| `maria.ionescu@clinica.ro` | doar pacientul 4 (`HM-THERM-001`, temperatura), 1 card |
| administratorul | toate cele 7 carduri |

Filtrarea se face pe server, prin camere, deci un medic nici nu primește datele celorlalți. Același lucru îl verifică testul e2e „medicul primeste doar masuratorile pacientilor lui”.

**Bannerul de alarmă**, vizibil pe orice pagină. Este o componentă cu propria conexiune, pusă în `Layout`, sub bara de navigare (`<BannerAlarme />`). Conexiunea există cât timp utilizatorul este autentificat și se închide la ieșire. `web/src/components/BannerAlarme.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { io } from 'socket.io-client'
import { token, type MasurareLive } from '../api'

// Banner afisat pe orice pagina cand serverul anunta o alarma (evenimentul "alarma").
// Componenta este pusa in Layout, deci conexiunea exista cat timp utilizatorul este autentificat.
export default function BannerAlarme() {
  const [alarme, setAlarme] = useState<MasurareLive[]>([])

  useEffect(() => {
    const socket = io('/live', { auth: { token: token.citeste() } })
    socket.on('alarma', (m: MasurareLive) => setAlarme((a) => [m, ...a].slice(0, 3)))
    return () => {
      socket.disconnect()
    }
  }, [])

  if (alarme.length === 0) return null
  const m = alarme[0]
  return (
    <div className="banner-alarma" role="alert">
      <strong>ALARMĂ</strong> pacient {m.pacient_id}: {m.cod} = {m.valoare} {m.unitate} (
      {m.stare === 'PESTE_PRAG' ? 'peste prag' : 'sub prag'}, {new Date(m.masurat_la).toLocaleTimeString('ro-RO')})
      {alarme.length > 1 && <span> · încă {alarme.length - 1}</span>}
      <Link to={`/pacienti/${m.pacient_id}`} onClick={() => setAlarme([])}>
        Fișa pacientului
      </Link>
      <button className="secundar" onClick={() => setAlarme([])}>
        Închide
      </button>
    </div>
  )
}
```

În `Layout.tsx`, imediat după `</header>`: `<BannerAlarme />`. Stilul, în `index.css`:

```css
.banner-alarma {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  background: var(--rosu-fundal);
  color: var(--rosu);
  border-bottom: 2px solid var(--rosu);
  padding: 0.6rem 1.5rem;
}

.banner-alarma a {
  margin-left: auto;
  font-weight: 600;
}
```

O valoare anormală trimisă de un dispozitiv, de exemplu `SPO2 = 88` de la `HM-CARD-0001`, face să apară bannerul pe pagina pe care se află medicul, aici lista pacienților:

![Bannerul de alarmă pe pagina Pacienți (medicul Andrei Popescu)](../docs/img/sol-banner.png)

*Figura B.2: Bannerul de alarmă*

**Întârzierea.** Simulatorul pune în fiecare valoare momentul măsurării (`moment`, din ceasul lui), iar serverul îl păstrează în `masurat_la`. La primire, pagina de monitorizare calculează diferența față de ceasul browserului:

```tsx
socket.on('masurare', (m: MasurareLive) => {
  setUltimele((u) => ({ ...u, [`${m.pacient_id}-${m.cod}`]: m }))
  // intarzierea: de la momentul masurarii (ceasul simulatorului) pana la primire
  const intarziere = Date.now() - new Date(m.masurat_la).getTime()
  setJurnal((j) => [{ ...m, intarziere }, ...j].slice(0, 15))
})
```

Tipul jurnalului devine `(MasurareLive & { intarziere: number })[]`, iar fiecare rând afișează `{m.intarziere} ms`. Măsurat cu simulatorul și serverul pe același calculator (39 de valori în 12 secunde): minim 12 ms, mediana 26 ms, maxim 40 ms. Valorile includ:

- trimiterea HTTP de la simulator;
- validarea și procedura stocată;
- trigger-ul de alarmă;
- citirea măsurătorii complete;
- trimiterea prin WebSocket.

Măsurătoarea are sens doar dacă ceasurile simulatorului și ale browserului sunt sincronizate (NTP). Pe calculatoare diferite, o diferență de ceas apare direct în rezultat, uneori chiar ca întârziere negativă.
