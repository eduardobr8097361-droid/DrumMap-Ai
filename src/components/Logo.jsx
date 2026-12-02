export function LogoMark({ className = 'h-10 w-10' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="DrumMap AI">
      <defs>
        <linearGradient id="drummap-amber" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe0a3" />
          <stop offset="55%" stopColor="#ffb224" />
          <stop offset="100%" stopColor="#e08c07" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="46" height="46" rx="13" fill="#0f1318" stroke="rgba(255,255,255,0.09)" />
      <circle cx="24" cy="24" r="14.5" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
      <circle cx="24" cy="24" r="14.5" fill="none" stroke="url(#drummap-amber)" strokeWidth="1.5" strokeDasharray="46 45" strokeLinecap="round" transform="rotate(-38 24 24)" />
      <g fill="url(#drummap-amber)">
        <rect x="15" y="20" width="2.6" height="8" rx="1.3" />
        <rect x="20.2" y="16" width="2.6" height="16" rx="1.3" />
        <rect x="25.4" y="18.5" width="2.6" height="11" rx="1.3" />
        <rect x="30.6" y="21.5" width="2.6" height="5" rx="1.3" />
      </g>
      <circle cx="36" cy="12" r="2.2" fill="#3ddc97" />
    </svg>
  )
}

export function Wordmark() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="font-display text-lg font-semibold tracking-tight text-mist-100 sm:text-xl">
        DrumMap
      </span>
      <span className="rounded-md border border-vu-500/40 bg-vu-500/12 px-1.5 py-0.5 font-mono text-[0.6rem] font-bold tracking-[0.2em] text-vu-300">
        AI
      </span>
    </div>
  )
}
