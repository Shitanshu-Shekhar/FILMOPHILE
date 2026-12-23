export const BrandMark = ({ compact = false }) => (
  <span className="inline-flex items-center gap-2.5 select-none">
    <span className="w-7 h-7 rounded-sm border border-cinema-gold/70 flex items-center justify-center bg-cinema-elevated">
      <svg viewBox="0 0 24 24" className="w-4 h-4 text-cinema-gold" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="3" y="4" width="18" height="16" rx="1.5" />
        <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
      </svg>
    </span>
    {!compact && (
      <span className="font-serif text-[22px] tracking-[0.14em] text-cinema-ink leading-none">
        FILMOPHILE
      </span>
    )}
  </span>
);
