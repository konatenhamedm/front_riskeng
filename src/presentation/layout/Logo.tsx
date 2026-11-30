import { cn } from '@/lib/utils'

/** Marque RISE’ING : bouclier (protection) + soleil levant (« rise »), sur tuile nuit #0B3A53. */
const RAYS = [
  'M22.55 29.48L18.14 27.13L16.73 29.78L21.14 32.13Z',
  'M27.36 25.57L24.79 21.28L22.22 22.83L24.79 27.12Z',
  'M33.50 24.70L33.50 19.70L30.50 19.70L30.50 24.70Z',
  'M39.21 27.12L41.78 22.83L39.21 21.28L36.64 25.57Z',
  'M42.86 32.13L47.27 29.78L45.86 27.13L41.45 29.48Z',
]

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('size-9', className)} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#0B3A53" />
      <path d="M32 9 14.5 15.5v14.2c0 11.6 7.4 21.3 17.5 24.3 10.1-3 17.5-12.7 17.5-24.3V15.5L32 9Z" fill="#fff" />
      <path d="M24.2 36.2a7.8 7.8 0 0 1 15.6 0Z" fill="#F28C28" />
      {RAYS.map((d, i) => <path key={i} d={d} fill="#F28C28" stroke="#F28C28" strokeWidth="1" strokeLinejoin="round" />)}
      <rect x="19.5" y="37.6" width="25" height="2.8" rx="1.4" fill="#0B3A53" />
      <rect x="25" y="43.4" width="14" height="2.4" rx="1.2" fill="#0B3A53" fillOpacity=".3" />
    </svg>
  )
}

export function Logo({ compact, light }: { compact?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark />
      {!compact && (
        <span className={cn('text-lg font-semibold tracking-tight', light ? 'text-white' : 'text-fg')}>
          RISE<span className={light ? 'text-[#f28c28]' : 'text-brand'}>’ING</span>
        </span>
      )}
    </div>
  )
}
