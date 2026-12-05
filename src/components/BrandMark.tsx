export function BrandMark({ className = 'h-6 w-6', idPrefix = 'zahir' }: { className?: string; idPrefix?: string }) {
  const gradId = `${idPrefix}-grad`;
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="55%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      {/* Faceted hexagonal-diamond shield */}
      <path
        d="M32 4L56 18V46L32 60L8 46V18L32 4Z"
        fill={`url(#${gradId})`}
      />
      {/* Sharp geometric Z lightning stroke */}
      <path
        d="M21 22H43L23 42H43"
        stroke="#FFFFFF"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
