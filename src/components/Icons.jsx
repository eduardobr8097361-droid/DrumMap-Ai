const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
  'aria-hidden': 'true',
}

export function PlayIcon({ className = 'h-6 w-6' }) {
  return (
    <svg {...base} className={className} fill="currentColor" stroke="none">
      <path d="M8.2 5.6c0-.9 1-1.5 1.8-1L18 10.1c.8.5.8 1.6 0 2.1l-8 5.5c-.8.5-1.8-.1-1.8-1V5.6Z" />
    </svg>
  )
}

export function PauseIcon({ className = 'h-6 w-6' }) {
  return (
    <svg {...base} className={className} fill="currentColor" stroke="none">
      <rect x="6.5" y="5" width="4" height="14" rx="1.2" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.2" />
    </svg>
  )
}

export function RewindIcon({ className = 'h-5 w-5' }) {
  return (
    <svg {...base} className={className}>
      <path d="M4 5v14" />
      <path d="M20 6.5v11L9 12l11-5.5Z" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function BackIcon({ className = 'h-5 w-5' }) {
  return (
    <svg {...base} className={className}>
      <path d="M11 6 5 12l6 6" />
      <path d="M19 6l-6 6 6 6" />
    </svg>
  )
}

export function ForwardIcon({ className = 'h-5 w-5' }) {
  return (
    <svg {...base} className={className}>
      <path d="M13 6l6 6-6 6" />
      <path d="M5 6l6 6-6 6" />
    </svg>
  )
}

export function LoopIcon({ className = 'h-5 w-5' }) {
  return (
    <svg {...base} className={className}>
      <path d="M17 3.5 20.5 7 17 10.5" />
      <path d="M20.5 7H8a4.5 4.5 0 0 0-4.5 4.5v.5" />
      <path d="M7 20.5 3.5 17 7 13.5" />
      <path d="M3.5 17H16a4.5 4.5 0 0 0 4.5-4.5V12" />
    </svg>
  )
}

export function PlusIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export function MinusIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <path d="M5 12h14" />
    </svg>
  )
}

export function FitIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <path d="M9 4H4v5M15 4h5v5M15 20h5v-5M9 20H4v-5" />
    </svg>
  )
}

export function UploadIcon({ className = 'h-6 w-6' }) {
  return (
    <svg {...base} className={className}>
      <path d="M12 16V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
    </svg>
  )
}

export function CrosshairIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function CloseIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

export function RefreshIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <path d="M20 11a8 8 0 1 0-2.3 6.3" />
      <path d="M20 4v7h-7" />
    </svg>
  )
}

export function FileIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
      <path d="M14 3v5h5" />
      <path d="M9 15c1.5-2.5 3-2.5 4.5 0" />
    </svg>
  )
}

export function GaugeIcon({ className = 'h-5 w-5' }) {
  return (
    <svg {...base} className={className}>
      <path d="M4 17a8 8 0 1 1 16 0" />
      <path d="m12 13 3.5-3.5" />
      <circle cx="12" cy="14" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function SparkIcon({ className = 'h-5 w-5' }) {
  return (
    <svg {...base} className={className}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      <path d="M12 7.5c.9 2 1.6 2.7 3.5 3.5-1.9.8-2.6 1.5-3.5 3.5-.9-2-1.6-2.7-3.5-3.5 1.9-.8 2.6-1.5 3.5-3.5Z" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function TrashIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <path d="M4 7h16" />
      <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
      <path d="M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7" />
      <path d="M10 11v5M14 11v5" />
    </svg>
  )
}

export function DownloadIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <path d="M12 4v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M4.5 19h15" />
    </svg>
  )
}

export function KeyIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <circle cx="8.2" cy="15.8" r="3.2" />
      <path d="m10.5 13.5 7.8-7.8M15 8.8l2.2 2.2M17.2 6.6l2.2 2.2" />
    </svg>
  )
}

export function EyeIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <path d="M2.5 12s3.2-5 9.5-5 9.5 5 9.5 5-3.2 5-9.5 5-9.5-5-9.5-5Z" />
      <circle cx="12" cy="12" r="2.2" />
    </svg>
  )
}

export function EyeOffIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <path d="m3 3 18 18M10.6 6.9C11 6.8 11.5 6.8 12 6.8c6.3 0 9.5 5.2 9.5 5.2a17 17 0 0 1-3 3.4M6.7 6.8C4 8.2 2.5 12 2.5 12s3.2 5.2 9.5 5.2c1 0 1.9-.2 2.7-.4" />
      <path d="M9.8 9.8a3 3 0 0 0 4.4 4.4" />
    </svg>
  )
}

export function SettingsIcon({ className = 'h-4 w-4' }) {
  return (
    <svg {...base} className={className}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.8 1.8 0 0 0 .3 2l.1.1-1.8 1.8-.1-.1a1.8 1.8 0 0 0-2-.3 1.8 1.8 0 0 0-1.1 1.6v.2h-2.6v-.2a1.8 1.8 0 0 0-1.1-1.6 1.8 1.8 0 0 0-2 .3l-.1.1-1.8-1.8.1-.1a1.8 1.8 0 0 0 .3-2A1.8 1.8 0 0 0 6 13.9h-.2v-2.6H6a1.8 1.8 0 0 0 1.6-1.1 1.8 1.8 0 0 0-.3-2l-.1-.1L9 6.3l.1.1a1.8 1.8 0 0 0 2 .3A1.8 1.8 0 0 0 12.2 5v-.2h2.6V5a1.8 1.8 0 0 0 1.1 1.7 1.8 1.8 0 0 0 2-.3l.1-.1 1.8 1.8-.1.1a1.8 1.8 0 0 0-.3 2 1.8 1.8 0 0 0 1.6 1.1h.2v2.6H21a1.8 1.8 0 0 0-1.6 1.1Z" />
    </svg>
  )
}
