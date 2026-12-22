import { strings } from '../strings'

interface Props {
  isLocating: boolean
  /** Small once there is a result to show. */
  isCompact: boolean
  onLocate: () => void
}

export function LocateButton({ isLocating, isCompact, onLocate }: Props) {
  const label = isLocating ? strings.locating : strings.useLocation
  return (
    <div className={isCompact ? 'relative flex w-[4.5rem] shrink-0 justify-center pt-5' : ''}>
      {isCompact && (
        // Short for the button's full name, so saying what is written works for voice control.
        <span aria-hidden="true" className="absolute top-0 text-xs font-semibold whitespace-nowrap">
          {strings.useLocationShort}
        </span>
      )}
      {/* aria-disabled keeps focus on the button while the browser asks. */}
      <button
        type="button"
        aria-disabled={isLocating}
        onClick={() => {
          if (!isLocating) onLocate()
        }}
        className={`relative flex shrink-0 flex-col items-center justify-center rounded-full border border-transparent bg-brand font-semibold text-on-brand shadow-lg [view-transition-name:locate] ${
          isCompact
            ? 'size-12'
            : 'size-[max(7rem,30vw)] gap-[6%] p-[4%] text-base leading-tight md:size-[clamp(9rem,20vw,45vh)] md:text-[clamp(1rem,1.6vw,1.75rem)]'
        }`}
      >
        {isLocating && (
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 rounded-full bg-brand/50 motion-safe:animate-ping"
          />
        )}
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={isCompact ? 'size-6' : 'size-[28%]'}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="12" cy="12" r="6.5" />
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
          <path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22" />
        </svg>
        <span className={isCompact ? 'sr-only' : 'max-w-[80%] text-balance'}>{label}</span>
      </button>
    </div>
  )
}
