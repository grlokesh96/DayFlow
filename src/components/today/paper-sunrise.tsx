/** Original layered paper-cut sunrise used as the Today hero artwork. */
export function PaperSunrise({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 190"
      className={className}
      role="img"
      aria-label="Layered paper sunrise over gentle hills"
      focusable="false"
    >
      <rect x="18" y="14" width="244" height="158" rx="18" fill="var(--sky-soft)" />
      <g stroke="var(--butter)" strokeWidth="2.5" strokeLinecap="round" opacity="0.7">
        <path d="M196 18v-4M222 30l4-3M170 30l-4-3M228 56h5M159 56h-5" />
      </g>
      <circle cx="196" cy="58" r="24" fill="var(--butter-soft)" stroke="var(--butter)" strokeWidth="2" />
      <circle cx="196" cy="58" r="13" fill="var(--butter)" opacity="0.4" />
      <path d="M44 62c5-4 9-4 13 0M66 54c4-3 8-3 11 0" stroke="var(--sky)" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.8" />
      <path d="M18 116c40-32 80-42 124-28 34 11 68 8 102-10l18-9v103H18z" fill="var(--accent-soft)" />
      <path d="M18 140c48-24 94-28 142-12 36 12 70 10 102-4v48H18z" fill="var(--surface-muted)" />
      <path d="M18 158c54-16 106-14 154-1 30 8 60 7 90-2v17H18z" fill="var(--accent)" opacity="0.5" />
      <path d="M96 172c14-12 30-16 48-13 10 2 18 6 24 13h-72z" fill="var(--cream-path, #fffdf7)" opacity="0.75" />
      <g>
        <path d="M74 142v-14" stroke="var(--clay)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="74" cy="120" r="11" fill="var(--accent)" opacity="0.75" />
        <path d="M128 150v-11" stroke="var(--clay)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="128" cy="133" r="9" fill="var(--accent)" opacity="0.6" />
      </g>
    </svg>
  );
}
