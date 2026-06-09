import { useEffect, useState } from 'react'
import { AcademicCapIcon, SparklesIcon } from '@heroicons/react/24/solid'

function joinClassNames(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ')
}

export function DefaultProfileBanner({ className = '' }: { className?: string }) {
  return (
    <div className={joinClassNames('relative overflow-hidden bg-slate-950', className)}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(56,189,248,0.34),_transparent_32%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.25),_transparent_30%),linear-gradient(135deg,_#0f172a_0%,_#111827_52%,_#0b1120_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(180deg,transparent,rgba(255,255,255,0.04))]" />
      <svg className="absolute inset-0 h-full w-full opacity-80" viewBox="0 0 1200 240" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 92 C188 42 308 154 505 104 C688 59 822 56 1012 118 C1083 140 1145 144 1200 130 L1200 240 L0 240 Z" fill="rgba(56,189,248,0.18)" />
        <path d="M0 136 C153 102 307 196 500 154 C696 112 860 114 1034 170 C1103 193 1159 196 1200 186 L1200 240 L0 240 Z" fill="rgba(16,185,129,0.16)" />
        <path d="M0 174 C190 142 327 220 544 184 C736 151 878 150 1066 198 C1120 212 1167 215 1200 210 L1200 240 L0 240 Z" fill="rgba(255,255,255,0.65)" />
      </svg>
      <div className="absolute left-6 top-6 inline-flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-white backdrop-blur-md">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
          <AcademicCapIcon className="h-7 w-7" />
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.24em] text-white/70">EduAI</div>
          <div className="text-sm font-semibold">Student Profile</div>
        </div>
      </div>
    </div>
  )
}

export function DefaultProfileAvatar({
  className = '',
  compact = false,
}: {
  className?: string
  compact?: boolean
}) {
  return (
    <div className={joinClassNames('relative overflow-hidden bg-slate-950 text-white', className)}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.35),_transparent_38%),linear-gradient(145deg,_#0f172a_0%,_#111827_48%,_#0b1120_100%)]" />
      <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-cyan-400/20 blur-2xl" />
      <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-emerald-400/15 blur-2xl" />
      <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 px-4 text-center">
        <div className={joinClassNames('flex items-center justify-center rounded-3xl border border-white/10 bg-white/10 shadow-lg shadow-cyan-950/40', compact ? 'h-16 w-16' : 'h-24 w-24')}>
          <AcademicCapIcon className={joinClassNames(compact ? 'h-8 w-8' : 'h-11 w-11')} />
        </div>
        <div className="space-y-1">
          <div className={joinClassNames('font-black uppercase tracking-[0.22em]', compact ? 'text-lg' : 'text-2xl')}>EduAI</div>
          <div className={joinClassNames('inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/10 px-3 py-1 font-medium text-white/85', compact ? 'text-[10px]' : 'text-xs')}>
            <SparklesIcon className={joinClassNames(compact ? 'h-3 w-3' : 'h-3.5 w-3.5')} />
            standard
          </div>
        </div>
      </div>
    </div>
  )
}

export function ProfileAvatarImage({
  src,
  alt,
  className = '',
  compactFallback = false,
}: {
  src?: string | null
  alt: string
  className?: string
  compactFallback?: boolean
}) {
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    setBroken(false)
  }, [src])

  if (!src || broken) {
    return <DefaultProfileAvatar className={className} compact={compactFallback} />
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      data-no-localize="true"
      onError={() => setBroken(true)}
    />
  )
}

export function ProfileBannerImage({
  src,
  alt,
  className = '',
}: {
  src?: string | null
  alt: string
  className?: string
}) {
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    setBroken(false)
  }, [src])

  if (!src || broken) {
    return <DefaultProfileBanner className={className} />
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      data-no-localize="true"
      onError={() => setBroken(true)}
    />
  )
}
