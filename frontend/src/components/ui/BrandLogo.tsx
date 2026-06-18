type LogoVariant = 'orbit' | 'shield' | 'book'

function joinClassNames(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ')
}

function EduAIAnimationStyles() {
  return (
    <style>
      {`
        @keyframes eduai-soft-pulse {
          0%, 100% { opacity: .72; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.05); }
        }
        @keyframes eduai-outline-flow {
          from { stroke-dashoffset: 0; }
          to { stroke-dashoffset: -102; }
        }
        @keyframes eduai-loader-line {
          0% { transform: translateX(-110%); opacity: 0; }
          20% { opacity: .65; }
          80% { opacity: .65; }
          100% { transform: translateX(310%); opacity: 0; }
        }
      `}
    </style>
  )
}

export function EduAIMark({
  variant = 'orbit',
  className = '',
  animated = false,
}: {
  variant?: LogoVariant
  className?: string
  animated?: boolean
}) {
  const stroke = variant === 'book' ? '#e5e7eb' : '#d1d5db'

  return (
    <span
      className={joinClassNames('relative inline-flex shrink-0 items-center justify-center text-white', className)}
      aria-label="EduAI"
      role="img"
      data-no-localize="true"
    >
      <EduAIAnimationStyles />
      <svg viewBox="0 0 72 72" className="h-full w-full" fill="none">
        <rect
          x="10"
          y="10"
          width="52"
          height="52"
          rx="16"
          fill="rgba(255,255,255,.025)"
          stroke="rgba(255,255,255,.22)"
          strokeWidth="1.2"
        />
        <path
          d="M23 26.5c5.2-2.1 9.6-1 13 3.1 3.4-4.1 7.8-5.2 13-3.1v21.4c-5-1.7-9.4-.8-13 3.2-3.6-4-8-4.9-13-3.2V26.5Z"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity=".68"
        />
        {animated && (
          <path
            d="M23 26.5c5.2-2.1 9.6-1 13 3.1 3.4-4.1 7.8-5.2 13-3.1v21.4c-5-1.7-9.4-.8-13 3.2-3.6-4-8-4.9-13-3.2V26.5Z"
            stroke="rgba(255,255,255,.92)"
            strokeWidth="2.35"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="14 88"
            className="motion-safe:[animation:eduai-outline-flow_2.9s_linear_infinite]"
          />
        )}
        <path d="M36 29.8v21.1" stroke="rgba(255,255,255,.42)" strokeWidth="1.7" strokeLinecap="round" />
        <circle
          cx="36"
          cy="37.2"
          r="2.6"
          fill="rgba(255,255,255,.86)"
          className={animated ? 'motion-safe:[animation:eduai-soft-pulse_2.2s_ease-in-out_infinite]' : ''}
        />
      </svg>
    </span>
  )
}

export function EduAIWordmark({ className = '' }: { className?: string }) {
  return (
    <span className={joinClassNames('inline-flex flex-col leading-none text-white', className)} data-no-localize="true">
      <span className="text-[1.8em] font-black tracking-[0.02em]">EduAI</span>
      <span className="mt-1 text-[0.48em] font-semibold uppercase tracking-[0.18em] text-white/45">
        learning intelligence
      </span>
    </span>
  )
}

export function EduAILoader({
  label = 'EduAI loading data',
  className = '',
}: {
  label?: string
  className?: string
}) {
  return (
    <div className={joinClassNames('flex flex-col items-center justify-center gap-5 text-center', className)}>
      <EduAIAnimationStyles />
      <EduAIMark animated className="h-20 w-20" />
      <div className="space-y-2">
        <p className="text-base font-black text-white/76" data-no-localize="true">EduAI</p>
        <p className="text-sm font-semibold text-white/48">{label}</p>
        <div className="mx-auto h-px w-32 overflow-hidden rounded-full bg-white/10">
          <span className="block h-full w-10 rounded-full bg-white/55 motion-safe:[animation:eduai-loader-line_1.8s_ease-in-out_infinite]" />
        </div>
      </div>
    </div>
  )
}
