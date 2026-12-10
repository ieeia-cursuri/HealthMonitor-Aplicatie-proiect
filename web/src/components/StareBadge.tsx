import type { Stare } from '../api'

const TEXT: Record<Stare, string> = { NORMAL: 'normal', SUB_PRAG: 'sub prag', PESTE_PRAG: 'peste prag' }

// Eticheta colorata pentru starea unei valori masurate.
export default function StareBadge({ stare }: { stare: Stare }) {
  return <span className={`badge ${stare.toLowerCase()}`}>{TEXT[stare]}</span>
}
