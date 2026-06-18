import { useEffect, useState } from 'react'
import { AcademicCapIcon, SparklesIcon } from '@heroicons/react/24/solid'
import { EduAIMark } from '@/components/ui'

function joinClassNames(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ')
}

function getInitials(name?: string | null) {
  if (!name) return ''
  return name
    .replace(/[^\p{L}\s-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function DefaultProfileBanner({ className = '' }: { className?: string }) {
  return (
    <div className={joinClassNames('relative overflow-hidden bg-slate-950', className)}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(14,165,233,0.3),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.22),_transparent_30%),linear-gradient(135deg,_#0f172a_0%,_#111827_52%,_#020617_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(180deg,transparent,rgba(255,255,255,0.05))]" />
      <svg className="absolute inset-0 h-full w-full opacity-75" viewBox="0 0 1200 240" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 92 C188 42 308 154 505 104 C688 59 822 56 1012 118 C1083 140 1145 144 1200 130 L1200 240 L0 240 Z" fill="rgba(56,189,248,0.16)" />
        <path d="M0 136 C153 102 307 196 500 154 C696 112 860 114 1034 170 C1103 193 1159 196 1200 186 L1200 240 L0 240 Z" fill="rgba(16,185,129,0.16)" />
        <path d="M0 174 C190 142 327 220 544 184 C736 151 878 150 1066 198 C1120 212 1167 215 1200 210 L1200 240 L0 240 Z" fill="rgba(226,232,240,0.66)" />
      </svg>
      <div className="absolute left-6 top-6 inline-flex items-center gap-3 rounded-lg border border-white/10 bg-black/25 px-4 py-3 text-white backdrop-blur-md">
        <EduAIMark className="h-12 w-12" />
        <div>
          <div className="text-xs font-semibold uppercase text-white/70">EduAI</div>
          <div className="text-sm font-semibold">Профиль пользователя</div>
        </div>
      </div>
    </div>
  )
}

export function DefaultProfileAvatar({
  className = '',
  compact = false,
  name,
}: {
  className?: string
  compact?: boolean
  name?: string | null
}) {
  const initials = getInitials(name)

  return (
    <div className={joinClassNames('relative overflow-hidden bg-slate-950 text-white', className)}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.34),_transparent_38%),linear-gradient(145deg,_#0f172a_0%,_#111827_48%,_#020617_100%)]" />
      <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-cyan-400/20 blur-2xl" />
      <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-emerald-400/15 blur-2xl" />
      <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 px-4 text-center">
        <div className={joinClassNames('flex items-center justify-center rounded-lg border border-white/10 bg-white/10 shadow-lg shadow-cyan-950/40', compact ? 'h-16 w-16' : 'h-24 w-24')}>
          {initials ? (
            <span className={joinClassNames('font-black', compact ? 'text-2xl' : 'text-4xl')} data-no-localize="true">
              {initials}
            </span>
          ) : (
            <AcademicCapIcon className={joinClassNames(compact ? 'h-8 w-8' : 'h-11 w-11')} />
          )}
        </div>
        <div className="max-w-full space-y-1">
          <div className={joinClassNames('truncate font-black', compact ? 'text-base' : 'text-xl')} data-no-localize="true">
            {name || 'EduAI'}
          </div>
          <div className={joinClassNames('inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/10 px-3 py-1 font-medium text-white/85', compact ? 'text-[10px]' : 'text-xs')}>
            <SparklesIcon className={joinClassNames(compact ? 'h-3 w-3' : 'h-3.5 w-3.5')} />
            profile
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
    return <DefaultProfileAvatar className={className} compact={compactFallback} name={alt} />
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
